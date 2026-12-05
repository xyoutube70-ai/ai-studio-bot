"""Signal bot: bozorni tahlil qiladi, kanalga signal va TP/SL natijalarini yuboradi.

python main.py          -> bir marta tekshiradi (GitHub Actions uchun)
python main.py --loop   -> to'xtovsiz ishlaydi, har daqiqada (VPS / Railway uchun)
"""
import json
import sys
import time
from pathlib import Path

import pandas as pd

from bot import chart, data, telegram
from bot.config import OFFSETS, SIGNAL_MAX_AGE_HOURS, SYMBOLS, TIMEFRAMES
from bot.strategy import add_indicators, check_signal

STATE = Path(__file__).with_name("state.json")


def load_state():
    if STATE.exists():
        return json.loads(STATE.read_text())
    return {"last_bar": {}, "open": []}


def fmt(name, price):
    return f"{price + OFFSETS[name]:.{SYMBOLS[name][2]}f}"


def signal_text(name, tf, s):
    buy = s["side"] == "BUY"
    rr = abs(s["tps"][-1] - s["entry"]) / abs(s["entry"] - s["sl"])
    lines = [
        f"{'🟢 BUY' if buy else '🔴 SELL'} | <b>{SYMBOLS[name][1]}</b> | {tf}"
        + (" ⚡ Scalp (yuqori risk)" if tf == "15M" else ""),
        "",
        f"📍 Entry: <b>{fmt(name, s['entry'])}</b>",
        f"🛑 SL: <b>{fmt(name, s['sl'])}</b>",
    ]
    lines += [f"🎯 TP{k}: <b>{fmt(name, tp)}</b>" for k, tp in enumerate(s["tps"], 1)]
    lines += [
        "",
        f"📐 Geometrik markaz: {fmt(name, s['center'])} "
        f"({'arzon' if buy else 'qimmat'} zona)",
        f"🧪 Alchemist: {s['pattern']}",
        f"⚖️ R:R = 1:{rr:.1f}",
        "",
        "⚠️ Moliyaviy maslahat emas. Har savdoda 1–2% dan ortiq risk qilmang. "
        "TP1 dan keyin SL ni entry ga suring.",
    ]
    return "\n".join(lines)


def track(sig, bars):
    """Ochiq signal uchun yangi 15M shamlarni tekshiradi, xabarlar qaytaradi."""
    msgs, buy = [], sig["side"] == "BUY"
    sig["_label"], sig["_win"] = None, True
    name = sig["symbol"]
    for ts, b in bars.iterrows():
        hit_sl = b["low"] <= sig["sl"] if buy else b["high"] >= sig["sl"]
        if hit_sl:
            if sig["tp_hit"] > 0:
                sig["_label"] = f"🔒 Zararsiz yopildi (TP{sig['tp_hit']} olingan)"
                msgs.append(f"🔒 {name} {sig['tf']}: narx entry ga qaytdi — "
                            f"zararsiz yopildi (TP{sig['tp_hit']} olingan) ✅")
            else:
                sig["_label"], sig["_win"] = "❌ SL urildi", False
                msgs.append(f"❌ {name} {sig['tf']}: SL urildi ({fmt(name, sig['sl'])})")
            sig["closed"] = True
            break
        while sig["tp_hit"] < len(sig["tps"]):
            tp = sig["tps"][sig["tp_hit"]]
            if (b["high"] >= tp) if buy else (b["low"] <= tp):
                sig["tp_hit"] += 1
                sig["_label"] = f"✅ TP{sig['tp_hit']} olindi"
                msgs.append(f"✅ {name} {sig['tf']}: TP{sig['tp_hit']} olindi "
                            f"({fmt(name, tp)}) 🎯")
                if sig["tp_hit"] == 1:
                    sig["sl"] = sig["entry"]
                    msgs.append("➡️ SL entry ga surildi (risk 0)")
            else:
                break
        if sig["tp_hit"] == len(sig["tps"]):
            sig["_label"] = "🏆 Barcha TP lar olindi"
            msgs.append(f"🏆 {name} {sig['tf']}: barcha TP lar olindi!")
            sig["closed"] = True
            break
    if len(bars):
        sig["checked_until"] = bars.index[-1].isoformat()
    return msgs


def run_once():
    state = load_state()
    now = pd.Timestamp.now(tz="UTC")

    for name, (ysym, _, _) in SYMBOLS.items():
        frames = {}
        for tf in TIMEFRAMES:
            try:
                frames[tf] = data.closed_only(data.fetch(ysym, tf), tf, now)
            except Exception as e:  # tarmoq xatosi bo'lsa keyingi safar urinadi
                print(f"{name} {tf} ma'lumot olinmadi: {e}")

        # 1) Ochiq signallarni kuzatish
        m15 = frames.get("15M")
        for sig in [s for s in state["open"] if s["symbol"] == name]:
            if m15 is not None:
                new = m15[m15.index > pd.Timestamp(sig["checked_until"])]
                msgs = track(sig, new)
                if msgs:
                    caption = "\n".join(msgs)
                    try:
                        png = chart.draw_result(add_indicators(m15), f"{SYMBOLS[name][1][:-2].strip()} · {sig['tf']}",
                                                SYMBOLS[name][2], sig, sig["_label"], sig["_win"])
                        telegram.send_photo(png, caption, reply_to=sig.get("msg_id"))
                    except Exception as e:
                        print("Natija grafigi xatosi:", e)
                        telegram.send(caption, reply_to=sig.get("msg_id"))
            age = (now - pd.Timestamp(sig["time"])).total_seconds() / 3600
            if not sig.get("closed") and age > SIGNAL_MAX_AGE_HOURS[sig["tf"]]:
                telegram.send(f"⌛ {name} {sig['tf']}: signal muddati tugadi, "
                              f"pozitsiyani qo'lda boshqaring.", reply_to=sig.get("msg_id"))
                sig["closed"] = True

        # 2) Yangi signallar
        for tf, df in frames.items():
            key = f"{name}_{tf}"
            if len(df) < 220 or state["last_bar"].get(key) == df.index[-1].isoformat():
                continue
            state["last_bar"][key] = df.index[-1].isoformat()
            if any(s["symbol"] == name and s["tf"] == tf and not s.get("closed")
                   for s in state["open"]):
                continue
            dfi = add_indicators(df)
            sig = check_signal(dfi, len(df) - 1)
            if sig:
                try:
                    png = chart.draw(dfi, f"{SYMBOLS[name][1][:-2].strip()} · {tf}",
                                     SYMBOLS[name][2], sig)
                    msg_id = telegram.send_photo(png, signal_text(name, tf, sig))
                except Exception as e:
                    print("Grafik xatosi:", e)
                    msg_id = telegram.send(signal_text(name, tf, sig))
                state["open"].append({**sig, "symbol": name, "tf": tf, "tp_hit": 0, "sl0": sig["sl"],
                                      "msg_id": msg_id, "checked_until": sig["time"]})
                print(f"Signal: {name} {tf} {sig['side']} @ {sig['entry']}")

    state["open"] = [s for s in state["open"] if not s.get("closed")]
    STATE.write_text(json.dumps(state, indent=1))


if __name__ == "__main__":
    if "--loop" in sys.argv:
        while True:
            try:
                run_once()
            except Exception as e:
                print("Xato:", e)
            time.sleep(60)
    else:
        run_once()
