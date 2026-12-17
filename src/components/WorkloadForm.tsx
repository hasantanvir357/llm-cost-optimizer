'use client';

import React from 'react';
import { LLM_MODELS, PROVIDERS, TASK_LABELS } from '../data/models';
import type { ProviderId, QualityRequirement, TaskType, WorkloadLine } from '../types/workload';

interface WorkloadFormProps {
  lines: WorkloadLine[];
  onChangeLines: (nextLines: WorkloadLine[]) => void;
  onCalculate: () => void;
}

const INFERRED_LABELS: Record<string, string> = {
  modelId: 'model',
  taskType: 'task type',
  qualityRequirement: 'quality requirement',
  monthlyRequests: 'requests/month',
  avgInputTokens: 'input tokens',
  avgOutputTokens: 'output tokens',
  repeatedPrefixShare: 'repeated prefix share',
  batchableShare: 'batch share',
};

const QUALITY_OPTIONS: { value: QualityRequirement; label: string }[] = [
  { value: 'must_stay_frontier', label: 'Must stay frontier' },
  { value: 'good_enough', label: 'Good enough is fine' },
  { value: 'cheapest_that_works', label: 'Cheapest that works' },
];

const labelClass = 'mb-1.5 block text-[13px] font-medium text-slate-700';
const controlClass =
  'w-full rounded-md border border-stone-300/70 bg-white px-2.5 py-2 text-[13px] text-slate-900 transition focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20';
const secondaryButtonClass =
  'rounded-md border border-stone-300/70 bg-white px-3 py-2 text-[13px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';

/** Deterministic default line whose id/label never collide with existing lines. */
export function createDefaultLine(lines: WorkloadLine[] = []): WorkloadLine {
  const used = new Set(lines.map((line) => line.id));
  let n = lines.length + 1;
  while (used.has(`line-${n}`)) n += 1;
  return {
    id: `line-${n}`,
    label: `Workload #${n}`,
    provider: 'openai',
    modelId: 'gpt-4o',
    monthlyRequests: 100_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 300,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixShare: 0.3,
    batchableShare: 0.1,
  };
}

export default function WorkloadForm({ lines, onChangeLines, onCalculate }: WorkloadFormProps) {
  function updateLine(id: string, patch: Partial<WorkloadLine>) {
    onChangeLines(
      lines.map((line) => {
        if (line.id !== id) return line;
        const updated: WorkloadLine = { ...line, ...patch };
        if (patch.provider && patch.provider !== line.provider) {
          const firstModel = LLM_MODELS.find((m) => m.provider === patch.provider);
          if (firstModel) {
            updated.modelId = firstModel.id;
          }
        }
        // Drop inferred notes for fields the user has now edited directly.
        if (line.inferredFields?.length) {
          const remaining = line.inferredFields.filter((field) => !Object.hasOwn(patch, field));
          updated.inferredFields = remaining.length > 0 ? remaining : undefined;
        }
        return updated;
      })
    );
  }

  function addLine() {
    onChangeLines([...lines, createDefaultLine(lines)]);
  }

  function removeLine(id: string) {
    if (lines.length <= 1) return;
    onChangeLines(lines.filter((line) => line.id !== id));
  }

  return (
    <section
      aria-label="Workload configuration form"
      className="lift space-y-5 rounded-xl border border-stone-300/80 bg-white/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Step 2 · Configuration</p>
          <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900">
            Workload lines
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600">
              {lines.length}
            </span>
          </h2>
          <p className="text-[13px] leading-relaxed text-slate-500">
            Add one or more LLM workloads. Changes persist automatically across reloads.
          </p>
        </div>
        <button type="button" onClick={addLine} className={secondaryButtonClass}>
          + Add workload line
        </button>
      </div>

      <div className="space-y-4">
        {lines.map((line, index) => {
          const providerModels = LLM_MODELS.filter((m) => m.provider === (line.provider as ProviderId));

          return (
            <div key={line.id} className="lift space-y-3 rounded-lg border border-stone-300/70 bg-stone-100/60 p-4">
              <div className="flex items-center gap-2">
                <span
                  className="shrink-0 rounded-md border border-stone-300/70 bg-white px-2 py-1 text-[11px] font-medium tabular-nums text-slate-500"
                  aria-hidden="true"
                >
                  #{index + 1}
                </span>
                <input
                  type="text"
                  value={line.label}
                  onChange={(e) => updateLine(line.id, { label: e.target.value })}
                  aria-label={`Workload ${index + 1} label`}
                  className="w-full max-w-xs rounded-md border border-stone-300/70 bg-white px-2.5 py-2 text-[13px] font-medium text-slate-900 transition focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(line.id)}
                    className="ml-auto shrink-0 rounded-md px-2 py-1 text-[13px] font-medium text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
                  >
                    Remove
                  </button>
                )}
              </div>

              {line.inferredFields && line.inferredFields.length > 0 && (
                <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-1.5 text-[13px] leading-relaxed text-sky-900">
                  <strong>Estimated from your description:</strong>{' '}
                  {line.inferredFields.map((field) => INFERRED_LABELS[field] ?? field).join(', ')}. Review these values
                  before calculating.
                </div>
              )}

              <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label htmlFor={`${line.id}-provider`} className={labelClass}>
                    Provider
                  </label>
                  <select
                    id={`${line.id}-provider`}
                    value={line.provider}
                    onChange={(e) => updateLine(line.id, { provider: e.target.value as ProviderId })}
                    className={controlClass}
                  >
                    {PROVIDERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`${line.id}-model`} className={labelClass}>
                    Current Model
                  </label>
                  <select
                    id={`${line.id}-model`}
                    value={line.modelId}
                    onChange={(e) => updateLine(line.id, { modelId: e.target.value })}
                    className={controlClass}
                  >
                    {providerModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (${m.inputPer1M}/1M in · ${m.outputPer1M}/1M out)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`${line.id}-task`} className={labelClass}>
                    Task Type
                  </label>
                  <select
                    id={`${line.id}-task`}
                    value={line.taskType}
                    onChange={(e) => updateLine(line.id, { taskType: e.target.value as TaskType })}
                    className={controlClass}
                  >
                    {(Object.keys(TASK_LABELS) as TaskType[]).map((task) => (
                      <option key={task} value={task}>
                        {TASK_LABELS[task]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`${line.id}-requests`} className={labelClass}>
                    Requests / Month
                  </label>
                  <input
                    id={`${line.id}-requests`}
                    type="number"
                    min={0}
                    step={1000}
                    value={line.monthlyRequests}
                    onChange={(e) =>
                      updateLine(line.id, {
                        monthlyRequests: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={`${controlClass} tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor={`${line.id}-input-tokens`} className={labelClass}>
                    Avg Input Tokens / Req
                  </label>
                  <input
                    id={`${line.id}-input-tokens`}
                    type="number"
                    min={0}
                    step={50}
                    value={line.avgInputTokens}
                    onChange={(e) =>
                      updateLine(line.id, {
                        avgInputTokens: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={`${controlClass} tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor={`${line.id}-output-tokens`} className={labelClass}>
                    Avg Output Tokens / Req
                  </label>
                  <input
                    id={`${line.id}-output-tokens`}
                    type="number"
                    min={0}
                    step={50}
                    value={line.avgOutputTokens}
                    onChange={(e) =>
                      updateLine(line.id, {
                        avgOutputTokens: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={`${controlClass} tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor={`${line.id}-quality`} className={labelClass}>
                    Quality Requirement
                  </label>
                  <select
                    id={`${line.id}-quality`}
                    value={line.qualityRequirement}
                    onChange={(e) =>
                      updateLine(line.id, {
                        qualityRequirement: e.target.value as QualityRequirement,
                      })
                    }
                    className={controlClass}
                  >
                    {QUALITY_OPTIONS.map((q) => (
                      <option key={q.value} value={q.value}>
                        {q.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <label htmlFor={`${line.id}-prefix-share`} className="text-[13px] font-medium text-slate-700">
                      Repeated Prefix Share
                    </label>
                    <span className="text-[11px] font-medium tabular-nums text-slate-500">
                      {Math.round(line.repeatedPrefixShare * 100)}%
                    </span>
                  </div>
                  <input
                    id={`${line.id}-prefix-share`}
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(line.repeatedPrefixShare * 100)}
                    onChange={(e) =>
                      updateLine(line.id, {
                        repeatedPrefixShare: (Number(e.target.value) || 0) / 100,
                      })
                    }
                    className="w-full accent-indigo-600 transition"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <label htmlFor={`${line.id}-batch-share`} className="text-[13px] font-medium text-slate-700">
                      Can Wait ≤ 24h Batch Share
                    </label>
                    <span className="text-[11px] font-medium tabular-nums text-slate-500">
                      {Math.round(line.batchableShare * 100)}%
                    </span>
                  </div>
                  <input
                    id={`${line.id}-batch-share`}
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(line.batchableShare * 100)}
                    onChange={(e) =>
                      updateLine(line.id, {
                        batchableShare: (Number(e.target.value) || 0) / 100,
                      })
                    }
                    className="w-full accent-indigo-600 transition"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-[13px] text-slate-500">Results update live as you edit.</p>
        <button
          type="button"
          onClick={onCalculate}
          className="rounded-md bg-indigo-600 px-4 py-2 text-[13px] font-medium text-white shadow-sm transition hover:-translate-y-px hover:bg-indigo-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 active:translate-y-0"
        >
          Calculate cost &amp; savings ↓
        </button>
      </div>
    </section>
  );
}
