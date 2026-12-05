"""Strategiyani tarixiy ma'lumotda sinash: python backtest.py

Boshqaruv: 1/3 pozitsiya har TP da yopiladi, TP1 dan keyin SL entry ga suriladi.
"""
from bot import data
from bot.config import SYMBOLS, TIMEFRAMES
from bot.strategy import add_indicators, check_signal


def simulate(df, s, i):
    buy, risk = s["side"] == "BUY", abs(s["entry"] - s["sl"])
    sl, hit, r = s["sl"], 0, 0.0
    for j in range(i + 1, min(i + 300, len(df))):
        b = df.iloc[j]
        if (b["low"] <= sl) if buy else (b["high"] >= sl):
            return r + (0 if hit else -1.0)
        while hit < 3 and ((b["high"] >= s["tps"][hit]) if buy else (b["low"] <= s["tps"][hit])):
            r += abs(s["tps"][hit] - s["entry"]) / risk / 3
            hit += 1
            sl = s["entry"]
        if hit == 3:
            return r
    return r


if __name__ == "__main__":
    for name, (ysym, _, _) in SYMBOLS.items():
        for tf in TIMEFRAMES:
            df = add_indicators(data.fetch(ysym, tf))
            results, i = [], 210
            while i < len(df) - 1:
                s = check_signal(df, i)
                if s:
                    results.append(simulate(df, s, i))
                    i += 5
                i += 1
            n = len(results)
            if not n:
                print(f"{name:7} {tf:4} signal yo'q")
                continue
            wins = sum(x > 0 for x in results)
            print(f"{name:7} {tf:4} signallar={n:4}  foydali={wins/n:5.0%}  "
                  f"jami={sum(results):+7.1f}R  o'rtacha={sum(results)/n:+.2f}R  "
                  f"({df.index[0]:%Y-%m-%d} dan)")
