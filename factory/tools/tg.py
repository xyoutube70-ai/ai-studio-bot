#!/usr/bin/env python3
"""Telegram helper.

Usage: tg.py <bot> <chat> <text> [button_label button_url]
  <bot>: howitclicks (@HowItClicksbot, env TG_HOWITCLICKS_TOKEN) or aistudio (@Ai_studio9bot, env TG_AISTUDIO_TOKEN)
  <chat>: owner | michael | @HowItClicks   (owner = 1300060776, michael = 7346940586)
Only these chats are allowed.
"""
import json, os, sys, urllib.request

CHATS = {"owner": "1300060776", "michael": "7346940586", "@HowItClicks": "@HowItClicks"}
BOTS = {"howitclicks": "TG_HOWITCLICKS_TOKEN", "aistudio": "TG_AISTUDIO_TOKEN"}


def send(bot, chat, text, label=None, url=None):
    tok = os.environ.get(BOTS[bot])
    if not tok:
        print(f"ERROR: secret {BOTS[bot]} is missing", file=sys.stderr)
        sys.exit(1)
    body = {"chat_id": CHATS[chat], "text": text, "disable_web_page_preview": False}
    if chat == "@HowItClicks":
        body["parse_mode"] = "HTML"
    if label and url:
        body["reply_markup"] = {"inline_keyboard": [[{"text": label, "url": url}]]}
    req = urllib.request.Request(f"https://api.telegram.org/bot{tok}/sendMessage",
                                 json.dumps(body).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["ok"]


if __name__ == "__main__":
    if len(sys.argv) < 4 or sys.argv[1] not in BOTS or sys.argv[2] not in CHATS:
        print(__doc__)
        sys.exit(1)
    a = sys.argv
    print(send(a[1], a[2], a[3], *(a[4:6] if len(a) >= 6 else [])))
