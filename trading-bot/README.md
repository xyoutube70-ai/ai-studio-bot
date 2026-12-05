# Geometrik + Alchemist signal bot (XAUUSD, US100)

Bot oltin (XAUUSD) va Nasdaq (US100 / USTEC) bozorini 15M, 1H, 4H taymfreymlarda
tahlil qiladi va Telegram kanalga Entry / SL / TP1-TP3 signal yuboradi.
Keyin signalni kuzatib, TP olinganini yoki SL urilganini o'sha xabarga javob qilib yozadi.

## Strategiya
- **Geometrik**: oxirgi 60 shamning shipi, poli va geometrik markazi (√(ship×pol)).
  BUY faqat arzon zonada, SELL faqat qimmat zonada.
- **Alchemist**: sham naqshi tasdig'i — Engulfing, Pin bar, Morning/Evening Star.
- **Trend filtri**: EMA50 / EMA200, RSI 35–65.
- **SL**: oxirgi 3 sham ekstremumi ± 1 ATR. **TP**: 1.618R, 2.618R, 4.236R (Fibonacci).

## 1-qadam: Telegram (faqat siz qila olasiz)
1. Telegram'da @BotFather → `/newbot` → bot tokenini oling.
2. Botni kanalingizga **admin** qilib qo'shing (xabar yuborish huquqi bilan).
3. Kanal ID: ochiq kanal bo'lsa `@kanal_nomi`, yopiq bo'lsa `-100...` raqami.

## Variant A: GitHub Actions (bepul)
1. Bu papkani yangi **public** GitHub repo'ga yuklang (private'da bepul daqiqalar yetmaydi;
   token kodda emas, Secrets'da saqlanadi).
2. Settings → Secrets and variables → Actions → New secret:
   `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
3. Actions → "Trading signals" → Run workflow. Shundan keyin har 15 daqiqada o'zi ishlaydi.

## Variant B: VPS (haqiqiy real vaqt, har daqiqa)
```bash
git clone <repo> && cd signal-bot
pip install -r requirements.txt
export TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=@kanal
nohup python main.py --loop > bot.log 2>&1 &
```
yoki Docker: `docker build -t signalbot . && docker run -d --restart=always -e TELEGRAM_BOT_TOKEN=... -e TELEGRAM_CHAT_ID=... signalbot`

## Variant C: Railway / Render
Repo'ni ulang — Dockerfile avtomatik topiladi. Environment'ga
`TELEGRAM_BOT_TOKEN` va `TELEGRAM_CHAT_ID` qo'shing. Worker sifatida ishga tushadi.

## Narx farqi
Narxlar Yahoo'dagi fyucherslardan (GC=F, NQ=F) olinadi va brokerdagi narxdan bir necha
punkt farq qilishi mumkin. Farqni `XAUUSD_OFFSET` / `US100_OFFSET` o'zgaruvchisi bilan
to'g'rilang (masalan broker 3770, Yahoo 3783 → `XAUUSD_OFFSET=-13`).

## Sinov
`python backtest.py` — strategiyani tarixiy ma'lumotda tekshiradi.

⚠️ Signallar moliyaviy maslahat emas. O'tmishdagi natija kelajakni kafolatlamaydi.
