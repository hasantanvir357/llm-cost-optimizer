'use client';

import React from 'react';
import { LLM_MODELS, PROVIDERS, TASK_LABELS } from '../data/models';
import type { ProviderId, QualityRequirement, TaskType, WorkloadLine } from '../types/workload';

interface WorkloadFormProps {
  lines: WorkloadLine[];
  inferredFields: string[];
  onChangeLines: (nextLines: WorkloadLine[]) => void;
  onCalculate: () => void;
}

const QUALITY_OPTIONS: { value: QualityRequirement; label: string }[] = [
  { value: 'must_stay_frontier', label: 'Must stay frontier' },
  { value: 'good_enough', label: 'Good enough is fine' },
  { value: 'cheapest_that_works', label: 'Cheapest that works' },
];

export function createDefaultLine(index = 1): WorkloadLine {
  return {
    id: `line-${Date.now()}-${index}`,
    label: `Workload #${index}`,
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

export default function WorkloadForm({ lines, inferredFields, onChangeLines, onCalculate }: WorkloadFormProps) {
  function updateLine(id: string, patch: Partial<WorkloadLine>) {
    onChangeLines(
      lines.map((line) => {
        if (line.id !== id) return line;
        const updated = { ...line, ...patch };
        if (patch.provider && patch.provider !== line.provider) {
          const firstModel = LLM_MODELS.find((m) => m.provider === patch.provider);
          if (firstModel) {
            updated.modelId = firstModel.id;
          }
        }
        return updated;
      })
    );
  }

  function addLine() {
    onChangeLines([...lines, createDefaultLine(lines.length + 1)]);
  }

  function removeLine(id: string) {
    if (lines.length <= 1) return;
    onChangeLines(lines.filter((line) => line.id !== id));
  }

  return (
    <section
      aria-label="Workload configuration form"
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Workload Lines ({lines.length})</h2>
          <p className="text-xs text-slate-500">
            Add one or more LLM workloads. Changes persist automatically across reloads.
          </p>
        </div>
        <button
          type="button"
          onClick={addLine}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          + Add workload line
        </button>
      </div>

      {inferredFields.length > 0 && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
          <strong>Review note:</strong> Some values were estimated from text ({inferredFields.join(', ')}). Adjust any
          number before calculating.
        </div>
      )}

      <div className="space-y-4">
        {lines.map((line, index) => {
          const providerModels = LLM_MODELS.filter((m) => m.provider === (line.provider as ProviderId));

          return (
            <div key={line.id} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={line.label}
                  onChange={(e) => updateLine(line.id, { label: e.target.value })}
                  aria-label={`Workload ${index + 1} label`}
                  className="w-full max-w-xs rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm font-medium text-slate-800 focus:border-slate-600 focus:outline-none"
                />
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(line.id)}
                    className="text-xs font-medium text-rose-600 hover:text-rose-700"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Provider</label>
                  <select
                    value={line.provider}
                    onChange={(e) => updateLine(line.id, { provider: e.target.value as ProviderId })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800"
                  >
                    {PROVIDERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Current Model</label>
                  <select
                    value={line.modelId}
                    onChange={(e) => updateLine(line.id, { modelId: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800"
                  >
                    {providerModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (${m.inputPer1M}/1M in · ${m.outputPer1M}/1M out)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Task Type</label>
                  <select
                    value={line.taskType}
                    onChange={(e) => updateLine(line.id, { taskType: e.target.value as TaskType })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800"
                  >
                    {(Object.keys(TASK_LABELS) as TaskType[]).map((task) => (
                      <option key={task} value={task}>
                        {TASK_LABELS[task]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Requests / Month</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={line.monthlyRequests}
                    onChange={(e) =>
                      updateLine(line.id, {
                        monthlyRequests: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Avg Input Tokens / Req</label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={line.avgInputTokens}
                    onChange={(e) =>
                      updateLine(line.id, {
                        avgInputTokens: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Avg Output Tokens / Req</label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={line.avgOutputTokens}
                    onChange={(e) =>
                      updateLine(line.id, {
                        avgOutputTokens: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Quality Requirement</label>
                  <select
                    value={line.qualityRequirement}
                    onChange={(e) =>
                      updateLine(line.id, {
                        qualityRequirement: e.target.value as QualityRequirement,
                      })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800"
                  >
                    {QUALITY_OPTIONS.map((q) => (
                      <option key={q.value} value={q.value}>
                        {q.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Repeated Prefix Share ({Math.round(line.repeatedPrefixShare * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(line.repeatedPrefixShare * 100)}
                    onChange={(e) =>
                      updateLine(line.id, {
                        repeatedPrefixShare: (Number(e.target.value) || 0) / 100,
                      })
                    }
                    className="w-full accent-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Can Wait ≤ 24h Batch Share ({Math.round(line.batchableShare * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(line.batchableShare * 100)}
                    onChange={(e) =>
                      updateLine(line.id, {
                        batchableShare: (Number(e.target.value) || 0) / 100,
                      })
                    }
                    className="w-full accent-slate-900"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onCalculate}
          className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
        >
          Calculate Cost & Savings
        </button>
      </div>
    </section>
  );
}
