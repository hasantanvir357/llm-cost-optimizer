import { findModelById, LLM_MODELS, TASK_LABELS } from '../data/models.ts';
import type { QualityRequirement, TaskType, WorkloadLine } from '../types/workload.ts';

const QUALITY_VALUES: QualityRequirement[] = ['must_stay_frontier', 'good_enough', 'cheapest_that_works'];

function isCount(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function isShare(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 1;
}

/**
 * Coerce untrusted workload lines (share links, localStorage) into well-formed
 * WorkloadLine objects. Returns null when the payload is not a non-empty array
 * of objects — callers should then fall back to defaults.
 */
export function sanitizeWorkloadLines(raw: unknown): WorkloadLine[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const seenIds = new Set<string>();
  const lines: WorkloadLine[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;

    const model = findModelById(typeof obj.modelId === 'string' ? obj.modelId : '') ?? LLM_MODELS[0];
    const taskType: TaskType =
      typeof obj.taskType === 'string' && typeof TASK_LABELS[obj.taskType as TaskType] === 'string'
        ? (obj.taskType as TaskType)
        : 'chat';
    const qualityRequirement: QualityRequirement = QUALITY_VALUES.includes(obj.qualityRequirement as QualityRequirement)
      ? (obj.qualityRequirement as QualityRequirement)
      : 'good_enough';

    // Guarantee unique ids so React keys and per-line updates stay correct.
    const baseId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `line-${lines.length + 1}`;
    let id = baseId;
    for (let n = 2; seenIds.has(id); n += 1) id = `${baseId}-${n}`;
    seenIds.add(id);

    lines.push({
      id,
      label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : `${model.name} Workload`,
      provider: model.provider,
      modelId: model.id,
      monthlyRequests: isCount(obj.monthlyRequests) ? obj.monthlyRequests : 10_000,
      avgInputTokens: isCount(obj.avgInputTokens) ? obj.avgInputTokens : 800,
      avgOutputTokens: isCount(obj.avgOutputTokens) ? obj.avgOutputTokens : 300,
      taskType,
      qualityRequirement,
      repeatedPrefixShare: isShare(obj.repeatedPrefixShare) ? obj.repeatedPrefixShare : 0,
      batchableShare: isShare(obj.batchableShare) ? obj.batchableShare : 0,
    });
  }

  return lines.length > 0 ? lines : null;
}

/** UTF-8 safe base64 encoding of workload lines for `?w=` share links. */
export function encodeWorkloadParam(lines: WorkloadLine[]): string {
  const bytes = new TextEncoder().encode(JSON.stringify(lines));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * Decode a `?w=` query value back into sanitized lines.
 * Handles legacy links whose base64 `+` was decoded as a space by URLSearchParams.
 */
export function decodeWorkloadParam(raw: string): WorkloadLine[] | null {
  try {
    const binary = atob(raw.replace(/ /g, '+'));
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return sanitizeWorkloadLines(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
