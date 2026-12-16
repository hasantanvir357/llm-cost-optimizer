'use client';

import React, { useEffect, useRef, useState } from 'react';
import { encodeWorkloadParam } from '../lib/share-link';
import type { CostReportSummary, WorkloadLine } from '../types/workload';

interface ResultsViewProps {
  report: CostReportSummary;
  lines: WorkloadLine[];
}

type CopyState = 'idle' | 'copied' | 'failed';

export default function ResultsView({ report, lines }: ResultsViewProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const copyResetTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimer.current !== null) window.clearTimeout(copyResetTimer.current);
    };
  }, []);

  async function handleCopyShareLink() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      // encodeURIComponent keeps base64 `+`/`/`/`=` intact in the query string.
      const encoded = encodeURIComponent(encodeWorkloadParam(lines));
      const url = `${window.location.origin}${window.location.pathname}?w=${encoded}`;
      await navigator.clipboard.writeText(url);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    if (copyResetTimer.current !== null) window.clearTimeout(copyResetTimer.current);
    copyResetTimer.current = window.setTimeout(() => setCopyState('idle'), 2500);
  }

  if (report.lines.length === 0) {
    return (
      <section
        aria-label="Cost optimization results"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
      >
        <div className="space-y-1.5 py-8 text-center">
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">No workload lines yet</h2>
          <p className="text-[13px] text-slate-500">Add a workload line above to see your cost &amp; savings analysis.</p>
        </div>
      </section>
    );
  }

  const savingsRatePct =
    report.currentMonthlySpend > 0 ? (report.monthlySavings / report.currentMonthlySpend) * 100 : 0;

  const leverItems = [
    { label: '1. Model Downgrade', amount: report.levers.downgradeSavingsMonthly, color: 'bg-sky-500' },
    { label: '2. Prompt Caching', amount: report.levers.cachingSavingsMonthly, color: 'bg-indigo-500' },
    { label: '3. Batch Pricing', amount: report.levers.batchSavingsMonthly, color: 'bg-violet-500' },
    { label: '4. Smart Routing (35% eligible share)', amount: report.levers.routingSavingsMonthly, color: 'bg-amber-500' },
    { label: '5. Committed Capacity (20% off remaining)', amount: report.levers.committedSavingsMonthly, color: 'bg-emerald-500' },
  ];

  const maxLever = Math.max(1, ...leverItems.map((item) => item.amount));

  const copyButtonClass =
    copyState === 'copied'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : copyState === 'failed'
        ? 'border-rose-200 bg-rose-50 text-rose-700'
        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900';

  return (
    <section
      aria-label="Cost optimization results"
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Step 3 · Analysis</p>
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">Cost &amp; savings analysis</h2>
          <p className="text-[13px] leading-relaxed text-slate-500">{report.summaryMessage}</p>
        </div>

        <button
          type="button"
          onClick={handleCopyShareLink}
          className={`rounded-md border px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 ${copyButtonClass}`}
        >
          {copyState === 'copied'
            ? '✓ Report link copied'
            : copyState === 'failed'
              ? 'Copy failed — copy the URL manually'
              : 'Copy shareable report link'}
        </button>
      </div>

      {/* Top KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Current monthly spend</div>
          <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
            ${report.currentMonthlySpend.toFixed(2)}
          </div>
          <div className="mt-1 text-[13px] text-slate-500">
            Baseline across {report.lines.length} workload line{report.lines.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/60 p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-emerald-700">
            Estimated monthly savings
          </div>
          <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-emerald-700">
            ${report.monthlySavings.toFixed(2)}
          </div>
          <div className="mt-1 text-[13px] tabular-nums text-emerald-700/90">
            Optimized ${report.optimizedMonthlySpend.toFixed(2)}/mo · −{savingsRatePct.toFixed(1)}%
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Estimated annual savings
          </div>
          <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
            ${report.annualSavings.toFixed(2)}
          </div>
          <div className="mt-1 text-[13px] text-slate-500">12-month run-rate</div>
        </div>
      </div>

      {/* Status guidance banner */}
      {report.statusNote === 'high_savings' && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] leading-relaxed text-emerald-950">
          <strong>High-savings opportunity (&gt;$1,000/month):</strong> Significant spend can be reduced without
          sacrificing required quality. Consider booking a short walkthrough to review implementation steps and
          committed capacity tiers.
        </div>
      )}

      {report.statusNote === 'already_efficient' && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-[13px] leading-relaxed text-slate-600">
          <strong>Already lean / low headroom (&lt;$50/month):</strong> Your current configuration is already
          cost-efficient. We do not manufacture fake savings—join price-drop alerts to get notified when provider rates
          change.
        </div>
      )}

      {/* Lever contribution breakdown */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-slate-900">Sequential savings by lever</h3>
          <span className="text-[11px] text-slate-400">Applied in order so savings never double-count</span>
        </div>

        <div className="space-y-3">
          {leverItems.map((item) => {
            const widthPct = Math.min(100, Math.round((item.amount / maxLever) * 100));
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="font-medium text-slate-600">{item.label}</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    ${item.amount.toFixed(2)}
                    <span className="font-normal text-slate-400">/mo</span>
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${item.color} transition-[width] duration-500`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Line-by-line breakdown & top 3 options */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold tracking-tight text-slate-900">
          Workload line recommendations &amp; top 3 model options
        </h3>

        {report.lines.map((lineRes, idx) => (
          <div key={lineRes.lineId} className="space-y-3 rounded-lg border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-slate-500"
                    aria-hidden="true"
                  >
                    #{idx + 1}
                  </span>
                  <h4 className="text-sm font-semibold text-slate-900">{lineRes.label}</h4>
                </div>
                <p className="max-w-xl text-[13px] leading-relaxed text-slate-500">{lineRes.reason}</p>
              </div>
              <div className="text-right">
                <div className="text-[13px] text-slate-500">
                  {lineRes.currentModelName} <span className="text-slate-400">→</span>{' '}
                  <strong className="font-medium text-slate-900">{lineRes.recommendedModelName}</strong>
                </div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-700">
                  Save ${lineRes.monthlySavings.toFixed(2)}
                  <span className="text-[13px] font-normal text-slate-400">/mo</span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-2 pr-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Model option
                    </th>
                    <th className="py-2 pr-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Est. monthly cost
                    </th>
                    <th className="py-2 pr-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Quality fit
                    </th>
                    <th className="py-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">Trade-off</th>
                  </tr>
                </thead>
                <tbody>
                  {lineRes.topThreeOptions.map((opt) => {
                    const isRecommended = opt.modelId === lineRes.recommendedModelId;
                    return (
                      <tr
                        key={opt.modelId}
                        className={`border-b border-slate-100 last:border-none ${isRecommended ? 'bg-slate-50' : ''}`}
                      >
                        <td className="py-2.5 pr-3">
                          <span className="flex flex-wrap items-center gap-1.5 font-medium text-slate-800">
                            {opt.modelName}
                            <span className="font-normal text-slate-400">({opt.providerName})</span>
                            {isRecommended && (
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-px text-[10px] font-medium text-emerald-700">
                                Recommended
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums text-slate-800">${opt.estimatedMonthlyCost.toFixed(2)}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{opt.qualityFit}</td>
                        <td className="py-2.5 text-slate-600">{opt.tradeOff}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
