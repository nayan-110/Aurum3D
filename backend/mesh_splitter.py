"""
mesh_splitter.py
----------------
Splits a fused single-mesh GLB (as output by many image-to-3D models) into
multiple semantic sub-meshes so the frontend can offer component-level editing.

Strategy:
1. Load the GLB and concatenate geometry into one working mesh.
2. Try natural connected components (best case).
3. If still 1 piece, do "seam cutting":
   - cut face connectivity along high-dihedral edges (creases)
   - then split into multiple face islands
4. If seam cutting still fails, fall back to simple geometric split (band vs gemstone region).

This is NOT perfect CAD-grade segmentation, but it yields many more parts in
practice — enough for a hackathon demo where the user can click and customize
individual components (ornaments, prongs-like details, stones, etc.).
"""

import os
import trimesh
import numpy as np


def _load_as_mesh(input_path: str) -> trimesh.Trimesh:
    """
    Load GLB/GLTF and return a single concatenated trimesh.Trimesh.
    """
    scene_or_mesh = trimesh.load(input_path)
    if isinstance(scene_or_mesh, trimesh.Scene):
        meshes = [g for g in scene_or_mesh.geometry.values() if isinstance(g, trimesh.Trimesh)]
        if not meshes:
            raise ValueError("No mesh geometry found in asset")
        return trimesh.util.concatenate(meshes)
    return scene_or_mesh


def _faces_from_vertex_mask(mesh: trimesh.Trimesh, vertex_mask: np.ndarray) -> np.ndarray:
    """
    Return face indices where at least 2/3 vertices are inside the mask.
    """
    if vertex_mask is None or len(vertex_mask) != len(mesh.vertices):
        return np.array([], dtype=np.int64)
    face_verts = vertex_mask[mesh.faces]
    inside = (face_verts.sum(axis=1) >= 2)
    return np.nonzero(inside)[0].astype(np.int64)


def _kmeans(points: np.ndarray, k: int, iters: int = 25, seed: int = 0) -> np.ndarray:
    """
    Tiny numpy k-means. Returns labels for each point.
    """
    rng = np.random.default_rng(seed)
    n = points.shape[0]
    if n == 0:
        return np.array([], dtype=np.int64)
    k = max(1, min(int(k), n))

    # init centers from random points
    centers = points[rng.choice(n, size=k, replace=False)]
    labels = np.zeros(n, dtype=np.int64)

    for _ in range(iters):
        # assign
        d2 = ((points[:, None, :] - centers[None, :, :]) ** 2).sum(axis=2)
        new_labels = d2.argmin(axis=1)
        if np.array_equal(new_labels, labels):
            break
        labels = new_labels

        # update
        for i in range(k):
            mask = labels == i
            if mask.any():
                centers[i] = points[mask].mean(axis=0)
            else:
                centers[i] = points[rng.integers(0, n)]

    return labels


def _split_by_vertex_clusters(mesh: trimesh.Trimesh, labels: np.ndarray, *, min_faces: int = 80) -> list[trimesh.Trimesh]:
    """
    Turn vertex clusters into face submeshes.
    """
    parts: list[trimesh.Trimesh] = []
    if labels is None or len(labels) != len(mesh.vertices):
        return parts

    for lab in np.unique(labels):
        vmask = labels == lab
        face_idx = _faces_from_vertex_mask(mesh, vmask)
        if face_idx.size < min_faces:
            continue
        try:
            part = mesh.submesh([face_idx], append=True, repair=True)
            if isinstance(part, list):
                parts.extend([p for p in part if isinstance(p, trimesh.Trimesh) and len(p.faces) >= min_faces])
            elif isinstance(part, trimesh.Trimesh) and len(part.faces) >= min_faces:
                parts.append(part)
        except Exception:
            continue

    return parts


def _force_multi_part_split(mesh: trimesh.Trimesh, category: str) -> list[trimesh.Trimesh]:
    """
    Last-resort splitter when everything is fused:
    - For earrings: first split into left/right by X, then split each by Y into 3-5 parts.
    - Otherwise: k-means split by vertex positions into ~6-10 parts.
    """
    verts = mesh.vertices
    if verts is None or len(verts) < 50:
        return []

    # Rings sometimes come back as "two rings" (duplicate / mirrored artifact).
    # For the hackathon UX we want ONE ring that has many editable components.
    # So if we detect two similarly-large lobes along X, we keep the larger one
    # and split that into parts.
    if category == "ring":
        try:
            labels_x = _kmeans(verts[:, [0]], k=2, iters=30, seed=21)
            two_parts = _split_by_vertex_clusters(mesh, labels_x, min_faces=max(120, len(mesh.faces) // 900))
            if len(two_parts) >= 2:
                # compare face counts (proxy for size)
                two_parts.sort(key=lambda m: len(m.faces), reverse=True)
                big, second = two_parts[0], two_parts[1]
                # If the "second" ring is not tiny, treat it as a duplicate artifact and drop it
                if len(second.faces) > 0.35 * len(big.faces):
                    mesh = big
                    verts = mesh.vertices
        except Exception:
            pass

    # Heuristic: earrings often contain two separate earrings in one mesh (left/right).
    if category == "earring":
        # split into 2 groups by X
        labels_lr = _kmeans(verts[:, [0]], k=2, iters=30, seed=7)
        lr_parts = _split_by_vertex_clusters(mesh, labels_lr, min_faces=max(60, len(mesh.faces) // 1200))
        if len(lr_parts) >= 2:
            out: list[trimesh.Trimesh] = []
            for idx, part in enumerate(lr_parts[:2]):
                pv = part.vertices
                y = pv[:, 1:2]
                # split each earring vertically into several sections
                k = 4 if len(part.faces) > 6000 else 3
                labels_y = _kmeans(y, k=k, iters=30, seed=11 + idx)
                out.extend(_split_by_vertex_clusters(part, labels_y, min_faces=max(40, len(part.faces) // 1500)))
            # If we got enough pieces, return them
            if len(out) >= 4:
                return out

    # Generic fallback for any category
    # Choose k based on mesh size (more faces = more parts), but keep it stable.
    face_count = len(mesh.faces)
    k = 10 if face_count > 12000 else 8 if face_count > 9000 else 6
    # Use a feature space that reduces "left/right object" splitting:
    # - distance from center
    # - height
    # - depth
    center = np.median(verts, axis=0)
    rel = verts - center
    r = np.sqrt((rel[:, [0, 2]] ** 2).sum(axis=1, keepdims=True))
    features = np.concatenate([r, rel[:, [1]], rel[:, [2]]], axis=1)
    labels = _kmeans(features, k=k, iters=35, seed=5)
    parts = _split_by_vertex_clusters(mesh, labels, min_faces=max(50, face_count // 1400))
    return parts


def _classify_vertices(mesh: trimesh.Trimesh, category: str = "ring") -> np.ndarray:
    """
    Returns a boolean mask (per-vertex) where True = gemstone, False = band.
    """
    verts = mesh.vertices
    y = verts[:, 1]
    y_range = y.max() - y.min()
    
    # ── Category-Aware Y Thresholds ──────────────────────────────────────────
    if category == "necklace" or category == "pendant":
        # Pendants usually sit at the BOTTOM of the generation
        y_threshold = y.min() + y_range * 0.25
        above_y = y < y_threshold
    else:
        # Rings, earrings, bangles: Gemstones usually sit at the TOP
        y_threshold = y.max() - y_range * 0.25
        above_y = y > y_threshold
    
    # ── Spatial Filtering ────────────────────────────────────────────────────
    # Compute radial distance from XZ centroid
    center_xz = np.median(verts[:, [0, 2]], axis=0)
    radial = np.sqrt(((verts[:, [0, 2]] - center_xz) ** 2).sum(axis=1))
    
    # Adaptive radial threshold: Gemstones are usually clustered near the center
    # axis of the jewelry piece (center-top for rings, center-bottom for necklaces)
    if above_y.sum() > 10:
        radial_of_region = radial[above_y]
        radial_thresh = np.percentile(radial_of_region, 75)
    else:
        radial_thresh = np.median(radial)
    
    is_gem = above_y & (radial < radial_thresh)
    
    # Ensure reasonable size
    gem_frac = is_gem.sum() / len(verts)
    if gem_frac < 0.02:
        is_gem = above_y  # fall back to just Y
    elif gem_frac > 0.40:
        # Tighten Y threshold if too large
        if category == "necklace" or category == "pendant":
            is_gem = y < (y.min() + y_range * 0.15)
        else:
            is_gem = y > (y.max() - y_range * 0.15)
            
    return is_gem

def _seam_cut_components(mesh: trimesh.Trimesh, *, min_faces: int = 60) -> list[trimesh.Trimesh]:
    """
    Try to cut a single fused mesh into multiple face-islands by removing
    connections across high-dihedral edges.
    """
    # Face adjacency graph (pairs of faces that share an edge) + dihedral angle
    adj = mesh.face_adjacency
    angles = mesh.face_adjacency_angles
    if adj is None or angles is None or len(adj) == 0:
        return []

    # Try a few thresholds from strict → relaxed
    # Lower thresholds = more aggressive splitting (good for tiny prongs/ornaments)
    thresholds = [1.2, 0.95, 0.75, 0.6, 0.5, 0.4]
    best_parts: list[trimesh.Trimesh] = []

    for thresh in thresholds:
        seam_mask = angles > thresh
        edges = adj[~seam_mask]
        if edges.size == 0:
            continue

        # Connected components over faces (nodes are face indices)
        from trimesh.graph import connected_components
        face_groups = connected_components(edges, nodes=np.arange(len(mesh.faces)), min_len=1)
        parts: list[trimesh.Trimesh] = []
        for faces in face_groups:
            if len(faces) < min_faces:
                continue
            try:
                part = mesh.submesh([faces], append=True, repair=True)
                if isinstance(part, list):
                    # trimesh can return list sometimes
                    parts.extend([p for p in part if isinstance(p, trimesh.Trimesh) and len(p.faces) >= min_faces])
                elif isinstance(part, trimesh.Trimesh) and len(part.faces) >= min_faces:
                    parts.append(part)
            except Exception:
                continue

        if len(parts) > len(best_parts):
            best_parts = parts

        # If we got a decent split, stop early
        if len(best_parts) >= 3:
            break

    return best_parts


def _label_parts(parts: list[trimesh.Trimesh], category: str) -> list[tuple[str, trimesh.Trimesh]]:
    """
    Give each part a name so the frontend can classify it.

    Names contain keywords the frontend already understands:
    - "band" / "body" / "metal"
    - "gemstone"
    Everything else becomes "ornament_*" (still editable, treated as metal).
    """
    if not parts:
        return []

    # Compute stats
    centers = []
    volumes = []
    for p in parts:
        try:
            centers.append(p.center_mass)
        except Exception:
            centers.append(p.bounds.mean(axis=0))
        try:
            volumes.append(float(p.bounding_box.volume))
        except Exception:
            volumes.append(float(p.area))

    centers = np.array(centers, dtype=np.float32)
    volumes = np.array(volumes, dtype=np.float32)

    # Band/body is usually the largest component
    band_idx = int(np.argmax(volumes))

    # Gemstones: small-ish parts near the "top" (or bottom for necklaces)
    y = centers[:, 1]
    y_min, y_max = float(y.min()), float(y.max())
    y_range = max(1e-6, y_max - y_min)
    if category in ("necklace", "pendant"):
        gem_region = y < (y_min + 0.30 * y_range)
    else:
        gem_region = y > (y_max - 0.30 * y_range)

    # small volume heuristic
    vol_med = float(np.median(volumes))
    small = volumes < (0.35 * vol_med)

    gem_candidates = [i for i in range(len(parts)) if i != band_idx and gem_region[i] and small[i]]
    # If nothing qualifies, still allow "smallest pieces" to be gemstones (better than none)
    if not gem_candidates and len(parts) >= 2:
        order = np.argsort(volumes)  # small → big
        gem_candidates = [int(i) for i in order[: min(3, len(order) - 1)]]

    gem_set = set(gem_candidates)

    labeled: list[tuple[str, trimesh.Trimesh]] = []
    gem_count = 0
    ornament_count = 0
    for i, p in enumerate(parts):
        if i == band_idx:
            labeled.append(("band", p))
        elif i in gem_set:
            labeled.append((f"gemstone_{gem_count}", p))
            gem_count += 1
        else:
            labeled.append((f"ornament_{ornament_count}", p))
            ornament_count += 1

    return labeled


def _split_mesh_by_vertex_mask(mesh: trimesh.Trimesh, mask: np.ndarray):
    """
    Split a mesh into two sub-meshes based on a per-vertex boolean mask.
    Faces are assigned to the group that has the MAJORITY of their vertices.
    Returns (gem_mesh, band_mesh).
    """
    # Classify each face by majority vote of its 3 vertices
    face_verts = mask[mesh.faces]  # (N_faces, 3) boolean
    face_gem_count = face_verts.sum(axis=1)  # 0, 1, 2, or 3
    
    gem_face_mask  = face_gem_count >= 2  # majority gem
    band_face_mask = ~gem_face_mask
    
    gem_faces  = mesh.faces[gem_face_mask]
    band_faces = mesh.faces[band_face_mask]
    
    # Build sub-meshes (trimesh handles vertex re-indexing)
    gem_mesh  = _submesh(mesh.vertices, gem_faces)
    band_mesh = _submesh(mesh.vertices, band_faces)
    
    return gem_mesh, band_mesh

def _submesh(vertices: np.ndarray, faces: np.ndarray) -> trimesh.Trimesh:
    """Create a clean sub-mesh from a subset of faces, re-indexing vertices."""
    if len(faces) == 0:
        return trimesh.Trimesh()
    
    unique_verts = np.unique(faces.flatten())
    new_verts = vertices[unique_verts]
    
    # Build re-index map
    remap = np.zeros(len(vertices), dtype=int)
    remap[unique_verts] = np.arange(len(unique_verts))
    new_faces = remap[faces]
    
    return trimesh.Trimesh(vertices=new_verts, faces=new_faces, process=True)

def split_glb(input_path: str, output_path: str, category: str = "ring") -> dict:
    """
    Takes a raw GLB file, splits it into gemstone + band sub-meshes,
    and writes a multi-mesh GLB.
    
    Returns info dict: { "split": True/False, "gem_verts": N, "band_verts": N }
    """
    try:
        mesh = _load_as_mesh(input_path)
    except Exception as e:
        print(f"[MeshSplitter] Could not load mesh: {e}")
        # Just copy the original if we can't load it
        import shutil
        shutil.copy(input_path, output_path)
        return {"split": False, "error": str(e)}
    
    print(f"[MeshSplitter] Loaded mesh for {category}: {len(mesh.vertices)} verts, {len(mesh.faces)} faces")
    
    # Step 1: Try natural connected components first
    components = mesh.split(only_watertight=False)
    
    if len(components) >= 2:
        print(f"[MeshSplitter] Mesh already has {len(components)} connected components — using natural split")
        # Keep the big-to-small order for labeling
        components.sort(key=lambda m: m.bounding_box.volume, reverse=True)
        labeled = _label_parts(components, category)

        scene = trimesh.Scene()
        for name, comp in labeled:
            scene.add_geometry(comp, geom_name=name)
        scene.export(output_path, file_type='glb')

        return {
            "split": True,
            "method": "connected_components",
            "parts": len(components),
            "band_verts": len(components[0].vertices),
            "gem_verts": sum(len(c.vertices) for c in components[1:]),
        }

    # Step 2: Seam cutting (better for "everything fused" meshes)
    # Keep smaller parts: jewelry has many tiny details (prongs/filigree/etc.)
    seam_parts = _seam_cut_components(mesh, min_faces=max(40, len(mesh.faces) // 800))
    if len(seam_parts) >= 2:
        print(f"[MeshSplitter] Seam cutting produced {len(seam_parts)} components")
        labeled = _label_parts(seam_parts, category)
        scene = trimesh.Scene()
        for name, comp in labeled:
            scene.add_geometry(comp, geom_name=name)
        scene.export(output_path, file_type='glb')

        return {
            "split": True,
            "method": "seam_cut",
            "parts": len(seam_parts),
            "band_verts": int(len(seam_parts[np.argmax([p.bounding_box.volume for p in seam_parts])].vertices)),
            "gem_verts": int(sum(len(p.vertices) for i, p in enumerate(seam_parts) if i != np.argmax([p.bounding_box.volume for p in seam_parts]))),
        }

    # Step 3: Forced multi-part split (vertex clustering) — designed for fused jewelry
    forced_parts = _force_multi_part_split(mesh, category=category)
    if len(forced_parts) >= 3:
        print(f"[MeshSplitter] Forced split produced {len(forced_parts)} components")
        # Name these as metal parts so the frontend treats them as editable metal components
        scene = trimesh.Scene()
        for i, comp in enumerate(forced_parts):
            scene.add_geometry(comp, geom_name=f"metal_part_{i}")
        scene.export(output_path, file_type='glb')
        return {
            "split": True,
            "method": "forced_kmeans",
            "parts": len(forced_parts),
        }

    # Step 4: Geometric splitting fallback (band vs gemstone region)
    print("[MeshSplitter] Single connected component — applying geometric fallback split")
    
    gem_mask = _classify_vertices(mesh, category)
    gem_mesh, band_mesh = _split_mesh_by_vertex_mask(mesh, gem_mask)
    
    if len(gem_mesh.vertices) < 10 or len(band_mesh.vertices) < 10:
        print("[MeshSplitter] Split produced degenerate meshes — keeping original")
        import shutil
        shutil.copy(input_path, output_path)
        return {"split": False, "reason": "degenerate_split"}
    
    # Build a multi-mesh scene
    scene = trimesh.Scene()
    scene.add_geometry(band_mesh, geom_name="band")
    scene.add_geometry(gem_mesh, geom_name="gemstone_0")
    
    scene.export(output_path, file_type='glb')
    
    info = {
        "split": True,
        "method": "geometric_fallback",
        "gem_verts": len(gem_mesh.vertices),
        "gem_faces": len(gem_mesh.faces),
        "band_verts": len(band_mesh.vertices),
        "band_faces": len(band_mesh.faces),
    }
    print(f"[MeshSplitter] Split complete: {info}")
    return info
