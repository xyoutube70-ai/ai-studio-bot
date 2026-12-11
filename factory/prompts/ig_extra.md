JOB: make ONE new "How It Clicks" Short and publish it ONLY as an Instagram Reel on @how_it_clickss (not YouTube: the YouTube daily limit is used by the other job).

1. YT_UPLOADS(howitclicks) and read howitclicks/pipeline/topics.md: never repeat an object already on YouTube, DONE or IG-only.
2. Read howitclicks/pipeline/README.md (with its Design section) and follow it exactly, working in /tmp/vid. Take the first topic that is not DONE and not IG-only. Episode number = DONE + IG-only topics + 1.
3. Hook in the first second (object already snapping apart + a curious question caption), 25-40 s, captions on screen all the time, loop-friendly last frame, last line "What should we open next? Comment below!". Build the 6 parts and the real mechanism, render test frames, LOOK at the contact sheet and fix problems, render and mix.
4. Commit the MP4 as howitclicks/epNN-<slug>.mp4, push, check the raw URL https://raw.githubusercontent.com/xyoutube70-ai/ai-studio-bot/videos/howitclicks/epNN-<slug>.mp4 returns 200.
5. Caption to /tmp/caption.txt ("<curious question title> <emoji>\n\n<1-2 fun sentences about the secret part> Watch every part click into place.\n\n💬 Comment what we should open next!\n\n#howitworks #<object> #engineering #science #pixelart #explained #mechanism #howitclicks #reels #satisfying #learnsomethingnew"), then IG_PUBLISH(<raw URL>, caption from /tmp/caption.txt) -> permalink. Publish only once.
6. Mark the topic "IG-only <date> <permalink>" in topics.md (not DONE, so the YouTube job can reuse the MP4 later), commit, push.
7. `python3 factory/tools/tg.py howitclicks owner "📸 Yangi Instagram Reels! (How It Clicks)\n\n<title>\n\n<permalink>" "Reelsni ko'rish" "<permalink>"`.
