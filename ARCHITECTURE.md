# ARCHITECTURE

## Overview

Next.js (App Router) single-page app. All cost math is deterministic and runs client-side from a static pricing catalog; the only network calls to an LLM are server-side workload-intake parsing.

## Components

### Data layer

- `src/data/models.ts` — catalog of 24 models across 6 providers (OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq), each with `flagship` / `mid` / `small` tier, per-1M-token input/output prices, optional cache-read price, batch multiplier, and per-task quality ranks (`chat`, `classification`, `summarisation`, `code_generation`, `rag_qa`, `agentic`).
- `src/types/workload.ts` — `WorkloadLine`, `LineCostResult`, `CostReportSummary`, and lever types.

### Cost engine (deterministic)

`src/lib/cost-engine.ts` is pure and side-effect free:

1. `calculateRawModelCost` — tokens × price, clamped against NaN/negative inputs.
2. `evaluateWorkloadLine` applies five levers **sequentially on remaining spend** (each lever sees the output of the previous one, so savings cannot be double-counted):
   1. Model downgrade (respecting `must_stay_frontier` / `good_enough` / `cheapest_that_works` rank limits)
   2. Prompt caching (capped so it cannot over-deduct)
   3. Batch pricing (applied to the eligible remaining share)
   4. Smart routing (conservative share to a cheaper model, quality-gated)
   5. Meterline committed capacity (flat 20% off remaining spend)
3. `calculateCostReport` — aggregates lines and sets honest status thresholds: `< $50/mo` → `already_efficient`, `> $1,000/mo` → `high_savings` with a Meterline CTA.

### AI intake (server-side only)

- `src/app/api/parse-workload/route.ts` — validates request shape/size, per-IP rate limit (15 req/min), 2,000-char input cap, and a daily estimated-spend cap before calling the LLM.
- `src/lib/ai-intake.ts` — Groq Chat Completions with JSON mode, 20s timeout, and error classification (auth, quota, rate limit, model/JSON-mode misconfig, network). Every response is re-validated by `validateAndNormalizeIntake` (enum/range/number checks, per-line `inferredFields`); anything invalid returns `fallbackToManual: true`. `GROQ_API_KEY` is read only via `process.env` in this server module — never referenced from a client component.
- Manual fallback: `WorkloadForm` remains fully usable when the LLM is disabled or fails.

### Safety

- `src/lib/rate-limit.ts` — in-memory per-IP sliding window (15/min, bounded IP map) plus a daily LLM spend cap (est. $0.002/call, $4.50/day ceiling) with UTC date rollover.

### Share & persistence

- `src/lib/share-link.ts` — UTF-8-safe base64 `?w=` URL parameter; `sanitizeWorkloadLines` coerces untrusted payloads (share links, `localStorage`) back into validated lines with unique ids.
- `src/app/page.tsx` — restores `?w=` first, then `localStorage`; all state flows through the same sanitizer.

### UI

- `PlainEnglishBox` → `/api/parse-workload` → parsed lines into the form (with inferred-field review notice).
- `WorkloadForm` → editable lines → `calculateCostReport` → `ResultsView` (KPI cards, sequential lever breakdown, top-3 model options, share link, print/PDF).

## Deployment notes

- Server-side env vars (`AI_INTAKE_ENABLED`, `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_BASE_URL`) are required for AI intake; the app degrades gracefully without them.
- Rate limiting and daily spend tracking are in-memory per instance; a multi-instance deployment would need a shared store (e.g., Redis) for global guarantees.
