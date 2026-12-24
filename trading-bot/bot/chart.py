"""Signal / tahlil grafigi: shamlar, EMA, geometrik zonalar, Entry/SL/TP chiziqlari."""
import io
import math

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402
from matplotlib.patches import Rectangle  # noqa: E402

from .impuls import ZONE  # noqa: E402
from .strategy import LOOKBACK  # noqa: E402

BG, GRID, TXT = "#0e1117", "#1f2633", "#c9d1d9"
UP, DOWN = "#26a69a", "#ef5350"
GOLD = "#f0b90b"


def _footer(sig):
    return f"{(sig or {}).get('strategy', 'Geometrik + Alchemist')} strategiya  •  Moliyaviy maslahat emas"


def draw(df, title, dp, sig=None, bars=110, brand="СИГНАЛ") -> bytes:
    """df: add_indicators natijasi. sig: {side, entry, sl, tps, label?} yoki None."""
    d = df.iloc[-bars:]
    w = df.iloc[-LOOKBACK:]
    ceiling, floor = w["high"].max(), w["low"].min()
    center, rng = math.sqrt(ceiling * floor), ceiling - floor

    fig, ax = plt.subplots(figsize=(12, 6.75), dpi=110)
    fig.patch.set_facecolor(BG)
    ax.set_facecolor(BG)
    x = range(len(d))
    extra = 14  # o'ng tomonda yozuvlar uchun joy

    impuls = bool(sig and "impulse" in sig)
    if impuls:
        # Impuls chizig'i va qaytish zonasi (cho'qqi yoki tub)
        (t0, org), (t1, ext) = sig["impulse"]
        x0, x1 = d.index.get_indexer(pd.to_datetime([t0, t1]))
        edge = ext + ZONE * (org - ext)
        ax.plot([x0, x1], [org, ext], color=GOLD, lw=2, ls=":")
        ax.fill_between([x1, len(d) + extra], ext, edge, color=GOLD, alpha=0.13, lw=0)
        ax.text((x0 + x1) / 2, (org + ext) / 2, f" Impuls {abs(org - ext):.0f}$", color=GOLD, fontsize=10,
                bbox=dict(facecolor=BG, edgecolor="none", alpha=0.7, pad=1))
    else:
        # Geometrik zonalar
        ax.axhspan(floor + 0.214 * rng, center, color=UP, alpha=0.08)
        ax.axhspan(center, floor + 0.786 * rng, color=DOWN, alpha=0.08)
        for lvl, name, col in [(ceiling, "Ship", "#8b949e"), (floor, "Pol", "#8b949e"),
                               (center, "Geometrik markaz", GOLD)]:
            ax.axhline(lvl, color=col, lw=1, ls="--" if col != GOLD else "-", alpha=0.8)
            lx = len(d) - 2 if sig else len(d) + extra - 0.5  # signal bo'lsa chapga suriladi
            ax.text(lx, lvl, f"{name}  {lvl:.{dp}f}", color=col,
                    fontsize=8.5, va="bottom", ha="right",
                    bbox=dict(facecolor=BG, edgecolor="none", alpha=0.7, pad=1))
        box = dict(facecolor=BG, edgecolor="none", alpha=0.85, pad=2)
        ax.text(1, floor + 0.214 * rng, "BUY zona", color=UP, fontsize=9, va="bottom", bbox=box)
        ax.text(1, floor + 0.786 * rng, "SELL zona", color=DOWN, fontsize=9, va="top", bbox=box)

    # Shamlar
    for i, (_, r) in enumerate(d.iterrows()):
        col = UP if r["close"] >= r["open"] else DOWN
        ax.vlines(i, r["low"], r["high"], color=col, lw=0.9)
        lo, hi = sorted((r["open"], r["close"]))
        ax.add_patch(Rectangle((i - 0.35, lo), 0.7, max(hi - lo, rng * 0.002),
                               color=col, lw=0))
    if not impuls:
        ax.plot(x, d["ema50"], color="#58a6ff", lw=1.2, label="EMA50")
        ax.plot(x, d["ema200"], color="#d2a8ff", lw=1.2, label="EMA200")

    # Signal chiziqlari
    if sig:
        buy = sig["side"] == "BUY"
        e, sl = sig["entry"], sig["sl"]
        start = len(d) - 1
        ax.fill_between([start, len(d) + extra], e, sl, color=DOWN, alpha=0.18)
        ax.fill_between([start, len(d) + extra], e, sig["tps"][-1], color=UP, alpha=0.14)
        lines = [(e, f"ENTRY {e:.{dp}f}", "#ffffff"), (sl, f"SL {sl:.{dp}f}", DOWN)]
        lines += [(tp, f"TP{k} {tp:.{dp}f}", UP) for k, tp in enumerate(sig["tps"], 1)]
        for lvl, lab, col in lines:
            ax.hlines(lvl, start, len(d) + extra, color=col, lw=1.4)
            ax.text(len(d) + extra - 0.5, lvl, lab, color=col, fontsize=9.5,
                    fontweight="bold", va="bottom", ha="right")
        if "LIMIT" not in sig.get("label", ""):
          arrow_y = d["low"].iloc[-1] if buy else d["high"].iloc[-1]
          ax.annotate("▲" if buy else "▼", (len(d) - 1, arrow_y), color=UP if buy else DOWN,
                      fontsize=18, ha="center", va="top" if buy else "bottom")
        lo_all = min(d["low"].min(), sl, *sig["tps"])
        hi_all = max(d["high"].max(), sl, *sig["tps"])
    else:
        lo_all, hi_all = d["low"].min(), d["high"].max()
    pad = (hi_all - lo_all) * 0.06
    ax.set_ylim(lo_all - pad, hi_all + pad)
    ax.set_xlim(-1, len(d) + extra)

    # Bezak
    head = title + (f"   |   {sig.get('label', sig['side'])}" if sig else "")
    ax.set_title(head, color="#ffffff", fontsize=14, fontweight="bold", loc="left", pad=12)
    ax.text(0.5, 0.5, brand, transform=ax.transAxes, fontsize=46, color="#ffffff",
            alpha=0.05, ha="center", va="center", fontweight="bold")
    ticks = list(range(0, len(d), max(len(d) // 8, 1)))
    ax.set_xticks(ticks)
    ax.set_xticklabels([d.index[t].strftime("%d.%m %H:%M") for t in ticks])
    ax.tick_params(colors=TXT, labelsize=8.5)
    ax.yaxis.tick_right()
    ax.grid(color=GRID, lw=0.6)
    for s in ax.spines.values():
        s.set_color(GRID)
    if not impuls:
        leg = ax.legend(loc="upper left", fontsize=8.5, facecolor=BG, edgecolor=GRID)
        for t in leg.get_texts():
            t.set_color(TXT)
    fig.text(0.01, 0.01, _footer(sig),
             color="#6e7681", fontsize=8)

    buf = io.BytesIO()
    fig.savefig(buf, format="png", facecolor=BG, bbox_inches="tight")
    plt.close(fig)
    return buf.getvalue()


def draw_result(df, title, dp, sig, result, win, brand="СИГНАЛ") -> bytes:
    """Natija grafigi: signal vaqtidan hozirgacha narx yo'li, Entry/SL/TP va natija."""
    t0 = pd.Timestamp(sig["time"])
    after = df[df.index >= t0]
    d = df.iloc[max(0, len(df) - len(after) - 30):]
    if len(d) > 160:
        d = d.iloc[-160:]
    entry_i = max(0, len(d) - len(after))
    sl0 = sig.get("sl0", sig["sl"])
    buy = sig["side"] == "BUY"

    fig, ax = plt.subplots(figsize=(12, 6.75), dpi=110)
    fig.patch.set_facecolor(BG)
    ax.set_facecolor(BG)
    end = len(d) + 10
    ax.fill_between([entry_i, end], sig["entry"], sl0, color=DOWN, alpha=0.15)
    ax.fill_between([entry_i, end], sig["entry"], sig["tps"][-1], color=UP, alpha=0.12)
    for i, (_, r) in enumerate(d.iterrows()):
        col = UP if r["close"] >= r["open"] else DOWN
        ax.vlines(i, r["low"], r["high"], color=col, lw=0.9)
        lo, hi = sorted((r["open"], r["close"]))
        ax.add_patch(Rectangle((i - 0.35, lo), 0.7, max(hi - lo, (d["high"].max() - d["low"].min()) * 0.002),
                               color=col, lw=0))
    lines = [(sig["entry"], f"ENTRY {sig['entry']:.{dp}f}", "#ffffff"), (sl0, f"SL {sl0:.{dp}f}", DOWN)]
    lines += [(tp, f"TP{k} {tp:.{dp}f}" + (" ✓" if k <= sig["tp_hit"] else ""), UP)
              for k, tp in enumerate(sig["tps"], 1)]
    for lvl, lab, col in lines:
        ax.hlines(lvl, entry_i, end, color=col, lw=1.3)
        ax.text(end - 0.5, lvl, lab, color=col, fontsize=9.5, fontweight="bold",
                va="bottom", ha="right")
    ax.axvline(entry_i, color=GOLD, lw=1, ls=":")
    ax.annotate("▲" if buy else "▼", (entry_i, sig["entry"]), color=UP if buy else DOWN,
                fontsize=16, ha="center", va="top" if buy else "bottom")
    lo_all = min(d["low"].min(), sl0, *sig["tps"])
    hi_all = max(d["high"].max(), sl0, *sig["tps"])
    pad = (hi_all - lo_all) * 0.06
    ax.set_ylim(lo_all - pad, hi_all + pad)
    ax.set_xlim(-1, end)

    color = UP if win else DOWN
    result = "".join(c for c in result if ord(c) < 0x2000).strip()  # emoji shriftda yo'q
    ax.set_title(f"{title}   |   {sig['side']}", color="#ffffff", fontsize=14,
                 fontweight="bold", loc="left", pad=12)
    ax.text(0.02, 0.95, result, transform=ax.transAxes, fontsize=20, fontweight="bold",
            color="#ffffff", va="top",
            bbox=dict(facecolor=color, edgecolor="none", alpha=0.9, pad=8,
                      boxstyle="round,pad=0.4"))
    ax.text(0.5, 0.5, brand, transform=ax.transAxes, fontsize=46, color="#ffffff",
            alpha=0.05, ha="center", va="center", fontweight="bold")
    ticks = list(range(0, len(d), max(len(d) // 8, 1)))
    ax.set_xticks(ticks)
    ax.set_xticklabels([d.index[t].strftime("%d.%m %H:%M") for t in ticks])
    ax.tick_params(colors=TXT, labelsize=8.5)
    ax.yaxis.tick_right()
    ax.grid(color=GRID, lw=0.6)
    for s in ax.spines.values():
        s.set_color(GRID)
    fig.text(0.01, 0.01, _footer(sig),
             color="#6e7681", fontsize=8)
    buf = io.BytesIO()
    fig.savefig(buf, format="png", facecolor=BG, bbox_inches="tight")
    plt.close(fig)
    return buf.getvalue()
