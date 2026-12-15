# Model Tiers & Quality Mapping

Models are grouped into `flagship`, `mid`, and `small` tiers per provider, and ranked (`1` = strongest fit, `2` = good fit, `3` = basic/cheapest) across six task types: `chat`, `classification`, `summarisation`, `code_generation`, `rag_qa`, and `agentic`.

## Selection Rules by Quality Requirement

- **Must stay frontier:** Keeps a rank-1 model for the selected task type.
- **Good enough is fine:** Allows moving from a rank-1 flagship model to a rank-1 or rank-2 mid/small model when it lowers cost without hurting task fit.
- **Cheapest that works:** Selects the lowest-cost model that satisfies at least rank-2 for `must_stay_frontier`/`good_enough`, or rank-3 when `cheapest_that_works` is explicitly chosen.

## Judgment Notes

- Agentic/multi-step tasks penalize smaller models (`rank 3`) more heavily than simple classification or short summarisation because multi-step tool/reasoning drift compounds across turns.
- Hosted open-weight models on Groq provide low-cost, low-latency options for high-volume chat, classification, and summarisation workloads.
