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

/** Gemini REST endpoint used for structured workload parsing. */
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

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
    content?: { parts?: Array<{ text?: unknown }> };
  }>;
}

export async function parsePlainEnglishWithLlm(description: string): Promise<ParsedIntakeResult> {
  const aiDisabled = process.env.AI_INTAKE_ENABLED === 'false';
  const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;

  if (aiDisabled) {
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: 'AI intake is currently unavailable or disabled. Please fill out the manual workload form below.',
    };
  }

  if (!apiKey) {
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error:
        'AI intake is not configured: set GEMINI_API_KEY (or GOOGLE_API_KEY) to enable it. Please fill out the manual workload form below.',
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
          temperature: 0.1,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
          responseSchema: INTAKE_RESPONSE_SCHEMA,
        },
      }),
    });

    if (!response.ok) {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        error: `Gemini intake request failed (${response.status}). Falling back to manual form.`,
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
        error: 'Gemini returned an unreadable response. Please use the manual form.',
      };
    }

    const content = (data?.candidates?.[0]?.content?.parts ?? [])
      .map((part) => (typeof part.text === 'string' ? part.text : ''))
      .join('');
    if (!content.trim()) {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: 'LLM returned empty content. Please use the manual form.',
      };
    }

    try {
      // Validate/sanitize enums, model ids and numeric bounds before trusting the result.
      return { ...validateAndNormalizeIntake(JSON.parse(content)), llmCalled: true };
    } catch {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: 'Could not parse LLM output into a valid workload schema. Please use the manual form.',
      };
    }
  } catch {
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: 'Could not reach the AI intake service. Please use the manual form.',
    };
  }
}
