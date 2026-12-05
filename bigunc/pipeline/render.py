"""python3 render.py eps/<ep> [snap t1 t2 ...]  -> <ep>/video.mp4 + <ep>/sfx.json, or contact sheet <ep>/sheet.jpg"""
import asyncio, base64, json, os, subprocess, sys
from playwright.async_api import async_playwright

ep = os.path.abspath(sys.argv[1])
snap = len(sys.argv) > 2 and sys.argv[2] == "snap"
FPS = 30
TL = json.load(open(os.path.join(ep, "timeline.json")))
html = open("engine.html").read().replace(
    "</body>", f"<script>const TL={json.dumps(TL)};</script><script>{open(os.path.join(ep,'scene.js')).read()}</script></body>")
page_path = os.path.abspath("_page.html")
open(page_path, "w").write(html)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page(viewport={"width": 1080, "height": 1920})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("file://" + page_path)
        await pg.evaluate("document.fonts.load('84px P').then(()=>document.fonts.load('84px P9'))")
        await pg.wait_for_timeout(300)
        grab = "t=>{render(t);return c.toDataURL('image/jpeg',0.92)}"
        if snap:
            ts = [float(x) for x in sys.argv[3:]]
            files = []
            for i, t in enumerate(ts):
                d = await pg.evaluate(grab, t)
                f = f"/tmp/snap_{i:02d}.jpg"; open(f, "wb").write(base64.b64decode(d.split(",")[1])); files.append(f)
            cols = 4; rows = (len(files) + cols - 1) // cols
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *sum([["-i", f] for f in files], []), "-filter_complex",
                            "".join(f"[{i}]scale=270:480,drawtext=text='{ts[i]}':fontcolor=white:fontsize=22:box=1:boxcolor=black[v{i}];" for i in range(len(files)))
                            + "".join(f"[v{i}]" for i in range(len(files))) + f"xstack=inputs={len(files)}:layout="
                            + "|".join(f"{(i%cols)*270}_{(i//cols)*480}" for i in range(len(files))) + (f":fill=black" ),
                            os.path.join(ep, "sheet.jpg")], check=True)
        else:
            n = int(TL["total"] * FPS)
            ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-vcodec", "mjpeg", "-r", str(FPS), "-i", "-",
                                   "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", os.path.join(ep, "video.mp4")],
                                  stdin=subprocess.PIPE)
            for i in range(n):
                d = await pg.evaluate(grab, i / FPS)
                ff.stdin.write(base64.b64decode(d.split(",")[1]))
            ff.stdin.close(); ff.wait()
        sfx = await pg.evaluate("(()=>{if(!S)S=SCENE(TL);return (S.sfx||[]).concat(S.pops.filter(p=>p.sfx).map(p=>({t:p.t,n:p.sfx})))})()")
        json.dump(sfx, open(os.path.join(ep, "sfx.json"), "w"))
        if errs: print("PAGE ERRORS:", errs)
        await b.close()

asyncio.run(main())
print("ok", ep)
