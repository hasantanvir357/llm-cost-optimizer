# Prompts & Output Schema

## Plain-English Workload Intake Prompt

The server route `src/app/api/parse-workload/route.ts` uses a structured JSON response format (`response_format: { type: "json_object" }`) with low temperature (`0.1`) to map plain-English workload descriptions into `WorkloadLine[]`.

### Output Schema

- `lines`: non-empty array of workload line objects (`label`, `modelId`, `monthlyRequests`, `avgInputTokens`, `avgOutputTokens`, `taskType`, `qualityRequirement`, `repeatedPrefixShare`, `batchableShare`).
- Every parsed response is validated and normalized in code via `validateAndNormalizeIntake` (`src/lib/ai-intake.ts`), tracking inferred or defaulted fields in `inferredFields`.

### What Didn't Work & Guardrails

- Relying on raw free-form text from an LLM broke downstream math when numbers or model names were omitted or formatted inconsistently. Enforcing JSON output + deterministic schema validation + automatic fallback to the manual form makes intake reliable even when the LLM times out, returns invalid fields, or is disabled (`AI_INTAKE_ENABLED=false`).
- Cost calculation and model recommendations remain 100% deterministic in `src/lib/cost-engine.ts`—never delegated to an LLM.
