# Prompts & Output Schema

## Plain-English Workload Intake Prompt

The server route `src/app/api/parse-workload/route.ts` calls Groq's OpenAI-compatible Chat Completions API through `src/lib/ai-intake.ts`. `GROQ_API_KEY` is read only on the server; the intake model comes from `GROQ_MODEL`, and the endpoint base URL comes from `GROQ_BASE_URL` (default `https://api.groq.com/openai/v1`). Requests use JSON Mode (`response_format: { type: "json_object" }`) with explicit JSON-only prompt instructions.

The prompt asks Groq to extract one object per distinct workload and to omit fields that are not explicitly stated. Missing values are filled by the existing `validateAndNormalizeIntake` defaults and reported in `inferredFields` for user review; the model is never asked to guess or invent values.

### Output Schema

- `lines`: non-empty array of workload line objects (`label`, `modelId`, `monthlyRequests`, `avgInputTokens`, `avgOutputTokens`, `taskType`, `qualityRequirement`, `repeatedPrefixShare`, `batchableShare`).
- `modelId` must match an entry in the existing cost-model catalog; enums and numeric ranges are re-validated in code.
- Every parsed response is validated and normalized in code via `validateAndNormalizeIntake` (`src/lib/ai-intake.ts`), tracking inferred or defaulted fields in `inferredFields`.

### What Didn't Work & Guardrails

- Relying on raw free-form text from an LLM broke downstream math when numbers or model names were omitted or formatted inconsistently. JSON Mode + deterministic server-side schema validation + automatic fallback to the manual form keeps intake reliable when the LLM times out, returns invalid fields, or is disabled (`AI_INTAKE_ENABLED` must be `true`).
- Invalid keys (401/403), rate limits (429), insufficient credits/quota, unsupported models, network errors/timeouts, and invalid JSON all produce a fallback response; the manual workload form stays fully usable.
- Cost calculation and model recommendations remain 100% deterministic in `src/lib/cost-engine.ts`—never delegated to an LLM.
