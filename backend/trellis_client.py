from gradio_client import Client, handle_file
import os
from dotenv import load_dotenv

load_dotenv()

def generate_3d(image_path):
    api_key = os.getenv("HF_TOKEN")
    client_args = {"src": "trellis-community/TRELLIS"}
    if api_key:
        client_args["token"] = api_key

    client = Client(**client_args)
    # To interface with the space properly, it expects multiple parameters:
    # image, multiimages (list), seed, ss_guidance_strength, ss_sampling_steps, 
    # slat_guidance_strength, slat_sampling_steps, multiimage_algo, mesh_simplify, texture_size
    
    result = client.predict(
        image=handle_file(image_path),
        multiimages=[],
        seed=0,
        ss_guidance_strength=7.5,
        ss_sampling_steps=12,
        slat_guidance_strength=3.0,
        slat_sampling_steps=12,
        multiimage_algo="stochastic",
        mesh_simplify=0.95,
        texture_size=1024,
        api_name="/generate_and_extract_glb"
    )
    
    # result is a tuple: (generated_3d_asset, extracted_glbgaussian, download_glb)
    # The GLB path is the third item (index 2)
    glb_path = result[2]
    return glb_path
