"""Yahoo Finance'dan bepul narx ma'lumotlari (API kalit kerak emas)."""
import pandas as pd
import requests

URL = "https://query1.finance.yahoo.com/v8/finance/chart/{sym}"
HEADERS = {"User-Agent": "Mozilla/5.0"}
# taymfreym -> (yahoo interval, oraliq, qayta guruhlash)
TF = {
    "15M": ("15m", "60d", None),
    "1H": ("1h", "730d", None),
    "4H": ("1h", "730d", "4h"),
}


def fetch(yahoo_symbol: str, tf: str) -> pd.DataFrame:
    interval, rng, resample = TF[tf]
    r = requests.get(URL.format(sym=yahoo_symbol), headers=HEADERS, timeout=30,
                     params={"interval": interval, "range": rng})
    r.raise_for_status()
    res = r.json()["chart"]["result"][0]
    q = res["indicators"]["quote"][0]
    df = pd.DataFrame({k: q[k] for k in ("open", "high", "low", "close")},
                      index=pd.to_datetime(res["timestamp"], unit="s", utc=True))
    df = df.dropna()
    if resample:
        df = df.resample(resample, origin="epoch").agg(
            {"open": "first", "high": "max", "low": "min", "close": "last"}).dropna()
    return df


def closed_only(df: pd.DataFrame, tf: str, now: pd.Timestamp) -> pd.DataFrame:
    """Hali yopilmagan oxirgi shamni olib tashlaydi."""
    minutes = {"15M": 15, "1H": 60, "4H": 240}[tf]
    return df[df.index + pd.Timedelta(minutes=minutes) <= now]
