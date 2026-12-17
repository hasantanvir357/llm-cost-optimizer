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

/** Official Groq OpenAI-compatible base URL, overridable via GROQ_BASE_URL. */
const DEFAULT_GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const CHAT_COMPLETIONS_PATH = '/chat/completions';
const REQUEST_TIMEOUT_MS = 20_000;

/** Server-only key lookup. Do not import/call this from a Client Component. */
export function getGroqApiKey(): string | undefined {
  return process.env.GROQ_API_KEY?.trim() || undefined;
}

function getGroqModel(): string | undefined {
  return process.env.GROQ_MODEL?.trim() || undefined;
}

function getGroqBaseUrl(): string {
  return (process.env.GROQ_BASE_URL?.trim() || DEFAULT_GROQ_BASE_URL).replace(/\/+$/, '');
}

export const INTAKE_SYSTEM_PROMPT = `You are a workload parser for an LLM Cost Optimizer.
Return JSON only. Do not include markdown, code fences, commentary, or any text before or after the JSON.
Return one JSON object with this exact shape:
{
  "lines": [
    {
      "label": string,
      "modelId": string,
      "monthlyRequests": number,
      "avgInputTokens": number,
      "avgOutputTokens": number,
      "taskType": string,
      "qualityRequirement": string,
      "repeatedPrefixShare": number,
      "batchableShare": number
    }
  ]
}
Rules:
- "lines" must be a non-empty array with one object per distinct workload in the description.
- "modelId" must exactly match one of: "${LLM_MODELS.map((m) => m.id).join('", "')}".
- "taskType" must be one of: "${VALID_TASKS.join('", "')}".
- "qualityRequirement" must be one of: "${VALID_QUALITIES.join('", "')}".
- "repeatedPrefixShare" and "batchableShare" are numbers from 0 to 1.
- Use only information explicitly stated in the description. Omit any field you cannot determine from the text.
- Never invent, guess, or estimate numbers, model names, task types, or quality requirements.
- Omit "label" unless the description gives a clear name for that workload.
- Convert shorthand such as "40k" to 40000 only when the unit is unambiguous.`;

interface GroqChatCompletionResponse {
  choices?: Array<{
    message?: { content?: unknown; refusal?: unknown };
    finish_reason?: string;
  }>;
}

function cleanDetail(value: string): string {
  return value.replace(/\s+/g, ' ').slice(0, 300);
}

function extractGroqError(body: unknown): { message: string; code: string } {
  if (body && typeof body === 'object') {
    const error = (body as { error?: { message?: unknown; code?: unknown; type?: unknown } }).error;
    if (error && typeof error === 'object') {
      const message = typeof error.message === 'string' ? cleanDetail(error.message.trim()) : '';
      const rawCode = typeof error.code === 'string' ? error.code : typeof error.type === 'string' ? error.type : '';
      return { message, code: rawCode ? cleanDetail(rawCode.trim()) : '' };
    }
  }
  return { message: '', code: '' };
}

function describeGroqFailure(
  status: number,
  statusText: string,
  body: unknown,
  model: string,
  retryAfter?: string | null
): string {
  const { message, code } = extractGroqError(body);
  const detail = [code, message].filter(Boolean).join(': ');
  const reason = `${code} ${message}`.toLowerCase();
  const safeModel = cleanDetail(model);
  const retryHint = status === 429 && retryAfter ? ` Retry after ${cleanDetail(retryAfter)}.` : '';

  let hint: string;
  if (status === 401 || status === 403) {
    hint = 'Check that GROQ_API_KEY is valid and has access to the Groq API.';
  } else if (status === 429) {
    hint = `Groq rate limit reached; retry later.${retryHint}`;
  } else if (status === 402 || (status === 400 && /(insufficient|quota|credit|billing|balance)/.test(reason))) {
    hint = 'Groq account has insufficient credits or quota; check billing or spend limits.';
  } else if (status === 400 && /(response_format|json_object|json mode|structured output)/.test(reason)) {
    hint = `GROQ_MODEL ("${safeModel}") does not support JSON Mode; set a model that supports response_format: json_object.`;
  } else if (
    status === 400 &&
    /(model_not_found|unsupported model|invalid model|model .*not found|model .*does not exist)/.test(reason)
  ) {
    hint = `Check that GROQ_MODEL ("${safeModel}") is a valid model available to this key.`;
  } else if (status === 404) {
    hint = 'Check GROQ_BASE_URL and that the chat/completions endpoint is available.';
  } else if (status >= 500) {
    hint = 'Groq service error; retry later.';
  } else if (status === 400) {
    hint = 'Groq rejected the request; check the model, JSON Mode support, and request shape.';
  } else {
    hint = 'Check the Groq API configuration.';
  }

  const http = `HTTP ${status}${statusText ? ` ${statusText}` : ''}${detail ? `: ${detail}` : ''}`;
  return `Groq request failed (${http}). ${hint} Falling back to the manual workload form.`;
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
  if (process.env.AI_INTAKE_ENABLED?.trim().toLowerCase() !== 'true') {
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: 'AI intake is currently unavailable or disabled. Please fill out the manual workload form below.',
    };
  }

  const apiKey = getGroqApiKey();
  const model = getGroqModel();
  if (!apiKey || !model) {
    const missing = [!apiKey ? 'GROQ_API_KEY' : null, !model ? 'GROQ_MODEL' : null]
      .filter((name): name is string => Boolean(name))
      .join(' and ');
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: `AI intake is not configured: set ${missing} in the server environment. Please fill out the manual workload form below.`,
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${getGroqBaseUrl()}${CHAT_COMPLETIONS_PATH}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: INTAKE_SYSTEM_PROMPT },
          { role: 'user', content: description },
        ],
        response_format: { type: 'json_object' },
        max_completion_tokens: 2048,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await readErrorBody(response);
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        error: describeGroqFailure(
          response.status,
          response.statusText,
          errorBody,
          model,
          response.headers.get('retry-after')
        ),
      };
    }

    let data: GroqChatCompletionResponse;
    try {
      data = (await response.json()) as GroqChatCompletionResponse;
    } catch {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: `Groq returned an unreadable response (HTTP ${response.status}). Please use the manual form.`,
      };
    }

    const choice = data?.choices?.[0];
    const message = choice?.message;
    const refusalValue = message?.refusal;
    const refusal = typeof refusalValue === 'string' ? cleanDetail(refusalValue.trim()) : '';
    if (refusal) {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: `Groq refused the request (${refusal}). Rephrase your description or use the manual form.`,
      };
    }

    const contentValue = message?.content;
    const content = typeof contentValue === 'string' ? contentValue.trim() : '';
    if (!content) {
      const finishReason = choice?.finish_reason ? ` (${cleanDetail(choice.finish_reason)})` : '';
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: `Groq returned empty content${finishReason}. Please use the manual form.`,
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
        error: 'Could not parse Groq JSON output into a valid workload schema. Please use the manual form.',
      };
    }
  } catch (error) {
    if (controller.signal.aborted) {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        error: `Groq request timed out after ${REQUEST_TIMEOUT_MS / 1000} seconds. Please retry or use the manual form.`,
      };
    }
    const detail = error instanceof Error ? error.message : String(error);
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: `Could not reach the Groq API (network error${detail ? `: ${cleanDetail(detail)}` : ''}). Please use the manual form.`,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
