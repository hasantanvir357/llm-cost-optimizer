# Metrics — LLM Cost Optimizer (Meterline)

## North Star Metric
**Qualified High-Savings Reports Saved per Month** — completed cost reports where projected savings are ≥ $1,000/month and the user saves the report with their email (or clicks the Meterline call CTA).

**Why this metric:** Most engineers only audit LLM API spend a few times a year—after a bill spike, a quarterly finance review, or a major model launch—so daily active users (DAU) is the wrong North Star. A qualified, saved high-savings report directly measures both genuine utility and Meterline's actual sales pipeline.

## Three Input Metrics That Drive It
1. **Workload Completion Rate:** Percentage of visitors who enter at least one workload line (manually or via AI intake) and reach the results view. Measures whether token/task inputs feel frictionless.
2. **AI Intake Fallback & Edit Rate:** Share of AI-assisted parses that succeed without schema errors and require minimal manual correction. Protects trust and keeps AI costs bounded.
3. **Shareable Report Engagement (`/report/[id]`):** Saved reports per 100 completed analyses, plus click-throughs on shared links and OG previews. Measures the organic growth loop.

## What We Would Instrument First
- **Funnel events (privacy-safe, no prompt bodies or emails in analytics):** `intake_submitted`, `intake_fallback_triggered`, `report_calculated`, `lead_modal_opened`, `report_saved`, `share_link_copied`, and `meterline_cta_clicked`.
- **Operational guardrails:** `POST /api/reports` 429/400 rates, Groq/LLM daily spend counter vs. the $5/day cap, and `/report/[id]` + OG image response times.

## What Number Would Make Us Change Direction
- If **completed report → saved lead** stays below **3%** after 500+ reports and 2+ targeted teardown posts, either the savings math isn't believable enough or the post-results lead ask is poorly timed.
- If **AI intake fallback rate** exceeds **25%** on real inputs, tighten the prompt/schema or default straight to guided manual presets instead of spending more on LLM retries.
- If **high-savings CTA clicks** are high but call bookings are near zero, revisit the $1,000/month threshold or Meterline's 20% committed-capacity framing.