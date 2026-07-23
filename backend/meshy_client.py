import requests
import json
import time
import os
import base64

def generate_3d_meshy(image_path, api_key):
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    
    # 1. Base64 Encode Image
    print("Encoding image for Meshy API...")
    with open(image_path, "rb") as image_file:
        encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
        image_data_uri = f"data:image/png;base64,{encoded_string}"
    
    # 2. Add Task in Queue
    print("Submitting 3D Generation Task to Meshy API...")
    payload = {
        "image_url": image_data_uri,
        "enable_pbr": True
    }
    
    res = requests.post("https://api.meshy.ai/openapi/v1/image-to-3d", headers=headers, json=payload)
    res.raise_for_status()
    
    task_data = res.json()
    if 'result' not in task_data:
        raise Exception(f"Meshy Task Error: {task_data}")
        
    task_id = task_data["result"]
    
    # 3. Poll for Completion
    print(f"Task ID {task_id} generated. Polling for completion...")
    while True:
        res = requests.get(f"https://api.meshy.ai/openapi/v1/image-to-3d/{task_id}", headers=headers)
        res.raise_for_status()
        status_data = res.json()
        
        status = status_data["status"]
        print(f"Current Status: {status} ({status_data.get('progress', 0)}%)")
        
        if status == "SUCCEEDED":
            model_url = status_data["model_urls"]["glb"]
            print(f"Success! Model URL: {model_url}")
            
            # Download the GLB locally
            glb_path = image_path + ".glb"
            r = requests.get(model_url, stream=True)
            with open(glb_path, 'wb') as fd:
                for chunk in r.iter_content(chunk_size=128):
                    fd.write(chunk)
            return glb_path
            
        elif status in ["FAILED", "EXPIRED"]:
            raise Exception(f"Task Failed: {status_data}")
            
        time.sleep(5)
