# Prompts & Output Schema

## Plain-English Workload Intake Prompt

The server route `src/app/api/parse-workload/route.ts` calls the Gemini REST API (`v1beta/models/gemini-3.5-flash-lite:generateContent`) through `src/lib/ai-intake.ts`. It uses `responseMimeType: "application/json"` plus `responseSchema` for structured output to map plain-English workload descriptions into `WorkloadLine[]`. The API key is read only on the server from `GEMINI_API_KEY` (or `GOOGLE_API_KEY`), and new Gemini models avoid deprecated sampling parameters such as `temperature`.

### Output Schema

- `lines`: non-empty array of workload line objects (`label`, `modelId`, `monthlyRequests`, `avgInputTokens`, `avgOutputTokens`, `taskType`, `qualityRequirement`, `repeatedPrefixShare`, `batchableShare`).
- Every parsed response is validated and normalized in code via `validateAndNormalizeIntake` (`src/lib/ai-intake.ts`), tracking inferred or defaulted fields in `inferredFields`.

### What Didn't Work & Guardrails

- Relying on raw free-form text from an LLM broke downstream math when numbers or model names were omitted or formatted inconsistently. Enforcing JSON output + deterministic schema validation + automatic fallback to the manual form makes intake reliable even when the LLM times out, returns invalid fields, or is disabled (`AI_INTAKE_ENABLED=false`).
- Cost calculation and model recommendations remain 100% deterministic in `src/lib/cost-engine.ts`—never delegated to an LLM.
