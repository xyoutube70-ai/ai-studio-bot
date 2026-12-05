"""Telegram tokenini tekshiradi (tokenni o'zini chiqarmaydi)."""
import os
import sys

import requests

t = "".join(os.environ.get("TELEGRAM_BOT_TOKEN", "").split()).strip('"')
print(f"Token uzunligi: {len(t)} (kutilgan 46), ikki nuqta bor: {':' in t}, "
      f"boshi: {t.split(':')[0] if ':' in t else '-'}")
r = requests.get(f"https://api.telegram.org/bot{t}/getMe", timeout=20)
print("Telegram javobi:", r.status_code, r.json().get("result", {}).get("username") or r.json().get("description"))
sys.exit(0 if r.ok else 1)
