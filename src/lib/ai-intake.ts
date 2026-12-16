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

export const INTAKE_SYSTEM_PROMPT = `You are a workload parser for an LLM Cost Optimizer.
Convert the user's plain-English workload description into a JSON object matching:
{
  "lines": [
    {
      "label": string,
      "modelId": string (one of: "gpt-4o", "gpt-4o-mini", "o3-mini", "claude-sonnet-4", "claude-haiku-3-5", "claude-mid-tier", "gemini-2-5-pro", "gemini-2-5-flash", "gemini-2-5-flash-lite", "mistral-large", "mistral-medium", "ministral-8b", "deepseek-reasoner", "deepseek-chat", "deepseek-lite", "llama-3-3-70b-groq", "llama-3-2-11b-groq", "llama-3-1-8b-groq"),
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

export async function parsePlainEnglishWithLlm(description: string): Promise<ParsedIntakeResult> {
  const aiDisabled = process.env.AI_INTAKE_ENABLED === 'false';
  const apiKey = process.env.OPENAI_API_KEY;

  if (aiDisabled || !apiKey) {
    return {
      valid: false,
      lines: [],
      inferredFields: [],
      error: 'AI intake is currently unavailable or disabled. Please fill out the manual workload form below.',
    };
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.1,
        max_tokens: 700,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: INTAKE_SYSTEM_PROMPT },
          { role: 'user', content: description },
        ],
      }),
    });

    if (!response.ok) {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        error: `LLM intake request failed (${response.status}). Falling back to manual form.`,
      };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      return {
        valid: false,
        lines: [],
        inferredFields: [],
        llmCalled: true,
        error: 'LLM returned empty content. Please use the manual form.',
      };
    }

    try {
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
