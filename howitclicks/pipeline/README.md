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

## Fast format (since 2026-12-26; keeps viewers watching, so YouTube recommends the video)
Data from 29 Shorts on the old 36-45 s format (to 2026-12-22): average view 17 s (about 42%). On the two best episodes a third of the viewers left
at 5-8 s, right on "Let's take one apart" and "First, the base...", and half were gone by 13 s, before the mechanism was shown.
So on every episode:
- 20-26 s in total, 8 lines, 55-65 words. `timeline.py` prints TOO LONG above 27 s: then cut words, never speed up the voice.
- Frame 0 shows the finished object big, with the WHOLE question on the hook card, and the mechanism fires at 0.25 s (`TL.clicks[0]`).
  Design the motion so that this first action is the most striking one (snap, flash, jump, drop) and is not hidden by the hook card (bottom third).
- Never say "Let's take one apart", "First, the body" or describe the obvious ("a block of wood"). Line 1 names the secret part instead.
- Two parts land per line; something visible changes at least every 1.5 s.
- The last line leads back into the question and the last frame looks like the first one: the video loops. No full-screen end card,
  no spoken "tell me in the comments" (the small banner says it).
- Keep all text between y=180 and y=1530 (the Shorts buttons and title cover the rest). Captions sit at y=1440.
- Write every script fresh: do not reuse sentences from earlier episodes (YouTube's rules do not let repetitive, template-like videos earn money, and repeats stopped getting views on Smart Money Minute).
- Two episodes in a row must not be about the same kind of object (no vending machine after a vending machine).

## Steps (in a fresh Linux session)
1. `mkdir -p /home/claude/vid && cd /home/claude/vid`; copy every file of this folder there.
   Install: `pip install --break-system-packages kokoro-onnx soundfile playwright numpy`; `npm init -y && npm i three@0.170`.
   Voice model: download `kokoro-v1.0.onnx` -> kokoro.onnx and `voices-v1.0.bin` -> voices.bin from
   https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/ . Chrome: /usr/bin/google-chrome.
2. Pick the first not-DONE topic in topics.md.
3. Script: write exactly 8 narration lines in tts.py `lines`, 11 words at most per line:
   0 hook question (9 words at most), 1 the secret, 2 parts 1+2, 3 parts 3+4, 4 parts 5+6,
   5 the mechanism working (first action), 6 the payoff (second action), 7 loop line that leads back into the question.
   Plain simple English, true facts only, no invented numbers. Voice am_michael, speed 1.05. Run `python3 tts.py`.
4. `EPISODE="EP.NN · THE <OBJECT>" python3 timeline.py` (NN = next episode number).
5. Edit scene.html: replace everything between `MODEL START` and `MODEL END` with the new object's 6 parts
   (low-poly THREE meshes, flatShading, brand palette: navy bg, orange #FF8A3D for the key mechanism part, yellow #FFD23F accents,
   real-ish colors for the object), each `part(name, obj, assembledY, explodedY, explodedX)` in assembly order
   (explodedX ±1.5 alternating, keep everything within about y -6..6 so it fits the frame).
   Rewrite the OBJECT-SPECIFIC motion in sceneAt() so the clicks (TL.clicks: 0 and 1 in the hook, 2 and 3 in the two mechanism lines) show the real mechanism working.
   The two mechanism lines are `TL.lines[TL.act[0]]` and `TL.lines[TL.act[1]]` (older episode files use fixed numbers 6 and 7: change them)
   (e.g. lighter: wheel spins + flame; stapler: arm presses + staple bends). Keep cutaway (transparent shell) logic.
   Update the KEY regex (caption highlight words) for the new lines, and every block marked OBJECT-SPECIFIC (callouts, pops, state tag).
6. Check: `python3 -m http.server 8765 &` then `python3 snap.py 0 0.4 1.2 2 3 4.5 6 8 10 12 14 16 18 20 21.5` and look at the frames; fix framing/overlaps. Frame 0 alone must make a stranger curious.
7. `python3 render.py && python3 audio.py`, then
   `ffmpeg -y -i video.mp4 -i mix.wav -c:v copy -c:a aac -b:a 160k -af loudnorm=I=-14:TP=-1 -shortest final.mp4`
8. Commit final.mp4 to this repo's `videos` branch as `howitclicks/epNN-<slug>.mp4` (never touch main), push,
   URL = https://raw.githubusercontent.com/xyoutube70-ai/ai-studio-bot/videos/howitclicks/epNN-<slug>.mp4
9. Upload with Zapier youtube_upload_video, connection_id 0227182a-0005-81b1-b004-f6634c0246c1 (How It Clicks ONLY):
   title "<Curious question about the object>? <emoji> #shorts" (vary the opening: Why / What / How / Can; not always "How Does a"), description like ep01 (what happens, the secret part, CTA, #shorts #howitworks ...),
   10 tags, privacy_status public, made_for_kids false, category_id 27, default_language en, default_audio_language en.
10. Telegram: post to channel @HowItClicks and notify the owner chat 1300060776, both with bot @HowItClicksbot (Zapier connection 0275c321-e497-86b6-bad7-139f688f9cc3), as the scheduled task prompt says.
11. Mark the topic DONE in topics.md (date + id), commit and push to `videos`.
