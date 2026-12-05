import sys,base64
from playwright.sync_api import sync_playwright
ts=[float(x) for x in sys.argv[1:]]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1080,'height':1920})
    pg.on('console',lambda m:print('C:',m.text)); pg.on('pageerror',lambda e:print('E:',e))
    pg.goto('http://localhost:8765/scene.html'); pg.wait_for_function('window.ready===true',timeout=30000)
    for t in ts:
        d=pg.evaluate(f'window.renderFrame({t})'); open(f'snap_{t}.jpg','wb').write(base64.b64decode(d.split(',')[1]))
    b.close()
