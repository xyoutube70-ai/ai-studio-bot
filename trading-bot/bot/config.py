import os

# name: (yahoo belgisi, kanalda ko'rinadigan nom, kasr xonalari)
SYMBOLS = {
    "XAUUSD": ("GC=F", "XAUUSD (Oltin) 🥇", 2),
    "US100": ("NQ=F", "US100 / USTEC (Nasdaq) 📈", 1),
}
TIMEFRAMES = ["15M", "1H", "4H"]

# Yahoo fyuchers narxlari brokerdagi narxdan biroz farq qilishi mumkin.
# Farqni shu yerda yoki GitHub Variables orqali kiriting (masalan XAUUSD_OFFSET=-12.5)
OFFSETS = {name: float(os.environ.get(f"{name}_OFFSET", "0") or 0) for name in SYMBOLS}

SIGNAL_MAX_AGE_HOURS = {"5M": 24, "15M": 24, "1H": 72, "4H": 168}
