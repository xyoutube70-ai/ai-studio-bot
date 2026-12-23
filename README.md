# Magnate FX

Treding tahlil sayti va alohida ilova (oʻzbek tilida, serversiz, bepul).

- **Sayt** (`index.html`): 60 ta mashhur strategiya + kanal strategiyasi, grafikka indikator kabi qoʻyiladi. AI reyting, neyron tarmoq, agentlar.
- **Magnate Trader** (`trader/`): telefonga oʻrnatiladigan ilova — kotirovka, grafik, demo savdo, tarix, AI robotlar.
- **Strategiyalar qoʻllanmasi** (`strategiyalar/`): har bir strategiya haqida oddiy tushuntirish.

Narxlar: Hyperliquid (oltin, kumush, neft, EUR/GBP/JPY, indeks, aksiya, kripto) va zaxira sifatida Binance.

## Tuzilishi

| Fayl | Vazifasi |
|---|---|
| `src/shell.html` | Ikkala sahifaning umumiy shabloni |
| `src/build.py` | Sahifalar, qoʻllanma, sitemap va service worker versiyasini yaratadi: `python3 src/build.py 5` |
| `js/core.js` | Bozorlar, narxlar, indikatorlar, Smart Money hisob-kitobi |
| `js/strategies.js` | Strategiyalar qoidalari va tarixda sinash |
| `js/strategy-info.js` | Nomlar, tavsiflar, kichik rasmlar |
| `js/learn.js`, `js/worker.js` | Neyron tarmoq va fon hisob-kitobi |
| `js/chart.js`, `js/strat-ui.js`, `js/agents.js`, `js/ui.js`, `js/app.js` | Interfeys |
| `js/trade.js`, `js/robots.js` | Faqat ilova: demo savdo va robotlar |

Bu oʻquv vositasi, moliyaviy maslahat emas.
