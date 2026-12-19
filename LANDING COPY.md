# Landing Copy — LLM Cost Optimizer (Meterline)

## Hero Section

- **Headline (8 words):** Stop overpaying for frontier models on every request.
- **Subheadline (22 words):** Describe your LLM workload in plain English to compare six providers, spot missed caching and batch discounts, and see real monthly savings.
- **Primary CTA:** Analyze My LLM Spend (Free)
- **Secondary CTA:** Try sample workload

## Social Proof _(Mocked for assignment)_

> **Note:** The quotes and metrics below are mocked placeholders representing target user feedback and are not real customer testimonials.

- _"We cut our projected classification and summarization bill by 62% just by seeing which tasks didn't need a frontier model."_ — **VP of Engineering, Seed-stage B2B SaaS** _(mocked)_
- _"The prompt-caching math alone showed us we were leaving over $1,400/month on the table."_ — **Staff Platform Engineer, AI-native Startup** _(mocked)_
- _Trusted by engineering teams reviewing $5K–$50K/month in API spend._ _(mocked)_

## Frequently Asked Questions (FAQ)

### 1. Is my data stored?

No login is required to calculate your costs, and nothing is saved unless you explicitly submit your email to save and share a report. When you do save a report, your email and company name are kept private and stripped completely from the public shareable `/report/[id]` link—only the workload configuration, models, volumes, and savings breakdown are visible publicly.

### 2. How accurate is this?

Every cost calculation is deterministic code using published per-token list prices and documented prompt-caching/batch discounts from each provider's official pricing page (tracked in `PRICING_SOURCES.md`). Model quality tiers are mapped per task type with public references (`MODEL_TIERS.md`). AI is used _only_ to turn your plain-English description into form fields, which you review and edit before any math runs. Actual invoices may vary slightly depending on exact tokenizers, retries, and future provider price changes.

### 3. Do I need to enter my API key?

Never. We only need your estimated monthly request volume, average input/output tokens, task type, and current provider/model. Your production API keys and prompt payloads never leave your system.

### 4. What if my setup is already efficient?

We don't invent fake savings. If your projected savings are under $50/month, the report says so honestly and lets you opt in for alerts if pricing drops for your stack in the future.

### 5. Why do you apply savings levers sequentially instead of adding them up?

Adding raw percentages double-counts savings—for example, caching discounts on a model you just downgraded away from aren't real savings. We apply model downgrade, prompt caching, batch pricing, routing, and committed capacity sequentially on the remaining spend so the final number reflects what you can actually keep.
