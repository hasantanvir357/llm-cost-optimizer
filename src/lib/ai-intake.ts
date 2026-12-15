import type { QualityRequirement, TaskType, WorkloadLine } from '../types/workload.ts';
import { LLM_MODELS } from '../data/models.ts';

const VALID_TASKS: TaskType[] = ['chat', 'classification', 'summarisation', 'code_generation', 'rag_qa', 'agentic'];

const VALID_QUALITIES: QualityRequirement[] = ['must_stay_frontier', 'good_enough', 'cheapest_that_works'];

export interface ParsedIntakeResult {
  valid: boolean;
  lines: WorkloadLine[];
  inferredFields: string[];
  error?: string;
}

function toSafeNumber(val: unknown, fallback: number, min = 0): number {
  if (typeof val === 'number' && Number.isFinite(val) && val >= min) {
    return val;
  }
  return fallback;
}

function toSafeShare(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.max(0, Math.min(1, val));
  }
  return fallback;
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

    const matchedModel = LLM_MODELS.find((m) => m.id === obj.modelId) ?? LLM_MODELS[0];
    if (obj.modelId !== matchedModel.id) {
      inferredFields.push(`lines[${idx}].modelId`);
    }

    const taskType: TaskType = VALID_TASKS.includes(obj.taskType as TaskType) ? (obj.taskType as TaskType) : 'chat';
    if (!VALID_TASKS.includes(obj.taskType as TaskType)) {
      inferredFields.push(`lines[${idx}].taskType`);
    }

    const qualityRequirement: QualityRequirement = VALID_QUALITIES.includes(
      obj.qualityRequirement as QualityRequirement
    )
      ? (obj.qualityRequirement as QualityRequirement)
      : 'good_enough';
    if (!VALID_QUALITIES.includes(obj.qualityRequirement as QualityRequirement)) {
      inferredFields.push(`lines[${idx}].qualityRequirement`);
    }

    const monthlyRequests = toSafeNumber(obj.monthlyRequests, 10000, 0);
    if (typeof obj.monthlyRequests !== 'number') {
      inferredFields.push(`lines[${idx}].monthlyRequests`);
    }

    const avgInputTokens = toSafeNumber(obj.avgInputTokens, 800, 0);
    const avgOutputTokens = toSafeNumber(obj.avgOutputTokens, 300, 0);
    const repeatedPrefixShare = toSafeShare(obj.repeatedPrefixShare, 0);
    const batchableShare = toSafeShare(obj.batchableShare, 0);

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
      inferredFields: [...inferredFields],
    });
  });

  return {
    valid: true,
    lines: normalizedLines,
    inferredFields,
  };
}
