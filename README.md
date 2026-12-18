# LLM Cost Optimizer

A deterministic LLM API cost analyzer and savings optimizer across six providers — OpenAI, Anthropic, Google (Gemini), Mistral, DeepSeek, and Groq. Describe your workload in plain English (or use the manual form), and the app estimates your current monthly spend, applies sequential optimization levers with no double-counting, and produces a shareable/printable savings report.

## How it works

1. **Describe** — Plain-English intake (`/api/parse-workload`) is parsed server-side by Groq's JSON-mode Chat Completions, then validated and normalized in code. Any LLM failure (missing key, 401/429/quota, timeout, invalid JSON) falls back automatically to the manual workload form.
2. **Configure** — Edit workload lines (model, task type, quality requirement, token volumes, repeated-prefix share, batchable share) in the manual form.
3. **Results** — `src/lib/cost-engine.ts` computes current vs. optimized spend with five sequential levers: model downgrade → prompt caching → batch pricing → smart routing → Meterline committed capacity. Savings thresholds are honest: under $50/month shows an "already lean" note, over $1,000/month shows a high-impact Meterline CTA.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables (server-side only, `.env.local` — see `.env.example`)

| Variable | Purpose |
| --- | --- |
| `AI_INTAKE_ENABLED` | Must be `true` to enable the plain-English AI intake; otherwise the manual form is used. |
| `GROQ_API_KEY` | Server-only Groq API key. Never exposed to the client. |
| `GROQ_MODEL` | Groq model used for workload parsing (must support JSON mode). |
| `GROQ_BASE_URL` | Optional; defaults to `https://api.groq.com/openai/v1`. |
| `NEXT_PUBLIC_SITE_URL` | Absolute site origin used for `metadataBase` (OG/Twitter links). Defaults to `http://localhost:3000`. |
| `REPORT_STORE_DIR` | Directory for the file-backed report store. Defaults to `.data/reports` (gitignored); point at a persistent volume in production. |
| `LEAD_NOTIFY_EMAIL` | Recipient for optional "new lead" notifications. Unset → notification no-op. |
| `RESEND_API_KEY` / `RESEND_FROM` | Optional Resend provider for lead notifications (checked first). |
| `POSTMARK_SERVER_TOKEN` / `POSTMARK_FROM` | Optional Postmark provider for lead notifications. |

## Lead capture & saved reports

- `POST /api/reports` validates the payload server-side (email format, bounded optional fields, 64 KB body cap, per-IP rate limit shared with AI intake), then persists a report via `src/lib/report-store.ts` (one JSON file per report under `REPORT_STORE_DIR`).
- The response returns a shareable `/report/[id]` path. Public report pages and their OG/Twitter metadata render **only** cost math — email, company, and role are never exposed (`toPublicReport`).
- An optional transactional email hook (`src/lib/lead-email.ts`) notifies `LEAD_NOTIFY_EMAIL` via Resend or Postmark after the response is sent; it is a safe no-op when unconfigured. AWS SES is not implemented yet (requires AWS SDK / SigV4).
- No database is configured yet: `src/lib/report-store.ts` is the single seam to swap in a DB-backed store.

## Scripts

```bash
npm run lint      # ESLint
npx tsc --noEmit  # TypeScript type-check
npm test          # Node test runner: 17 unit tests (cost engine, intake, share links, lead capture)
npm run build     # Production build
```

CI (`.github/workflows/ci.yml`) runs lint, type-check, and tests on pushes and pull requests to `main`.

## Repository layout

- `src/app` — App Router pages and API routes (`/api/parse-workload`, `/api/reports`, `/report/[id]`)
- `src/components` — UI (`PlainEnglishBox`, `WorkloadForm`, `ResultsView`, `LeadCaptureModal`)
- `src/lib` — `cost-engine.ts` (deterministic math), `ai-intake.ts` (server-side Groq call + schema validation), `rate-limit.ts` (per-IP rate limit + daily spend cap), `share-link.ts` (`?w=` share-link encode/decode)
- `src/data/models.ts` — 24-model pricing catalog (6 providers × 3 tiers), priced per 1M tokens
- `src/types` — Workload and report TypeScript types

## Documentation

`ARCHITECTURE.md`, `BUILD_LOG.md`, `TESTS.md`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`, `GTM.md`, `UNIT ECONOMICS.md`, `CUSTOMER CONVERSATIONS.md`, `LANDING COPY.md`, `METRICS.md`, `RETRO.md`, `USER_INTERVIEWS.md`
