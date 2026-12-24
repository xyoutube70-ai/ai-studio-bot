"""Impuls + Zona strategiyasi: XAUUSD, M5, faqat H1 trend bo'yicha.

Narx bir tomonga kuchli uchadi (impuls), cho'qqi yoki tubda to'xtaydi (zona), teskari
sham yopiladi - signal. SL: cho'qqi/tub ortida, TP: impuls boshlangan joy.
Qoidalar TradingView'dagi "Impuls + Zona | XAUUSD" indikatori bilan bir xil.
"""
import numpy as np
import pandas as pd
import requests

URL = "https://api.hyperliquid.xyz/info"  # oltinning jonli spot narxi, kalit kerak emas
BARS, POWER, FRESH, ZONE, SL_BUF = 30, 4.0, 12, 0.25, 0.5
# GitHub botni soatiga bir marta uyg'otadi. Shu orada narx kirishdan SL masofasining
# 30% idan uzoqlashgan yoki foyda xavfdan kichik qolgan bo'lsa, signal eskirgan.
MAX_DRIFT, MIN_RR = 0.3, 1.0


def fetch(now: pd.Timestamp, traded: pd.DatetimeIndex) -> pd.DataFrame:
    """Yopilgan M5 shamlar. Hyperliquid 24/7 ishlaydi, shuning uchun faqat oltin
    fyuchersi (traded, 15M) savdoda bo'lgan vaqtdagilari olinadi: dam olish va bayramsiz."""
    end = int(now.timestamp() * 1000)
    r = requests.post(URL, timeout=30, json={"type": "candleSnapshot", "req": {
        "coin": "xyz:GOLD", "interval": "5m", "startTime": end - 17 * 86_400_000, "endTime": end}})
    r.raise_for_status()
    k = r.json()
    df = pd.DataFrame({col: [float(c[col[0]]) for c in k] for col in ("open", "high", "low", "close")},
                      index=pd.to_datetime([c["t"] for c in k], unit="ms", utc=True))
    df = df[df.index + pd.Timedelta(minutes=5) <= now]
    return df[df.index.floor("15min").isin(traded) | (df.index > traded[-1])]


def signals(df: pd.DataFrame) -> pd.DataFrame:
    """Har sham uchun side: 1 BUY, -1 SELL, 0 yo'q; ext - cho'qqi/tub, org - impuls boshi."""
    o, h, l, c = (df[k] for k in ("open", "high", "low", "close"))
    tr = pd.concat([h - l, (h - c.shift()).abs(), (l - c.shift()).abs()], axis=1).max(axis=1)
    atr = tr.ewm(alpha=1 / 200, adjust=False).mean()
    top, bot = h.rolling(BARS).max(), l.rolling(BARS).min()
    top_ago = h.rolling(BARS).apply(lambda w: np.argmax(w[::-1]), raw=True)
    bot_ago = l.rolling(BARS).apply(lambda w: np.argmin(w[::-1]), raw=True)
    leg = top - bot
    # EMA50 faqat yopilgan H1 shamlardan
    h1 = c.resample("1h").last().dropna().ewm(span=50, adjust=False).mean().shift()
    trend = h1.reindex(df.index, method="ffill")

    strong = leg >= POWER * atr
    sell = (strong & (bot_ago > top_ago) & (top_ago <= FRESH) & (h.rolling(2).max() >= top - ZONE * leg)
            & (c < o) & (c < c.shift()) & (c < trend))
    buy = (strong & (top_ago > bot_ago) & (bot_ago <= FRESH) & (l.rolling(2).min() <= bot + ZONE * leg)
           & (c > o) & (c > c.shift()) & (c > trend))
    side = buy.astype(int) - sell.astype(int)
    ext, org = bot.where(buy, top), top.where(buy, bot)
    return pd.DataFrame({"side": side, "close": c, "ext": ext, "org": org, "sl": ext - side * SL_BUF * atr,
                         "ext_ago": bot_ago.where(buy, top_ago), "org_ago": top_ago.where(buy, bot_ago)})


def check(df: pd.DataFrame, since: pd.Timestamp) -> dict | None:
    """`since` dan keyin chiqqan eng yangi signal, agar narx hali kirish yaqinida bo'lsa."""
    s = signals(df)
    new = s[(s.index > since) & (s["side"] != 0)]
    if new.empty:
        return None
    s, i = new.iloc[-1], df.index.get_loc(new.index[-1])
    d, after, entry = int(s["side"]), df.iloc[i + 1:], float(df["close"].iloc[-1])
    lo, hi = sorted((s["sl"], s["org"]))
    risk = (entry - s["sl"]) * d
    if ((after["low"] <= lo) | (after["high"] >= hi)).any() or risk <= 0:
        return None  # SL yoki TP ga allaqachon tegib bo'lgan
    if abs(entry - s["close"]) > MAX_DRIFT * abs(s["close"] - s["sl"]) or (s["org"] - entry) * d < MIN_RR * risk:
        return None
    return {
        "side": "BUY" if d == 1 else "SELL", "entry": entry, "sl": float(s["sl"]), "tps": [float(s["org"])],
        "time": df.index[-1].isoformat(), "strategy": "Impuls + Zona",
        "impulse": [[df.index[i - int(s["org_ago"])].isoformat(), float(s["org"])],
                    [df.index[i - int(s["ext_ago"])].isoformat(), float(s["ext"])]],
    }
