import gradio_client
spaces = ['frogleo/Image-to-3D', 'Rojastopher/Image-to-3D', 'Gyufyjk/Image-to-3D']
for s in spaces:
    try:
        c = gradio_client.Client(s)
        print(s, 'ONLINE')
    except Exception as e:
        print(s, 'FAILED', str(e)[:50])
