# Big Unc Michael: Shorts pipeline

Grandpa Michael pixel-art island comedy (English). One episode = `eps/epNN-<slug>/lines.json` (title card + 10 lines, key word, pause after) + `scene.js` (camera keyframes, Michael's poses, props, pop words, SFX), all timed from the voice lines with `L(i).s/.e`.

## Fast format (since 2026-12-26; keeps viewers watching, so YouTube recommends the video)
Data from 20 Shorts of 30-45 s (to 2026-12-22): the average viewer leaves after about 21 s; on one measured episode a third was gone by 9 s (while Grandpa explains or walks) and half by 12 s. So on every episode:
- 20-28 s in total, 7-9 spoken lines, 7 words at most per line. `tts.py` prints TOO LONG above 29 s.
- COLD OPEN: frame 0 is already the craziest moment (Grandpa mid-air, the raft sinking, the crab driving off), with a pop word and camera shake
  in the first second. The title card only sits on top of it for 1.6 s. Then "how it got there" in 2-3 quick build beats.
- Something visible changes at least every 1.5-2 s: new prop, new pose, camera cut, impact. Never a beat where he only stands and talks.
- The punchline is the last line: cut right after it (no long outro, the FOLLOW button is only there for the last second),
  and let the last frame lead back into the first one so the video loops.
- Fresh stories: the crab may be the winner in 1 of 3 episodes at most (gull, tide, wind, monkey, parrot, his own invention, a passing ship in the others),
  and titles must not all follow "Grandpa Built X… The Crab Y". YouTube's rules do not let repetitive, template-like videos earn money.
- Keep text between y=180 and y=1530 (the Shorts buttons and title cover the rest).

Setup (fresh Linux): `pip install --break-system-packages kokoro-onnx soundfile scipy playwright numpy`, `npm i @fontsource/poppins`,
download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/ into this folder. Chrome: /usr/bin/google-chrome.

Build one episode:
1. `python3 tts.py eps/epNN-x` (voice am_santa, writes timeline.json)
2. `python3 render.py eps/epNN-x snap 1 4 8 ...` -> look at eps/epNN-x/sheet.jpg, fix scene.js
3. `python3 render.py eps/epNN-x && python3 audio.py eps/epNN-x`
4. `ffmpeg -y -i eps/epNN-x/video.mp4 -i eps/epNN-x/mix.wav -c:v copy -c:a aac -b:a 160k -af loudnorm=I=-14:TP=-1 -shortest final.mp4`

engine.html has the shared world (sky, sea, sand, palm, bamboo, bush, rock, campfire, crab, gull), Grandpa Michael (poses: down, up, point, hold, throw, drink, shrug, pull), title card, captions, pop words with shake, watermark and FOLLOW button.
