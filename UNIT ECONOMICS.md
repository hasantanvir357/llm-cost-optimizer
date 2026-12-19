# Unit Economics — LLM Cost Optimizer (Meterline)

> Note: Meterline is a fictional company for this assignment. All figures below are explicit planning assumptions used to model whether this free tool works as a profitable lead-generation engine.

## 1. Value of a Converted Customer (LTV)

Meterline sells committed-use LLM API capacity at a flat 20% discount off list price and runs a routing gateway.

- **Average target customer spend:** $12,000/month ($144,000/year) in LLM API spend at list price.
- **Meterline billed revenue (20% discount):** $9,600/month → **$115,200 ACV (annual contract value)**.
- **Assumed gross margin:** 15% (reseller/committed-capacity spread plus routing gateway value, after infra and support).
- **Annual gross profit per customer:** $115,200 × 15% = **$17,280/year**.
- **Assumed average retention:** 2.5 years (typical infrastructure/API gateway stickiness).
- **Estimated LTV (gross profit basis):** $17,280 × 2.5 = **$43,200**.

## 2. Customer Acquisition Cost (CAC) by GTM Channel

Cost to run the calculator itself is low because AI intake is hard-capped at $5/day ($150/month max), plus negligible hosting (~$25/month). Assuming ~500 reports/month, blended infra cost is **$0.35/report**.

| Channel                       | Monthly Direct Cost (Est.) | Time / Content Effort (Imputed) | Est. Leads (Emails)/mo | Est. CAC per Paying Customer     |
| ----------------------------- | -------------------------- | ------------------------------- | ---------------------- | -------------------------------- |
| Hacker News / X teardowns     | $0                         | ~$600                           | 35                     | ~$1,800 (at ~1% lead→customer)   |
| Founder & dev DMs             | $0                         | ~$800                           | 20                     | ~$2,200 (at ~1.8% lead→customer) |
| Shareable `/report/[id]` loop | $0 (infra only)            | ~$200                           | 25                     | ~$800 (at ~1% lead→customer)     |
| **Blended**                   | **$175 infra**             | **~$1,600**                     | **80**                 | **~$1,775–$2,200**               |

## 3. Required Funnel Conversion Rates

To keep CAC safely below 1/3 of annual gross profit ($5,760 target ceiling), the funnel works profitably even at modest SaaS/infra rates:

- **Completed report → Email lead:** 15%
- **Email lead → Qualified call booked (filtered to $1,000+/mo savings):** 10%
- **Call booked → Paying customer:** 15%
- **Overall report → Paying customer:** 0.15 × 0.10 × 0.15 = **0.225%** (1 customer per ~444 reports)

At $0.35/report infra + ~$1,600/mo content effort, 444 reports cost ~$1,755 total—giving an **LTV:CAC ratio well above 15:1** on gross profit and payback under **2 months** ($1,755 ÷ $1,440/mo gross profit).

## 4. What Must Be True to Drive $1M ARR in 18 Months

- **Customers needed:** $1,000,000 ÷ $115,200 ACV ≈ **9 paying customers** (or ~18 customers if average ACV is closer to $55,000/year).
- **Reports needed (at 0.225% end-to-end):** 9 ÷ 0.00225 = **4,000 completed reports** over 18 months (~222 reports/month, ~7–8/day).
- **Key assumptions that must hold:**
  1. High-savings teams ($1,000+/mo) actually trust the deterministic breakdown enough to book a call.
  2. Sales/founder follow-up converts at least ~15% of qualified calls without requiring a long enterprise procurement cycle.
  3. The shareable `/report/[id]` loop brings recurring organic traffic so CAC doesn't spike when launch buzz fades.
