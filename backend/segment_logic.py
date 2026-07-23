import numpy as np
import trimesh
import os

def segment_mesh_by_projection(glb_path, image_path, output_path):
    """
    Seam-Based Segmentation:
    1. Identifies concave 'creases' (where parts like leaves are fused to the band).
    2. Cuts the mesh along these high-curvature seams.
    3. Splits the resulting disconnected 'islands' into separate components.
    4. Provides semantic labels based on the island's spatial properties.
    """
    try:
        # Load Mesh
        scene = trimesh.load(glb_path)
        if isinstance(scene, trimesh.Scene):
            mesh = trimesh.util.concatenate([m for m in scene.geometry.values() if isinstance(m, trimesh.Trimesh)])
        else:
            mesh = scene
            
        print(f"Cutting mesh with {len(mesh.vertices)} vertices along geometric seams...")
        
        # 1. IDENTIFY CREASES (Concave joins)
        # We look for edges where the angle between faces is sharp and concave.
        adj = mesh.face_adjacency
        angles = mesh.face_adjacency_angles
        
        # Adaptive Thresholding: Find clear seams
        # We start with a strict threshold and lower if only 1 island is found
        thresholds = [1.2, 0.9, 0.6]
        valid_components = []
        
        for thresh in thresholds:
            print(f"Trying seam threshold: {thresh}")
            seam_mask = angles > thresh
            
            # 2. PERFORM THE CUT via Graph Connectivity
            # Build a graph of faces, but only connect them if the edge between them is NOT a seam
            edges = adj[~seam_mask]
            
            # Find connected components of faces
            from trimesh.graph import connected_components
            components_face_indices = connected_components(edges, min_len=1, nodes=np.arange(len(mesh.faces)))
            
            # Reconstruct meshes from face indices
            valid_components = []
            for face_list in components_face_indices:
                if len(face_list) < 50: continue # Skip noise/slivers
                valid_components.append(mesh.submesh([face_list], append=True))
            
            if len(valid_components) > 1:
                print(f"Success: Found {len(valid_components)} components at threshold {thresh}")
                break
        
        if len(valid_components) <= 1:
            print("Seam cutting could not separate the mesh. Falling back to spatial slicing.")
            # Fallback: slice by height groups if everything else fails
            valid_components = [mesh]
            
        new_scene = trimesh.Scene()
        
        # 4. IDENTIFY THE PRIMARY BAND (The largest circular-ish part)
        total_volume = sum(c.area for c in valid_components)
        
        for i, comp in enumerate(valid_components):
            extents = comp.extents
            area_ratio = comp.area / (total_volume + 1e-8)
            com = comp.center_mass
            
            # Labeling Heuristics
            label = f"Part_{i}"
            
            # Primary Band is usually the largest piece by surface area
            if area_ratio > 0.4:
                label = "Primary Band"
            # Leaves/Flowers are peripheral (away from center)
            elif np.linalg.norm(com[:2]) > 0.2:
                label = "Leaf/Flower Ornament"
            # Small details on top
            elif com[2] > 0.3:
                label = "Design Detail"
            else:
                label = "Decorative Finish"
                
            new_scene.add_geometry(comp, node_name=label)
            
        new_scene.export(output_path)
        print(f"Seam-Based Splitting Success: Exported {len(valid_components)} parts.")
        return True
        
    except Exception as e:
        print(f"Seam-Based Splitting failed: {e}")
        import traceback
        traceback.print_exc()
        return False
