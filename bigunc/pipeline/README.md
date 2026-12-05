# Big Unc Michael: Shorts pipeline

Grandpa Michael pixel-art island comedy (English). One episode = `eps/epNN-<slug>/lines.json` (title card + 10 lines, key word, pause after) + `scene.js` (camera keyframes, Michael's poses, props, pop words, SFX), all timed from the voice lines with `L(i).s/.e`.

Setup (fresh Linux): `pip install --break-system-packages kokoro-onnx soundfile scipy playwright numpy`, `npm i @fontsource/poppins`,
download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/ into this folder. Chrome: /usr/bin/google-chrome.

Build one episode:
1. `python3 tts.py eps/epNN-x` (voice am_santa, writes timeline.json)
2. `python3 render.py eps/epNN-x snap 1 4 8 ...` -> look at eps/epNN-x/sheet.jpg, fix scene.js
3. `python3 render.py eps/epNN-x && python3 audio.py eps/epNN-x`
4. `ffmpeg -y -i eps/epNN-x/video.mp4 -i eps/epNN-x/mix.wav -c:v copy -c:a aac -b:a 160k -af loudnorm=I=-14:TP=-1 -shortest final.mp4`

engine.html has the shared world (sky, sea, sand, palm, bamboo, bush, rock, campfire, crab, gull), Grandpa Michael (poses: down, up, point, hold, throw, drink, shrug, pull), title card, captions, pop words with shake, watermark and FOLLOW button.
