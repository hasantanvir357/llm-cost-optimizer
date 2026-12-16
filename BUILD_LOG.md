# Build Log

## Day 1 — 2026-12-15

**Hours worked:** 2
**Shipped today:** Initialized Next.js + TypeScript + Tailwind repository, deployed live baseline to Vercel, structured project directories, defined TypeScript workload types, added 6-provider pricing catalog (`models.ts`), and documented `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
**Learned:** Separating deterministic model pricing and task quality ranks early keeps the cost engine predictable and auditable without relying on LLM guesswork.
**Stuck on:** Ensuring clean folder structure and minimal boilerplate before starting the cost engine logic.
**Tomorrow:** Implement the deterministic `cost-engine.ts` with sequential lever math (preventing double-counting), write automated unit tests, and set up GitHub Actions CI.

## Day 2 — 2026-12-16

**Hours worked:** 2
**Shipped today:** Implemented deterministic cost engine (`cost-engine.ts`), added 8 automated unit tests (`cost-engine.test.ts`), configured `.github/workflows/ci.yml`, and started Plain-English AI intake and cost guardrails.
**Learned:** Explicit type-only imports and relative `.ts` paths keep Node's test runner and TypeScript type-checker aligned without extra heavy test frameworks.
**Stuck on:** Resolving module resolution and type-only import errors under Node's test runner.
**Tomorrow:** Build the interactive UI (workload form, plain-English box, results view with chart, and shareable report link).
