# Smart Money Minute: daily Short pipeline

Channel: Smart Money Minute (id UColQRaPpj3wGoaC-Mv4pNuw), English. Smart, friendly explainer of how everyday machines
and businesses work and make money. Never personal financial or investment advice. Every price/figure must be a real,
approximate US figure checked with WebSearch in the same run; if a number can't be verified, don't use it.

## Design (the channel's own look; keep it on every episode)
- Vertical 1080x1920, 30-45 s. Background: dark green -> navy gradient, slow drifting dot grid, soft GOLD radial glow behind the object, vignette.
- Low-poly three.js model (MeshToonMaterial, 3-step gradient, NO ink outlines: that is How It Clicks' look), rendered 720x1280 with AA, smooth upscale.
- Font: Poppins Bold (f.ttf). Gold #FFD23F, white, dark ink. Rounded pills/cards, never pixel fonts (p.ttf is only kept for reuse).
- Story beats (timeline.py `B`): hook with big gold price-tag counter (docks top-right), mechanism trigger, one quick CUTAWAY
  (shell turns transparent, mechanism works, 3-4 gold pill callouts), MONEY part (object shrinks up-left; cost bars panel with
  low/high ranges; price-per-use chip; money-flow nodes with coins travelling down dashed arrows + green margin badge),
  surprising FACT card, end card "WHAT SHOULD WE BREAK DOWN NEXT?" + "Follow for more 💰".
- Captions: Poppins 72px white with dark stroke, 2-4 words, one key word gold (KEY regex), at y~1600; nothing else may sit there.
- Watermark: coin + "Smart Money Minute" top-left, topic top-right, gold progress line; "Prices approx. US · varies" bottom-right.
- Inspiration only: never copy other channels' branding or layouts.

## Steps (fresh Linux session)
1. `mkdir -p /home/claude/vid && cd /home/claude/vid`; copy every file of this folder there.
   Install: `pip install --break-system-packages kokoro-onnx soundfile playwright numpy`; `npm init -y && npm i three@0.170`.
   Voice model: download `kokoro-v1.0.onnx` -> kokoro.onnx and `voices-v1.0.bin` -> voices.bin from
   https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/ . Chrome: /usr/bin/google-chrome.
2. Duplicate guard (list channel uploads, skip if one was published < 2 h ago). Pick the first not-DONE topic in topics.md
   that is not already on the channel.
3. Research real approximate US costs + how the business earns (WebSearch; a web-fetch agent can read pages for exact quotes).
4. Write 9-11 lines in tts.py `lines`: 0 hook question with the price, 1-2 how it works (trigger + mechanism),
   3-4 cost breakdown, 5 price per use/sale, 6-7 who earns what, 8 surprising fact, last "What should we break down next? Comment below!".
   Voice am_michael (or am_adam), speed 1.05. `python3 tts.py`; total should be ~38-41 s so the video lands at 30-45 s.
5. `TOPIC="THE <OBJECT>" python3 timeline.py`. If the line structure changes, move the beats in `B` (and `sfx`) to the right lines.
6. Edit scene.html blocks marked OBJECT-SPECIFIC: the model (keep shell parts on `sm()` so the cutaway works; PRICE, PRICE_LABEL),
   mechanism motion in sceneAt(), modelOverlays() (display + callouts), BARS/BAR_TITLE, chip() text, FLOW, FACT, KEY regex.
7. Check: `python3 -m http.server 8765 &` then `python3 snap.py 3.2 7.5 11.5 16.5 21 24 28.5 32 37.5 43` and
   `ffmpeg -pattern_type glob -i 'snap_*.jpg' -vf "scale=360:640,tile=5x2" sheet.jpg`; LOOK at it; fix framing/overlaps.
8. `python3 render.py && python3 audio.py`, then
   `ffmpeg -y -i video.mp4 -i mix.wav -c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p -c:a aac -b:a 160k -af loudnorm=I=-14:TP=-1 -ar 48000 -shortest -movflags +faststart final.mp4`
9. Commit final.mp4 to the `videos` branch as `smartmoney/epNN-<slug>.mp4` (NN = DONE topics + 1; never touch main),
   `git -c push.negotiate=true push origin videos`; check https://raw.githubusercontent.com/xyoutube70-ai/ai-studio-bot/videos/smartmoney/epNN-<slug>.mp4 returns 200.
10. Upload ONCE with Zapier youtube_upload_video, connection_id 02d5cf7b-5829-8254-95bb-f10d9cd6a20a (Smart Money Minute ONLY).
    Title like "How a $2,500 Air Machine Turns Air Into Cash #shorts" (<70 chars). Description: 1-2 sentences, blank line,
    "For education only. Prices are approximate US figures and vary.", blank line, 4-5 hashtags starting with #shorts. 8-10 tags.
    public, made_for_kids false, category 27, en/en, notify_subscribers true. On error/timeout re-list the playlist before any retry.
11. Mark the topic DONE in topics.md (date + id), commit and push to `videos`. Telegram the owner (chat 1300060776) as the task says.
