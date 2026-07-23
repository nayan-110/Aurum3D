import os
import requests
from gradio_client import Client, handle_file
from dotenv import load_dotenv

load_dotenv()

def generate_3d_frogleo(image_path):
    load_dotenv(override=True)
    hf_token = os.getenv("HF_TOKEN")
    print(f"Initializing Frogleo LGM-based Client (authenticated: {bool(hf_token)})...")
    client = Client('frogleo/Image-to-3D', token=hf_token)
    
    # Send image to the Gradio gen_shape endpoint
    print("Generating 3D model via open-source Space...")
    result = client.predict(
        image=handle_file(image_path),
        steps=5,
        guidance_scale=5.5,
        seed=1234,
        octree_resolution=256,
        num_chunks=8000,
        target_face_num=10000,
        randomize_seed=True,
        api_name='/gen_shape'
    )
    
    # Result signature: (html_output, {"path": "...", ...}, glb_path_str, obj_path_str)
    # Gradio handles downloads in modern versions inside result[1]['path'] or result[1] as a dict/string
    
    download_item = result[1]
    
    # Sometimes gradio returns the filepath string, sometimes it returns a dict with 'path'
    if isinstance(download_item, dict) and 'path' in download_item:
        glb_path = download_item['path']
    elif isinstance(download_item, str):
        glb_path = download_item
    else:
        # Fallback to checking the 3rd index which sometimes holds the raw string path
        glb_path = result[2]
        
    print(f"Generation successful: {glb_path}")
    
    # Check if the returned path is a relative URL from the HF space
    if glb_path.startswith('/static/'):
        import requests
        download_url = f"https://frogleo-image-to-3d.hf.space{glb_path}"
        print(f"Downloading GLB from remote space: {download_url}")
        
        local_glb_path = image_path + ".glb"
        r = requests.get(download_url, stream=True)
        r.raise_for_status()
        with open(local_glb_path, 'wb') as fd:
            for chunk in r.iter_content(chunk_size=128):
                fd.write(chunk)
        return local_glb_path
        
    if not os.path.exists(glb_path):
        raise FileNotFoundError(f"Model GLB file not found at expected path: {glb_path}")
        
    return glb_path
