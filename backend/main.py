from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from fastapi import HTTPException
import shutil
import os
import uuid
import traceback
import json
import tempfile
import time
from typing import Any
from PIL import Image
from frogleo_client import generate_3d_frogleo
from component_analyser import analyse_components
from mesh_splitter import split_glb

app = FastAPI(title="Jewelry 3D Generator API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODELS_DIR = os.path.join(os.path.dirname(__file__), "static", "models")
os.makedirs(MODELS_DIR, exist_ok=True)
STL_DIR = os.path.join(os.path.dirname(__file__), "static", "stl")
os.makedirs(STL_DIR, exist_ok=True)
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app.mount("/static", StaticFiles(directory=os.path.join(os.path.dirname(__file__), "static")), name="static")
app.mount("/uploads", StaticFiles(directory=os.path.join(os.path.dirname(__file__), "uploads")), name="uploads")

@app.get("/models")
def list_models():
    """List all generated 3D models with metadata (thumbnails, category, pretty names)."""
    try:
        model_data = []
        for f in os.listdir(MODELS_DIR):
            if f.endswith(".glb") and f != "fallback.glb":
                full_glb_path = os.path.join(MODELS_DIR, f)
                
                # Filename format: {category}_{uuid}.glb
                name_parts = f.replace(".glb", "").split("_")
                category = name_parts[0] if len(name_parts) > 1 else "misc"
                file_uuid = name_parts[1] if len(name_parts) > 1 else name_parts[0]
                
                # Find matching 2D upload thumbnail
                # We look in the uploads folder for a file starting with this uuid
                image_url = None
                for img_file in os.listdir(UPLOAD_DIR):
                    if img_file.startswith(file_uuid):
                        image_url = f"http://localhost:8000/uploads/{img_file}"
                        break
                
                mtime = os.path.getmtime(full_glb_path)
                import datetime
                date_str = datetime.datetime.fromtimestamp(mtime).strftime('%Y-%m-%d %H:%M')

                # Optional metadata sidecar: {category}_{uuid}.json
                meta_path = os.path.join(MODELS_DIR, f.replace(".glb", ".json"))
                components = None
                split_info = None
                if os.path.exists(meta_path):
                    try:
                        with open(meta_path, "r", encoding="utf-8") as fd:
                            meta = json.load(fd)
                        components = meta.get("components")
                        split_info = meta.get("split_info")
                        gem_marker = meta.get("gem_marker")
                    except Exception:
                        components = None
                        split_info = None
                        gem_marker = None
                else:
                    gem_marker = None

                stl_name = f.replace(".glb", ".stl")
                stl_path = os.path.join(STL_DIR, stl_name)
                model_data.append({
                    "filename": f,
                    "glb_url": f"http://localhost:8000/static/models/{f}",
                    "stl_url": f"http://localhost:8000/static/stl/{stl_name}" if os.path.exists(stl_path) else None,
                    "image_url": image_url,
                    "category": category,
                    "mtime": mtime,
                    "pretty_name": f"Aurum {category.capitalize()} - {date_str}",
                    "components": components,
                    "split_info": split_info,
                    "gem_marker": gem_marker,
                })
        
        # Sort by mtime descending (newest first)
        model_data.sort(key=lambda x: x["mtime"], reverse=True)
        return {"models": model_data}
    except Exception as e:
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"error": str(e)})

@app.get("/")
def read_root():
    return {"message": "Jewelry 3D Generator Backend Running"}

def _load_mesh_stats(glb_path: str) -> dict[str, Any]:
    import trimesh
    scene_or_mesh = trimesh.load(glb_path)
    if isinstance(scene_or_mesh, trimesh.Scene):
        meshes = [g for g in scene_or_mesh.geometry.values() if isinstance(g, trimesh.Trimesh)]
        if not meshes:
            raise RuntimeError("No mesh geometry found in GLB")
        mesh = trimesh.util.concatenate(meshes)
    else:
        mesh = scene_or_mesh

    # Some meshes can be empty or invalid; be defensive
    faces = int(getattr(mesh, "faces", []).shape[0]) if getattr(mesh, "faces", None) is not None else 0
    verts = int(getattr(mesh, "vertices", []).shape[0]) if getattr(mesh, "vertices", None) is not None else 0
    bbox = mesh.bounds.tolist() if getattr(mesh, "bounds", None) is not None else None
    extents = mesh.extents.tolist() if getattr(mesh, "extents", None) is not None else None
    watertight = bool(getattr(mesh, "is_watertight", False))

    return {
        "vertices": verts,
        "triangles": faces,
        "bbox": bbox,
        "extents": extents,
        "watertight": watertight,
    }

def _manufacturing_score(stats: dict[str, Any], file_size_bytes: int, stl_exists: bool) -> tuple[int, list[str], list[str]]:
    """
    Returns (score 0-100, warnings[], suggestions[]).
    Heuristic score for hackathon judging (not a certified CAD validator).
    """
    score = 100
    warnings: list[str] = []
    suggestions: list[str] = []

    tri = int(stats.get("triangles") or 0)
    if tri <= 0:
        return 0, ["Could not read mesh triangles."], ["Regenerate the model or try another input image."]

    # Triangle budget
    if tri > 150_000:
        score -= 45
        warnings.append("Very high triangle count (may be slow / hard to manufacture).")
        suggestions.append("Optimize mesh (reduce faces) before exporting for manufacturing.")
    elif tri > 80_000:
        score -= 25
        warnings.append("High triangle count.")
        suggestions.append("Consider mesh simplification for faster downstream workflows.")
    elif tri > 30_000:
        score -= 10
        warnings.append("Moderate triangle count.")

    # File size
    mb = file_size_bytes / (1024 * 1024)
    if mb > 25:
        score -= 15
        warnings.append("Large GLB file size.")
        suggestions.append("Compress textures or simplify the mesh for sharing and export.")
    elif mb > 10:
        score -= 5
        warnings.append("Medium GLB file size.")

    # Watertightness (best-effort)
    if not stats.get("watertight"):
        score -= 12
        warnings.append("Mesh may not be watertight (3D printing could need repair).")
        suggestions.append("Run a mesh repair step before manufacturing/printing.")

    # Extents sanity (very rough)
    ext = stats.get("extents") or []
    try:
        max_dim = float(max(ext)) if ext else 0.0
        if max_dim <= 0:
            score -= 10
            warnings.append("Could not compute model dimensions reliably.")
        elif max_dim > 10_000:
            score -= 10
            warnings.append("Model dimensions look unusually large (scale may be off).")
            suggestions.append("Rescale to real-world jewelry size before manufacturing.")
    except Exception:
        pass

    # STL availability
    if stl_exists:
        score += 5
    else:
        score -= 5
        warnings.append("STL not exported yet.")
        suggestions.append("Export STL for manufacturing pipelines.")

    score = max(0, min(100, score))
    return score, warnings, suggestions

@app.get("/quality/report/{model_filename}")
def quality_report(model_filename: str):
    safe_name = os.path.basename(model_filename)
    if not safe_name.endswith(".glb"):
        raise HTTPException(status_code=400, detail="model_filename must end with .glb")
    glb_path = os.path.join(MODELS_DIR, safe_name)
    if not os.path.exists(glb_path):
        raise HTTPException(status_code=404, detail="GLB model not found")

    stl_name = safe_name.replace(".glb", ".stl")
    stl_path = os.path.join(STL_DIR, stl_name)
    stl_exists = os.path.exists(stl_path)

    try:
        started = time.time()
        stats = _load_mesh_stats(glb_path)
        elapsed_ms = int((time.time() - started) * 1000)
        size_bytes = int(os.path.getsize(glb_path))
        score, warnings, suggestions = _manufacturing_score(stats, size_bytes, stl_exists)
        return {
            "model_filename": safe_name,
            "score": score,
            "metrics": {
                **stats,
                "glb_size_bytes": size_bytes,
                "glb_size_mb": round(size_bytes / (1024 * 1024), 2),
                "analysis_time_ms": elapsed_ms,
                "stl_exists": stl_exists,
            },
            "warnings": warnings,
            "suggestions": suggestions,
        }
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Quality analysis failed: {e}")

### (Removed) Gemstone masking endpoints

@app.get("/export/stl/{model_filename}")
def export_stl(model_filename: str):
    """
    Convert a generated GLB into STL and return a public URL.
    Beginner-friendly: this lets you click "Download STL" on the website.
    """
    if not model_filename.endswith(".glb"):
        raise HTTPException(status_code=400, detail="model_filename must end with .glb")

    safe_name = os.path.basename(model_filename)
    glb_path = os.path.join(MODELS_DIR, safe_name)
    if not os.path.exists(glb_path):
        raise HTTPException(status_code=404, detail="GLB model not found")

    stl_name = safe_name.replace(".glb", ".stl")
    stl_path = os.path.join(STL_DIR, stl_name)

    # If already exported, just return it.
    if os.path.exists(stl_path):
        return {"stl_url": f"http://localhost:8000/static/stl/{stl_name}"}

    try:
        import trimesh
        scene_or_mesh = trimesh.load(glb_path)
        if isinstance(scene_or_mesh, trimesh.Scene):
            meshes = [g for g in scene_or_mesh.geometry.values() if isinstance(g, trimesh.Trimesh)]
            if not meshes:
                raise RuntimeError("No mesh geometry found in GLB")
            mesh = trimesh.util.concatenate(meshes)
        else:
            mesh = scene_or_mesh

        mesh.export(stl_path, file_type="stl")
        return {"stl_url": f"http://localhost:8000/static/stl/{stl_name}"}
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"STL export failed: {e}")

@app.post("/resplit")
def resplit_existing_model(model_filename: str, category: str = "ring"):
    """
    Re-split an EXISTING GLB already on disk into many components.
    This avoids re-uploading the 2D image (no HuggingFace / generation cost).
    """
    if not model_filename.endswith(".glb"):
        raise HTTPException(status_code=400, detail="model_filename must end with .glb")

    safe_name = os.path.basename(model_filename)
    glb_path = os.path.join(MODELS_DIR, safe_name)
    if not os.path.exists(glb_path):
        raise HTTPException(status_code=404, detail="GLB model not found")

    # Splitter writes to an output path; don't overwrite in-place in case of failure.
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".glb") as tmp:
            tmp_path = tmp.name

        split_info = split_glb(glb_path, tmp_path, category=category)
        shutil.copy(tmp_path, glb_path)
        try:
            os.remove(tmp_path)
        except Exception:
            pass

        # Update metadata sidecar if present
        meta_path = os.path.join(MODELS_DIR, safe_name.replace(".glb", ".json"))
        meta = {}
        if os.path.exists(meta_path):
            try:
                with open(meta_path, "r", encoding="utf-8") as fd:
                    meta = json.load(fd) or {}
            except Exception:
                meta = {}
        meta["split_info"] = split_info
        try:
            with open(meta_path, "w", encoding="utf-8") as fd:
                json.dump(meta, fd)
        except Exception:
            traceback.print_exc()

        return {
            "model_url": f"http://localhost:8000/static/models/{safe_name}",
            "split_info": split_info,
        }
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Re-split failed: {e}")

### (Removed) Save gem marker endpoint

@app.post("/generate")
async def generate_model(file: UploadFile = File(...), category: str = "ring"):
    print(f"====== GENERATE ENDPOINT HIT: {category} ======")

    file_id = str(uuid.uuid4())
    ext = file.filename.split('.')[-1] if '.' in file.filename else 'png'
    image_path = os.path.join(UPLOAD_DIR, f"{file_id}.{ext}")

    with open(image_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)



    # Fast 2D analysis to pre-populate materials + enable targeted edits
    components = analyse_components(image_path)

    try:
        glb_path = generate_3d_frogleo(image_path)

        output_filename = f"{category}_{file_id}.glb"
        public_glb_path = os.path.join(MODELS_DIR, output_filename)
        # Split fused meshes into semantic parts (band + gemstones) for targeted editing.
        # If splitting fails, the splitter will fall back to copying the original.
        split_info = split_glb(glb_path, public_glb_path, category=category)

        # Save metadata sidecar so history can restore component defaults later
        try:
            meta_path = public_glb_path.replace(".glb", ".json")
            with open(meta_path, "w", encoding="utf-8") as fd:
                json.dump({"components": components, "split_info": split_info}, fd)
        except Exception:
            traceback.print_exc()

        print(f"Success! Serving model at: /static/models/{output_filename}")
        return {
            "model_url":  f"http://localhost:8000/static/models/{output_filename}",
            "components": components,
            "split_info": split_info,
        }

    except Exception as e:
        error_msg = str(e)
        print("======== EXCEPTION CAUGHT ========")
        traceback.print_exc()

        # DEMO FALLBACK – serve pre-generated model to keep UI working
        fallback_source = os.path.join(MODELS_DIR, "fallback.glb")
        if os.path.exists(fallback_source):
            print(">>> Triggering ZeroGPU Fallback <<<")
            output_filename = f"{category}_{file_id}.glb"
            public_glb_path = os.path.join(MODELS_DIR, output_filename)

            shutil.copy(fallback_source, public_glb_path)

            # Save metadata for fallback too
            try:
                meta_path = public_glb_path.replace(".glb", ".json")
                with open(meta_path, "w", encoding="utf-8") as fd:
                    json.dump({"components": components, "split_info": None}, fd)
            except Exception:
                traceback.print_exc()

            return {
                "model_url":  f"http://localhost:8000/static/models/{output_filename}",
                "components": components,
                "message":    "Using fallback model due to API limits"
            }

        return JSONResponse(
            status_code=500,
            content={"error": f"3D generation failed: {error_msg}"}
        )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
