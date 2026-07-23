import gradio_client
# spaces = ['radames/TRELLIS-webcam', 'microsoft/TRELLIS', 'luca115/trellis', 'jainarham/trellis-3d-api', 'rusandy/TRELLIS2']
spaces = ['microsoft/TRELLIS.2', 'trellis-community/TRELLIS', 'gokaygokay/Flux-TRELLIS', 'luca115/trellis', 'prithivMLmods/TRELLIS.2-Text-to-3D', 'jainarham/trellis-3d-api', 'microsoft/TRELLIS', 'rusandy/TRELLIS2', 'UNES97/TRELLIS', 'joselobenitezg/TRELLIS', 'crevelop/Trellis', 'sc03209/TRELLIS', 'gensym/TRELLIS', 'albayrakcihann/TRELLIS', 'd-delaurier/TRELLIS']
for s in spaces:
    try:
        c = gradio_client.Client(s)
        print(s, 'ONLINE')
    except Exception as e:
        print(s, 'FAILED', str(e)[:50])
