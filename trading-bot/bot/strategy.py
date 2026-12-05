"""Geometrik + Alchemist strategiyasi.

Geometrik qism: oxirgi N shamdagi eng yuqori (ship) va eng past (pol) narx,
ularning geometrik o'rtachasi (markaz = sqrt(ship*pol)) va Fibonacci darajalari.
BUY faqat "arzon zona"da (markazdan past, lekin 0.214 dan yuqori),
SELL faqat "qimmat zona"da (markazdan yuqori, lekin 0.786 dan past).

Alchemist qism: sham naqshlari formulasi - engulfing, pin bar (hammer /
shooting star), morning/evening star. Signal faqat naqsh tasdiqlasa chiqadi.

Trend filtri: EMA50/EMA200. SL - oxirgi 3 sham ekstremumi + 1 ATR.
TP lar Fibonacci progressiyasi: 1.618R, 2.618R, 4.236R.
"""
import math

import pandas as pd

LOOKBACK = 60
TP_RATIOS = (1.618, 2.618, 4.236)  # Fibonacci kengayishlari


def add_indicators(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["ema50"] = df["close"].ewm(span=50, adjust=False).mean()
    df["ema200"] = df["close"].ewm(span=200, adjust=False).mean()
    prev_close = df["close"].shift()
    tr = pd.concat([df["high"] - df["low"],
                    (df["high"] - prev_close).abs(),
                    (df["low"] - prev_close).abs()], axis=1).max(axis=1)
    df["atr"] = tr.ewm(alpha=1 / 14, adjust=False).mean()
    delta = df["close"].diff()
    gain = delta.clip(lower=0).ewm(alpha=1 / 14, adjust=False).mean()
    loss = (-delta.clip(upper=0)).ewm(alpha=1 / 14, adjust=False).mean()
    df["rsi"] = 100 - 100 / (1 + gain / loss.replace(0, 1e-9))
    return df


def candle_pattern(df: pd.DataFrame, i: int) -> tuple[str | None, str | None]:
    """Alchemist sham formulasi. (yo'nalish, naqsh nomi) qaytaradi."""
    o, h, l, c = (df[k].iloc[i] for k in ("open", "high", "low", "close"))
    po, pc = df["open"].iloc[i - 1], df["close"].iloc[i - 1]
    rng = h - l
    if rng <= 0:
        return None, None
    body = abs(c - o)
    upper, lower = h - max(o, c), min(o, c) - l

    # Engulfing
    if c > o and pc < po and c >= po and o <= pc and body > abs(pc - po):
        return "BUY", "Bullish Engulfing"
    if c < o and pc > po and c <= po and o >= pc and body > abs(pc - po):
        return "SELL", "Bearish Engulfing"
    # Pin bar
    if lower >= 2 * body and lower >= 0.55 * rng and c >= l + 0.6 * rng:
        return "BUY", "Hammer (Pin bar)"
    if upper >= 2 * body and upper >= 0.55 * rng and c <= l + 0.4 * rng:
        return "SELL", "Shooting Star (Pin bar)"
    # Morning / Evening star
    o2, c2 = df["open"].iloc[i - 2], df["close"].iloc[i - 2]
    small_mid = abs(pc - po) <= 0.35 * abs(c2 - o2)
    if c2 < o2 and small_mid and c > o and c > (o2 + c2) / 2:
        return "BUY", "Morning Star"
    if c2 > o2 and small_mid and c < o and c < (o2 + c2) / 2:
        return "SELL", "Evening Star"
    return None, None


def check_signal(df: pd.DataFrame, i: int) -> dict | None:
    """i-indeksdagi YOPILGAN sham bo'yicha signal tekshiradi."""
    if i < 210:
        return None
    window = df.iloc[i - LOOKBACK:i]
    ceiling, floor = window["high"].max(), window["low"].min()
    rng = ceiling - floor
    if rng <= 0:
        return None
    center = math.sqrt(ceiling * floor)
    bar = df.iloc[i]
    atr, rsi = bar["atr"], bar["rsi"]

    side, pattern = candle_pattern(df, i)
    if not side:
        return None

    if side == "BUY":
        trend_ok = bar["close"] > bar["ema200"] and bar["ema50"] > bar["ema200"]
        zone_ok = floor + 0.214 * rng <= bar["low"] <= center
        rsi_ok = 35 <= rsi <= 65
        if not (trend_ok and zone_ok and rsi_ok):
            return None
        entry = bar["close"]
        sl = df["low"].iloc[i - 2:i + 1].min() - 1.0 * atr
        risk = entry - sl
    else:
        trend_ok = bar["close"] < bar["ema200"] and bar["ema50"] < bar["ema200"]
        zone_ok = center <= bar["high"] <= floor + 0.786 * rng
        rsi_ok = 35 <= rsi <= 65
        if not (trend_ok and zone_ok and rsi_ok):
            return None
        entry = bar["close"]
        sl = df["high"].iloc[i - 2:i + 1].max() + 1.0 * atr
        risk = sl - entry

    # Juda tor yoki juda keng stoplarni o'tkazib yuboramiz
    if not (0.5 * atr <= risk <= 4 * atr):
        return None
    sign = 1 if side == "BUY" else -1
    tps = [entry + sign * r * risk for r in TP_RATIOS]
    return {
        "side": side, "entry": entry, "sl": sl, "tps": tps,
        "pattern": pattern, "center": center,
        "ceiling": ceiling, "floor": floor,
        "time": df.index[i].isoformat(),
    }
