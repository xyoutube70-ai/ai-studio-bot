import os

import requests


def send(text: str, reply_to: int | None = None) -> int | None:
    token = "".join(os.environ.get("TELEGRAM_BOT_TOKEN", "").split()).strip('"')
    chat = os.environ.get("TELEGRAM_CHAT_ID")
    if not token or not chat:
        print("[TELEGRAM o'chiq]\n" + text + "\n")
        return None
    payload = {"chat_id": chat, "text": text, "parse_mode": "HTML",
               "disable_web_page_preview": True}
    if reply_to:
        payload["reply_to_message_id"] = reply_to
        payload["allow_sending_without_reply"] = True
    r = requests.post(f"https://api.telegram.org/bot{token}/sendMessage",
                      json=payload, timeout=30)
    if not r.ok:
        print("Telegram xatosi:", r.text)
        return None
    return r.json()["result"]["message_id"]


def send_photo(png: bytes, caption: str, reply_to: int | None = None) -> int | None:
    token = "".join(os.environ.get("TELEGRAM_BOT_TOKEN", "").split()).strip('"')
    chat = os.environ.get("TELEGRAM_CHAT_ID")
    if not token or not chat:
        print("[TELEGRAM o'chiq, rasm]\n" + caption + "\n")
        return None
    r = requests.post(f"https://api.telegram.org/bot{token}/sendPhoto",
                      data={"chat_id": chat, "caption": caption[:1024], "parse_mode": "HTML",
                            **({"reply_to_message_id": reply_to,
                                "allow_sending_without_reply": True} if reply_to else {})},
                      files={"photo": ("signal.png", png)}, timeout=60)
    if not r.ok:
        print("Telegram xatosi:", r.text)
        return send(caption, reply_to)
    return r.json()["result"]["message_id"]
