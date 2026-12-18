# TESTS

## Automated unit tests

Runner: Node's built-in test runner with type stripping (no extra test framework).

```bash
npm test
# = node --experimental-strip-types --test src/lib/cost-engine.test.ts
```

**Result: 17 tests, 17 passing, 0 failing** (verified 2026-12-18).

| # | Test | What it guards |
| --- | --- | --- |
| 1 | Calculates positive baseline cost for a standard workload | Raw cost math is non-zero and correct for a typical line |
| 2 | Prevents double-counting: sum of individual levers never exceeds total savings | Lever savings cannot exceed total savings |
| 3 | Respects must_stay_frontier by not downgrading to a rank-3 small model | Quality gate on model selection |
| 4 | Applies prompt caching savings only when repeatedPrefixShare > 0 | Caching lever is conditionally applied |
| 5 | Marks small or zero savings honestly as already_efficient without inventing savings | `< $50/mo` honest-note threshold |
| 6 | Marks savings above $1,000/month as high_savings | `> $1,000/mo` Meterline CTA threshold |
| 7 | Validates well-formed LLM intake JSON and normalizes fields | AI intake schema validation + defaults |
| 8 | Rejects malformed LLM intake payload cleanly for manual fallback | Manual fallback on bad LLM output |
| 9 | inferredFields are scoped per line, never accumulated across lines | Inferred-field bookkeeping correctness |
| 10 | Zero, negative and NaN inputs never produce NaN or negative costs | Input clamping / robustness |
| 11 | Sequential levers sum exactly to total savings (no double-counting) | Exact lever-to-total reconciliation |
| 12 | Share-link encoding round-trips and rejects malformed payloads | `?w=` encode/decode + sanitizer |
| L1 | Accepts a valid lead submission and trims whitespace | Lead payload contract (`validateLeadSubmission`) |
| L2 | Rejects invalid email, invalid spend band, and missing lines | Server-side lead validation |
| L3 | Bounds optional lead fields instead of rejecting | Company/role length caps |
| L4 | Save/get round-trip persists lead + lines, and public projection strips PII | File-backed store + PII stripping (`toPublicReport`) |
| L5 | getReport rejects path-traversal ids and reports unknown ids as null | Report id safety |

The `L*` tests live in `src/lib/report-store.test.ts` and run in the same `npm test` invocation.

## Static checks

```bash
npm run lint      # ESLint (eslint-config-next) — 0 errors/warnings
npx tsc --noEmit  # TypeScript strict type-check — 0 errors
```

Both run in CI (`.github/workflows/ci.yml`) on every push and pull request to `main`, alongside `npm test`.

## Not covered (manual)

- End-to-end browser flows (AI intake → form → results → share/print) on the live deployment.
- Lighthouse mobile performance/a11y audit on the live URL.
- Real Groq API failure modes (401/429/quota) against a live key — error paths are unit-tested only at the validation layer.
