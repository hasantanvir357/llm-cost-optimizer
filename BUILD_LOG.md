# Build Log

## Day 1 — 2026-12-15

**Hours worked:** 2
**Shipped today:** Initialized Next.js + TypeScript + Tailwind repository, deployed live baseline to Vercel, structured project directories, defined TypeScript workload types, added 6-provider pricing catalog (`models.ts`), and documented `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
**Learned:** Separating deterministic model pricing and task quality ranks early keeps the cost engine predictable and auditable without relying on LLM guesswork.
**Stuck on:** Ensuring clean folder structure and minimal boilerplate before starting the cost engine logic.
**Tomorrow:** Implement the deterministic `cost-engine.ts` with sequential lever math (preventing double-counting), write automated unit tests, and set up GitHub Actions CI.

## Day 2 — 2026-12-16

**Hours worked:** 2
**Shipped today:** Built Plain-English AI intake API (`/api/parse-workload`), IP rate-limiting and daily spend safety guardrails (`rate-limit.ts`), `PROMPTS.md`, interactive UI (`PlainEnglishBox`, `WorkloadForm`, `ResultsView`, `page.tsx`), hardened cost-engine/URL/localStorage validation, expanded unit tests to 12/12 passing, and got CI green.
**Learned:** Strict input sanitization, safe URL encoding, and sequential lever math keep calculations deterministic and UI state resilient across reloads and shareable links.
**Stuck on:** Resolving a `LayoutProps` type error and Node 24 test-flag alignment in GitHub Actions CI before getting a green run.
**Tomorrow:** Polish any remaining edge cases, prepare shareable/printable report flow, and run a mentor follow-up review ahead of the deadline.

## Day 3 — 2026-12-17

**Hours worked:** 2
**Shipped today:** Added Print / Save PDF support and print-friendly styles to `ResultsView.tsx`, verified shareable URL (`?w=`) flow, configured separate local dev ports (`3000` for `llm-cost-optimizer` and `3001` for `greenbasket-client`), confirmed hydration warning came from a browser extension (`cz-shortcut-listen`), and documented structured 3-tier user interview feedback in `USER_INTERVIEWS.md`.
**Learned:** Combining clean print/share states with honest deterministic calculations makes reports easier to review across beginner, intermediate, and senior developer perspectives.
**Stuck on:** Resolving a temporary dual-project `localhost:3000` port overlap and Windows PowerShell `Get-Content -Raw` compatibility while updating the second project.
**Tomorrow:** Do a final end-to-end polish pass, review the mentor follow-up checklist, and verify all documentation ahead of the deadline.

## Day 4 — 2026-12-18

**Hours worked:** 1
**Shipped today:** Audited the repository against assignment requirements, reviewed staged doc/config updates (`README.md`, `ARCHITECTURE.md`, `TESTS.md`, `package.json`, and renamed root markdown files), migrated AI intake to Groq with Gemini/fallback checks, refined UI styling/background/favicon, and prepared OpenCode prompts for remaining MVP gaps.
**Learned:** Keeping automated audits separated from human-only deliverables (like real customer interviews and honest logs) prevents gaps and keeps review clear.
**Stuck on:** Temporary live-site connection timeout (`ERR_CONNECTION_TIMED_OUT`) and completing the remaining lead-capture, `/report/[id]`, and OG metadata work.
**Tomorrow:** Run the OpenCode prompt for lead capture, `/report/[id]`, and OG metadata, verify live deployment, and record remaining day entries honestly.

## Day 5 — 2026-12-19

**Hours worked:** 2
**Shipped today:** Reviewed and staged the lead capture, file-backed report persistence, `/report/[id]` shareable view, and dynamic OG/Twitter metadata implementation; verified Vercel environment/redeploy checklist and started filling remaining root markdown documentation.
**Learned:** Separating report persistence behind a clean store interface keeps PII out of public shareable views while preserving deterministic cost-engine tests.
**Stuck on:** Finalizing remaining business/GTM markdown drafts and scheduling real customer conversation notes without fabricating responses.
**Tomorrow:** Complete remaining root markdown files, run final live-URL and Lighthouse mobile checks, and verify green CI on `main`.
