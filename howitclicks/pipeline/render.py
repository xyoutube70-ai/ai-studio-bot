import base64,json,subprocess
from playwright.sync_api import sync_playwright
T=json.load(open('timeline.json'))['T']; FPS=30; N=int(T*FPS)
ff=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','video.mp4'],stdin=subprocess.PIPE)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1080,'height':1920})
    pg.goto('http://localhost:8765/scene.html'); pg.wait_for_function('window.ready===true',timeout=30000)
    for i in range(N):
        d=pg.evaluate(f'window.renderFrame({i/FPS})'); ff.stdin.write(base64.b64decode(d.split(',')[1]))
    b.close()
ff.stdin.close(); ff.wait(); print('frames',N)
