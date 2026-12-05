# How It Clicks: daily Short pipeline

Channel: How It Clicks (@howitclicks-m3p, id UCB3Fsk62zEsadZ1lvQYaD6g), English, 8-bit low-poly "watch every part click into place" style.
Reference episode: ep02 lighter (scene.html in this folder is that episode, in the CURRENT design). ep01 pen (scene-ep01-pen.html) is the OLD design: do not copy its look.

## Design (keep on every episode; it is the channel's own look)
- Cel/toon shading (MeshToonMaterial + 3-step gradient) and black ink outlines (inverted hull) on every part: keep the `mat()` helper and the "ink outlines" block.
- Background: blueprint grid, scale ruler, warm orange glow behind the object, vignette (bg()).
- Cutaway callouts: orange pixel tags with dotted leader lines to 3-4 key inner parts (callouts()).
- Sound-word pops in the pixel font on clicks/snaps (pops()).
- One state tag during the cutaway (e.g. GAS: ON/OFF) under the object.
- Inspiration only: never copy other channels (no speed 1/16..1x bar, no copied layouts, names or art).
- Object must be big and centered between the top HUD and the captions; nothing may cover captions or other labels.

## Steps (in a fresh Linux session)
1. `mkdir -p /home/claude/vid && cd /home/claude/vid`; copy every file of this folder there.
   Install: `pip install --break-system-packages kokoro-onnx soundfile playwright numpy`; `npm init -y && npm i three@0.170`.
   Voice model: download `kokoro-v1.0.onnx` -> kokoro.onnx and `voices-v1.0.bin` -> voices.bin from
   https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/ . Chrome: /usr/bin/google-chrome.
2. Pick the first not-DONE topic in topics.md.
3. Write 10 narration lines in tts.py `lines` (same structure as the pen):
   0 hook question, 1 "Let's take one apart.", 2-5 one line per part group as it clicks in (6 parts total),
   6 the mechanism working (first action), 7 the mechanism resetting (second action), 8 short punchy summary, 9 "What should we open next? Tell me in the comments!"
   Plain simple English, true facts only, no invented numbers. Voice am_michael, speed 1.05. Run `python3 tts.py`.
4. `EPISODE="EP.NN · THE <OBJECT>" python3 timeline.py` (NN = next episode number).
5. Edit scene.html: replace everything between `MODEL START` and `MODEL END` with the new object's 6 parts
   (low-poly THREE meshes, flatShading, brand palette: navy bg, orange #FF8A3D for the key mechanism part, yellow #FFD23F accents,
   real-ish colors for the object), each `part(name, obj, assembledY, explodedY, explodedX)` in assembly order
   (explodedX ±1.5 alternating, keep everything within about y -6..6 so it fits the frame).
   Rewrite the OBJECT-SPECIFIC motion in sceneAt() so the clicks (TL.clicks) show the real mechanism working
   (e.g. lighter: wheel spins + flame; stapler: arm presses + staple bends). Keep cutaway (transparent shell) logic.
   Update the KEY regex (caption highlight words) for the new lines, and every block marked OBJECT-SPECIFIC (callouts, pops, state tag).
6. Check: `python -m http.server 8765 &` then `python3 snap.py 1.5 6.5 12 26 30` and look at the frames; fix framing/overlaps.
7. `python3 render.py && python3 audio.py`, then
   `ffmpeg -y -i video.mp4 -i mix.wav -c:v copy -c:a aac -b:a 160k -af loudnorm=I=-14:TP=-1 -shortest final.mp4`
8. Commit final.mp4 to this repo's `videos` branch as `howitclicks/epNN-<slug>.mp4` (never touch main), push,
   URL = https://raw.githubusercontent.com/xyoutube70-ai/ai-studio-bot/videos/howitclicks/epNN-<slug>.mp4
9. Upload with Zapier youtube_upload_video, connection_id 0227182a-0005-81b1-b004-f6634c0246c1 (How It Clicks ONLY):
   title "<Curious question about the object>? <emoji> #shorts", description like ep01 (what happens, the secret part, CTA, #shorts #howitworks ...),
   10 tags, privacy_status public, made_for_kids false, category_id 27, default_language en, default_audio_language en.
10. Telegram: post to channel @HowItClicks and notify the owner chat 1300060776, both with bot @HowItClicksbot (Zapier connection 0275c321-e497-86b6-bad7-139f688f9cc3), as the scheduled task prompt says.
11. Mark the topic DONE in topics.md (date + id), commit and push to `videos`.
