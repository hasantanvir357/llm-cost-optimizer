# User Interviews & Feedback Summary

## 1. Sam — Beginner Developer

- **Background:** Recently started using LLM APIs in small projects; unfamiliar with token pricing and cost optimization.
- **Key Pain Point:** Picks the first working model for every request without tracking input/output token growth or repeated prompts.
- **Tool Feedback:** Found the Plain-English intake box very approachable because it removes initial technical friction. The current vs. optimized spend comparison clearly showed the impact of model choice.
- **Next Improvement:** Add a short one-line practical example beside each optimization lever for beginners.

## 2. Albert — Intermediate Developer

- **Background:** Comfortable integrating LLMs and building app flows, but has not systematically applied cost/token-saving techniques.
- **Key Pain Point:** Focuses on shipping features; sends long contexts repeatedly and struggles to calculate realistic savings without double-counting.
- **Tool Feedback:** Liked the sequential lever breakdown (`Downgrade → Caching → Batch → Smart Routing → Committed Capacity`), the Top 3 model options table, and shareable/printable reports for team reviews.
- **Next Improvement:** Highlight safe options even more clearly for workloads requiring strict quality (`must_stay_frontier`).

## 3. Frank — Senior / Experienced Developer

- **Background:** Deeply tests models, token economics, and prompt design to balance cost savings with customer satisfaction and output quality.
- **Key Pain Point:** Knows that blindly switching to cheaper models can increase retries and hurt UX; wants realistic trade-offs instead of inflated savings.
- **Tool Feedback:** Appreciated the deterministic cost engine, honest handling of already-efficient workloads (no artificial savings), and explicit `Quality Fit` / `Trade-off` columns.
- **Next Improvement:** Add prompt-level guidance notes (e.g., reducing retries and trimming redundant context) in future iterations.
