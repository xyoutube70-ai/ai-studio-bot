JOB: make ONE new "Smart Money Minute" Short and upload it to YouTube.

Channel: smart, friendly explainer of how everyday businesses and machines work and make money. Never personal financial or investment advice. Every price or figure must be a real approximate US figure you checked with web search in this run; if you can't verify a number, don't use it.

1. YT_UPLOADS(smartmoney). If a video was published in the last 2 hours, stop. Write down the machine/business of every title: the new video must NOT be any of them, not even with a new angle or price (the channel already repeated gas pumps 7 times and toll gantries 6 times; that must never happen again).
2. Read smartmoney/pipeline/README.md and follow it exactly, working in /tmp/vid. If topics.md has a PENDING line, upload that MP4 instead. Otherwise take the first not-DONE topic in smartmoney/pipeline/topics.md that passes step 1's check.
3. Research the real costs, write 8 short lines in the README's "Fast format", voice am_michael or am_adam at speed 1.05, build the OBJECT-SPECIFIC parts of scene.html, render test frames, LOOK at the contact sheet and fix problems, render and mix (20-26 s).
4. Commit the MP4 as smartmoney/epNN-<slug>.mp4 (NN = DONE topics + 1) and push.
5. /tmp/meta.json: {"title": like "Why Supermarket Barcode Scanners Cost $2,400 Each #shorts" (<70 chars), "description": 1-2 sentences + "\n\nFor education only. Prices are approximate US figures and vary.\n\n" + 4-5 hashtags starting with #shorts, "tags": 8-10 tags, "categoryId": "27"}. YT_UPLOAD(smartmoney, <mp4>, /tmp/meta.json) -> videoId. Then add it to the fitting playlist: PLdW3rbtMOJRc (How Machines Work) or PLGfR-M7h69ck (Travel Money Secrets) with YT_PLAYLIST_ADD(smartmoney, <playlist>, <videoId>).
6. Mark the topic DONE in topics.md (date + videoId), commit and push BEFORE the Telegram message.
7. `python3 factory/tools/tg.py howitclicks owner "💰 Yangi video chiqdi! (Smart Money Minute)\n\n<title>\n🌍 Public\n\nhttps://youtube.com/shorts/<videoId>" "Videoni ko'rish" "https://youtube.com/shorts/<videoId>"`.
