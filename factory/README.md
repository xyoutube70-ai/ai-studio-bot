# Video zavod

GitHub Actions'da o'zi ishlaydigan zavod. Uchala YouTube kanal, Instagram va izohlarga javob shu yerda ishlaydi.
Claude ilovasining limitiga bog'liq emas: AI uchun API kaliti ishlatiladi.

## Qanday ishlaydi
- `.github/workflows/factory.yml`: jadval bo'yicha video qiladi (Samarqand vaqti bilan):
  - How It Clicks (YouTube + Instagram + Telegram kanal): 09:17, 18:17
  - How It Clicks (faqat Instagram Reels): 12:47, 16:47, 21:47
  - Smart Money Minute: 10:44, 20:44
  - Big Unc Michael: 11:36, 17:36
  - Izohlarga javob: har soatda
- `factory/run_agent.sh`: ishni Claude Code bilan bajaradi. Avval Claude API, u limitga tushsa bepul gateway.
- `factory/prompts/`: har bir ish uchun ko'rsatma. Yuklash va Telegram xabarlari Zapier orqali (hozirgi ulanishlar bilan).
- `factory/control.py`: @HowItClicksbot'ga yozilgan buyruqlarni har 10 daqiqada o'qiydi.

## Telegram buyruqlari (@HowItClicksbot, faqat egasining chatidan)
`/video howitclicks`, `/video smartmoney`, `/video bigunc`, `/video reels`, `/javob`, `/holat`, `/yordam`

## Sozlash (bir marta)
GitHub: repo → Settings → Secrets and variables → Actions.

Secrets:
| Nomi | Qayerdan |
|---|---|
| `ANTHROPIC_API_KEY` | console.anthropic.com → API Keys (balansga pul qo'shiladi) |
| `ZAPIER_MCP_URL` | mcp.zapier.com → serveringiz → Connect → server URL |
| `ZAPIER_MCP_TOKEN` | (faqat Zapier alohida token ko'rsatsa) |
| `TG_HOWITCLICKS_TOKEN` | @BotFather → /mybots → @HowItClicksbot → API Token (Revoke bosmang!) |
| `FREE_BASE_URL`, `FREE_API_KEY` | ixtiyoriy, bepul zaxira model gateway'i |

Variables:
| Nomi | Qiymat |
|---|---|
| `FACTORY_ENABLED` | `true` bo'lsa jadval ishlaydi (avval qo'lda sinab ko'ring) |
| `CLAUDE_MODEL` | standart `claude-sonnet-5-5` |
| `COMMENTS_MODEL` | standart `claude-haiku-5-5` |
| `VIDEO_BUDGET_USD` | bitta video uchun maksimal xarajat, standart `3` |
| `FREE_MODEL` | bepul gateway'dagi model nomi |

Qo'lda sinash: Actions → "Video zavod" → Run workflow → job.
