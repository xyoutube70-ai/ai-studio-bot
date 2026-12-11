#!/usr/bin/env python3
"""Telegram control for the factory: the owner writes to @HowItClicksbot and the factory starts a job.

Commands (only from the owner chat 1300060776):
  /video howitclicks | smartmoney | bigunc | reels   -> make one video now
  /javob                                              -> reply to comments now
  /holat                                              -> last factory runs
  /yordam                                             -> help
Env: TG_HOWITCLICKS_TOKEN, GITHUB_TOKEN, GITHUB_REPOSITORY
"""
import json, os, sys, urllib.request, urllib.error

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "tools"))
from tg import send  # noqa: E402

OWNER = 1300060776
JOBS = {"howitclicks": "howitclicks", "smartmoney": "smartmoney", "bigunc": "bigunc", "reels": "ig_extra"}
HELP = ("🏭 Video zavod buyruqlari:\n"
        "/video howitclicks — How It Clicks video\n/video smartmoney — Smart Money video\n"
        "/video bigunc — Big Unc Michael video\n/video reels — faqat Instagram Reels\n"
        "/javob — izohlarga hozir javob\n/holat — oxirgi ishlar")


def tg(method, **params):
    tok = os.environ["TG_HOWITCLICKS_TOKEN"]
    req = urllib.request.Request(f"https://api.telegram.org/bot{tok}/{method}",
                                 json.dumps(params).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["result"]


def gh(method, path, body=None):
    req = urllib.request.Request(f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}/{path}",
                                 json.dumps(body).encode() if body else None, method=method,
                                 headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}",
                                          "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"{}")


def dispatch(job):
    gh("POST", "actions/workflows/factory.yml/dispatches", {"ref": "videos", "inputs": {"job": job}})


def main():
    try:
        updates = tg("getUpdates", timeout=0, allowed_updates=["message"])
    except urllib.error.HTTPError as e:
        print("getUpdates failed (maybe a webhook is set on this bot):", e.code)
        return
    if not updates:
        return
    for u in updates:
        m = u.get("message") or {}
        if m.get("chat", {}).get("id") != OWNER:
            continue
        words = (m.get("text") or "").strip().split()
        if not words:
            continue
        cmd = words[0].split("@")[0].lower()
        if cmd == "/video" and len(words) > 1 and words[1].lower() in JOBS:
            dispatch(JOBS[words[1].lower()])
            send("howitclicks", "owner", f"▶️ Boshlandi: {words[1]} videosi. Tayyor bo'lganda xabar keladi (30-60 daqiqa).")
        elif cmd == "/javob":
            dispatch("comments")
            send("howitclicks", "owner", "▶️ Izohlarga javob berish boshlandi.")
        elif cmd == "/holat":
            runs = gh("GET", "actions/workflows/factory.yml/runs?per_page=8").get("workflow_runs", [])
            icon = {"success": "✅", "failure": "❌", "cancelled": "⏹"}
            lines = [f"{icon.get(r['conclusion'], '⏳')} {r['display_title']} — {r['created_at'][5:16].replace('T', ' ')} UTC"
                     for r in runs] or ["Hali ish yo'q"]
            send("howitclicks", "owner", "🏭 Oxirgi ishlar:\n" + "\n".join(lines))
        else:
            send("howitclicks", "owner", HELP)
    tg("getUpdates", offset=updates[-1]["update_id"] + 1, timeout=0)  # mark as read


if __name__ == "__main__":
    main()
