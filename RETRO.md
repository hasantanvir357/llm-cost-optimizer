# Retrospective — LLM Cost Optimizer (Meterline)

## 1. The hardest bug you hit, and how you found it

The hardest issue showed up in two related places during deployment prep: first, getting reliable AI intake responses when my initial Gemini API key setup kept running into authentication and model-endpoint errors (`401`/`404`), and second, making sure `/report/[id]` returned a genuine HTTP `404` for unknown or invalid report IDs under Next.js Cache Components. I initially suspected the intake failures were a prompt or JSON schema bug, because the frontend was showing generic fallback messages. Checking server responses directly isolated the failure to API key/provider configuration rather than parsing. Migrating the server-side call in `src/lib/ai-intake.ts` to Groq with strict schema re-validation and clean manual-form fallback resolved intake reliability while keeping the UI usable even when AI is disabled.

For `/report/[id]`, page-level `notFound()` streamed the shell with HTTP `200` first, which breaks clean HTTP semantics for automated checks and link crawlers. Running an end-to-end check against `next start` caught this immediately. Adding a lightweight `src/proxy.ts` check before streaming allowed valid `?w=` previews while returning a real branded `404` (`noindex`) for missing or path-traversal IDs.

## 2. A decision you reversed during the week

Early in the build, I considered keeping the entire experience stateless on the home page via URL query parameters (`?w=`) so I wouldn't need any backend persistence or a lead-capture endpoint. That seemed faster and avoided storing user data altogether. After auditing the MVP requirements carefully, I reversed that decision: a URL-encoded query string alone can't support proper email lead capture, PII stripping on public links, or clean per-report dynamic Open Graph cards showing the savings figure.

I switched to implementing `POST /api/reports` with strict server-side validation, a swap-ready file-backed store (`src/lib/report-store.ts`) that structurally strips email and company name via `toPublicReport()`, a real `LeadCaptureModal.tsx`, and a dedicated `/report/[id]` route with dynamic `opengraph-image.tsx`. Keeping the storage layer isolated means moving to Supabase or Postgres later only requires swapping one module.

## 3. How your intake prompt evolved

An early version of the plain-English intake prompt assumed users always wrote neat numbers and explicit provider names. A messy input like _"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets"_ broke that draft in two ways: the model occasionally returned free-form prose around the JSON, and it left out required numeric fields when token lengths weren't mentioned explicitly.

To fix this, I tightened the prompt in `PROMPTS.md` to enforce a strict structured JSON schema, explicitly instruct the model to infer reasonable defaults when values are omitted, and record which fields were inferred so the UI can flag them clearly for user review. On the server side, I paired that with `validateAndNormalizeIntake()` to reject or coerce malformed payloads safely and fall back to the manual form on every error class (timeouts, 429s, invalid JSON, or refusals).

## 4. How you used AI coding tools

I used **OpenCode** (configured in VS Code with custom OpenAI-compatible providers) and Gemini chat throughout the week—primarily to speed up repetitive boilerplate, draft documentation audits, refine the creamy/papaya background with scattered math and provider SVG motifs, wire the `LeadCaptureModal.tsx` and `/report/[id]` routes, and run targeted `lint`/`tsc`/`test` verification passes.

I did not trust AI tools with core pricing math, security boundaries, or fabricated business evidence. Every cost lever was kept strictly deterministic in code and backed by 12 unit tests (plus 5 report-store/validation tests). One concrete time I caught an issue: an automated background/UI pass left cluttered tiny repeating lines across the viewport and initially flagged `.env.example` as untracked because `.gitignore`'s `.env*` rule silently ignored it. I caught both during manual review and fixed them before pushing.

## 5. Self-rating (1–10)

- **Discipline (8/10):** I kept steady progress across the build days, maintained a clean commit trail and honest `BUILD_LOG.md`, and closed major audit gaps quickly rather than ignoring them.
- **Code quality (8/10):** The codebase is strictly typed in TypeScript with clean separation between deterministic cost math, server-side validation, and UI, backed by 17 passing automated tests.
- **Design sense (8/10):** Moving from a cluttered grid to a clean creamy/papaya backdrop with subtle math/provider marks, sticky navigation, and print-friendly results made the app genuinely shareable.
- **Problem-solving (8/10):** Isolating API auth errors, adding a pre-streaming `404` proxy check, and keeping fallback paths intact solved real production edge cases cleanly.
- **Product thinking (7/10):** The deterministic breakdown, honest `< $50/mo` messaging, and PII-stripped shareable reports fit Meterline's lead-gen goal well, though real customer conversations still remain the biggest area to deepen.
