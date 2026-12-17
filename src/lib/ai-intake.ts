import type { QualityRequirement, TaskType, WorkloadLine } from '../types/workload.ts';
import { LLM_MODELS } from '../data/models.ts';

const VALID_TASKS: TaskType[] = ['chat', 'classification', 'summarisation', 'code_generation', 'rag_qa', 'agentic'];

const VALID_QUALITIES: QualityRequirement[] = ['must_stay_frontier', 'good_enough', 'cheapest_that_works'];

export interface ParsedIntakeResult {
  valid: boolean;
  lines: WorkloadLine[];
  inferredFields: string[];
  /** True when a billable LLM completion call was actually made. */
  llmCalled?: boolean;
  error?: string;
}

function isCount(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function isShare(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 1;
}

function toSafeNumber(val: unknown, fallback: number): number {
  return isCount(val) ? val : fallback;
}

function toSafeShare(val: unknown, fallback = 0): number {
  return isShare(val) ? val : fallback;
}

export function validateAndNormalizeIntake(raw: unknown): ParsedIntakeResult {
  if (!raw || typeof raw !== 'object') {
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: 'Invalid payload: expected an object.',
    };
  }

  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.lines) || record.lines.length === 0) {
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: "Invalid payload: 'lines' must be a non-empty array.",
    };
  }

  const inferredFields: string[] = [];
  const normalizedLines: WorkloadLine[] = [];

  record.lines.forEach((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    // Fields estimated for THIS line only — never accumulated across lines.
    const lineInferred: string[] = [];

    const matchedModel = LLM_MODELS.find((m) => m.id === obj.modelId) ?? LLM_MODELS[0];
    if (obj.modelId !== matchedModel.id) {
      lineInferred.push('modelId');
    }

    const taskType: TaskType = VALID_TASKS.includes(obj.taskType as TaskType) ? (obj.taskType as TaskType) : 'chat';
    if (!VALID_TASKS.includes(obj.taskType as TaskType)) {
      lineInferred.push('taskType');
    }

    const qualityRequirement: QualityRequirement = VALID_QUALITIES.includes(
      obj.qualityRequirement as QualityRequirement
    )
      ? (obj.qualityRequirement as QualityRequirement)
      : 'good_enough';
    if (!VALID_QUALITIES.includes(obj.qualityRequirement as QualityRequirement)) {
      lineInferred.push('qualityRequirement');
    }

    const monthlyRequests = toSafeNumber(obj.monthlyRequests, 10_000);
    if (!isCount(obj.monthlyRequests)) {
      lineInferred.push('monthlyRequests');
    }

    const avgInputTokens = toSafeNumber(obj.avgInputTokens, 800);
    if (!isCount(obj.avgInputTokens)) {
      lineInferred.push('avgInputTokens');
    }

    const avgOutputTokens = toSafeNumber(obj.avgOutputTokens, 300);
    if (!isCount(obj.avgOutputTokens)) {
      lineInferred.push('avgOutputTokens');
    }

    const repeatedPrefixShare = toSafeShare(obj.repeatedPrefixShare, 0);
    if (!isShare(obj.repeatedPrefixShare)) {
      lineInferred.push('repeatedPrefixShare');
    }

    const batchableShare = toSafeShare(obj.batchableShare, 0);
    if (!isShare(obj.batchableShare)) {
      lineInferred.push('batchableShare');
    }

    for (const field of lineInferred) {
      inferredFields.push(`lines[${idx}].${field}`);
    }

    normalizedLines.push({
      id: typeof obj.id === 'string' && obj.id ? obj.id : `line-${idx + 1}`,
      label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : `${matchedModel.name} Workload`,
      provider: matchedModel.provider,
      modelId: matchedModel.id,
      monthlyRequests,
      avgInputTokens,
      avgOutputTokens,
      taskType,
      qualityRequirement,
      repeatedPrefixShare,
      batchableShare,
      inferredFields: lineInferred,
    });
  });

  return {
    valid: true,
    lines: normalizedLines,
    inferredFields,
  };
}

/** Stable, supported Gemini model used only for intake parsing (never for cost math). */
const INTAKE_MODEL = 'gemini-3.5-flash-lite';

/** Gemini REST endpoint used for structured workload parsing. */
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${INTAKE_MODEL}:generateContent`;

/** Server-only key lookup. Do not import/call this from a Client Component. */
export function getGeminiApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || undefined;
}

/** Field order shared by the response schema's `required` and `propertyOrdering`. */
const LINE_FIELDS = [
  'label',
  'modelId',
  'monthlyRequests',
  'avgInputTokens',
  'avgOutputTokens',
  'taskType',
  'qualityRequirement',
  'repeatedPrefixShare',
  'batchableShare',
] as const;

/**
 * Structured-output schema (OpenAPI-style subset) sent as `generationConfig.responseSchema`
 * so Gemini is constrained to the workload-lines extraction format.
 * Enum/numeric bounds are re-validated in code by `validateAndNormalizeIntake`.
 */
const INTAKE_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    lines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          modelId: { type: 'string', enum: LLM_MODELS.map((m) => m.id) },
          monthlyRequests: { type: 'number' },
          avgInputTokens: { type: 'number' },
          avgOutputTokens: { type: 'number' },
          taskType: { type: 'string', enum: [...VALID_TASKS] },
          qualityRequirement: { type: 'string', enum: [...VALID_QUALITIES] },
          repeatedPrefixShare: { type: 'number' },
          batchableShare: { type: 'number' },
        },
        required: [...LINE_FIELDS],
        propertyOrdering: [...LINE_FIELDS],
      },
    },
  },
  required: ['lines'],
  propertyOrdering: ['lines'],
};

export const INTAKE_SYSTEM_PROMPT = `You are a workload parser for an LLM Cost Optimizer.
Convert the user's plain-English workload description into a JSON object matching:
{
  "lines": [
    {
      "label": string,
      "modelId": string (one of: "${LLM_MODELS.map((m) => m.id).join('", "')}"),
      "monthlyRequests": number,
      "avgInputTokens": number,
      "avgOutputTokens": number,
      "taskType": "chat" | "classification" | "summarisation" | "code_generation" | "rag_qa" | "agentic",
      "qualityRequirement": "must_stay_frontier" | "good_enough" | "cheapest_that_works",
      "repeatedPrefixShare": number (0 to 1),
      "batchableShare": number (0 to 1)
    }
  ]
}
If a number or share is not stated, provide a reasonable estimate and only return valid JSON.`;

interface GeminiCandidatesResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: unknown; thought?: boolean }> };
    finishReason?: string;
    finishMessage?: string;
  }>;
  promptFeedback?: { blockReason?: string };
}

function describeGeminiFailure(status: number, statusText: string, body: unknown): string {
  let reason = '';
  if (typeof body === 'string') {
    reason = body.trim();
  } else if (body && typeof body === 'object') {
    const error = (body as { error?: { message?: unknown; status?: unknown } }).error;
    if (error && typeof error === 'object') {
      const message = typeof error.message === 'string' ? error.message.trim() : '';
      const apiStatus = typeof error.status === 'string' ? error.status.trim() : '';
      reason = [apiStatus, message].filter(Boolean).join(': ');
    }
  }
  reason = reason.replace(/\s+/g, ' ').slice(0, 300);

  const hint =
    status === 401 || status === 403
      ? 'Check that GEMINI_API_KEY (or GOOGLE_API_KEY) is valid and enabled for the Generative Language API.'
      : status === 404
        ? `Check that model "${INTAKE_MODEL}" and the REST endpoint are available to this key.`
        : status === 429
          ? 'Gemini quota or rate limit reached; retry later.'
          : status >= 500
            ? 'Gemini service error; retry later.'
            : status === 400
              ? 'Check the key, model name, and request schema.'
              : 'Check the Gemini API configuration.';

  const http = `HTTP ${status}${statusText ? ` ${statusText}` : ''}${reason ? `: ${reason}` : ''}`;
  return `Gemini request failed (${http}). ${hint} Falling back to the manual workload form.`;
}

async function readErrorBody(response: Response): Promise<unknown> {
  const text = await response.text().catch(() => '');
  if (!text) return '';
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function parseWorkloadJson(text: string): unknown {
  const json = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(json);
}

export async function parsePlainEnglishWithLlm(description: string): Promise<ParsedIntakeResult> {
  if (process.env.AI_INTAKE_ENABLED === 'false') {
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: 'AI intake is currently unavailable or disabled. Please fill out the manual workload form below.',
    };
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error:
        'AI intake is not configured: set GEMINI_API_KEY (or GOOGLE_API_KEY) in the server environment. Please fill out the manual workload form below.',
    };
  }

  try {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: INTAKE_SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: description }] }],
        generationConfig: {
          // Newer Gemini models deprecate sampling controls such as temperature.
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
          responseSchema: INTAKE_RESPONSE_SCHEMA,
        },
      }),
    });

    if (!response.ok) {
      const errorBody = await readErrorBody(response);
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        error: describeGeminiFailure(response.status, response.statusText, errorBody),
      };
    }

    let data: GeminiCandidatesResponse;
    try {
      data = (await response.json()) as GeminiCandidatesResponse;
    } catch {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: `Gemini returned an unreadable response (HTTP ${response.status}). Please use the manual form.`,
      };
    }

    const blockReason = data?.promptFeedback?.blockReason;
    if (blockReason) {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: `Gemini blocked the request (${blockReason}). Rephrase your description or use the manual form.`,
      };
    }

    const candidate = data?.candidates?.[0];
    const content = (candidate?.content?.parts ?? [])
      .filter((part) => part.thought !== true)
      .map((part) => (typeof part.text === 'string' ? part.text : ''))
      .join('');
    if (!content.trim()) {
      const detail = [candidate?.finishReason, candidate?.finishMessage].filter(Boolean).join(': ');
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: `Gemini returned empty content${detail ? ` (${detail})` : ''}. Please use the manual form.`,
      };
    }

    try {
      // Validate/sanitize enums, model ids and numeric bounds before trusting the result.
      return { ...validateAndNormalizeIntake(parseWorkloadJson(content)), llmCalled: true };
    } catch {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: 'Could not parse Gemini output into a valid workload schema. Please use the manual form.',
      };
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: `Could not reach the Gemini API (network error${detail ? `: ${detail}` : ''}). Please use the manual form.`,
    };
  }
}
