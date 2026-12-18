'use client';

import React, { useState } from 'react';
import type { CostReportSummary, WorkloadLine } from '../types/workload';
import LeadCaptureModal from './LeadCaptureModal';

interface ResultsViewProps {
  report: CostReportSummary;
  lines: WorkloadLine[];
  /** Hide the save/lead button when viewing an already-saved report page. */
  showSave?: boolean;
}

function encodeLinesForShareUrl(lines: WorkloadLine[]): string {
  const jsonStr = JSON.stringify(lines);
  const bytes = new TextEncoder().encode(jsonStr);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return encodeURIComponent(btoa(binary));
}

/** Locale-aware USD display (2 decimals, thousands separators) — display only. */
function usd(value: number): string {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function ResultsView({ report, lines, showSave = true }: ResultsViewProps) {
  const [linkStatus, setLinkStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const leverItems = [
    {
      label: '1. Model Downgrade',
      amount: report.levers.downgradeSavingsMonthly,
      color: 'bg-sky-600',
    },
    {
      label: '2. Prompt Caching',
      amount: report.levers.cachingSavingsMonthly,
      color: 'bg-indigo-600',
    },
    {
      label: '3. Batch Pricing',
      amount: report.levers.batchSavingsMonthly,
      color: 'bg-violet-600',
    },
    {
      label: '4. Smart Routing (35% eligible share)',
      amount: report.levers.routingSavingsMonthly,
      color: 'bg-amber-500',
    },
    {
      label: '5. Committed Capacity (20% off remaining)',
      amount: report.levers.committedSavingsMonthly,
      color: 'bg-emerald-600',
    },
  ];

  const maxLever = Math.max(1, ...leverItems.map((item) => item.amount));
  const savingsRate = report.currentMonthlySpend > 0 ? (report.monthlySavings / report.currentMonthlySpend) * 100 : 0;

  async function handleCopyShareLink() {
    try {
      const encoded = encodeLinesForShareUrl(lines);
      const url = `${window.location.origin}${window.location.pathname}?w=${encoded}`;
      if (!navigator.clipboard?.writeText) {
        setLinkStatus('failed');
        return;
      }
      await navigator.clipboard.writeText(url);
      setLinkStatus('copied');
      window.setTimeout(() => setLinkStatus('idle'), 2500);
    } catch {
      setLinkStatus('failed');
      window.setTimeout(() => setLinkStatus('idle'), 2500);
    }
  }

  function handlePrintReport() {
    window.print();
  }

  return (
    <section
      aria-label="Cost optimization results"
      className="lift space-y-6 rounded-xl border border-stone-300/80 bg-white/90 p-5 shadow-xs print:border-slate-300 print:shadow-none sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Step 3 · Shareable &amp; Printable Summary
          </p>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">Cost &amp; Savings Analysis</h2>
          <p className="text-[13px] leading-relaxed text-slate-600">{report.summaryMessage}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            {linkStatus === 'copied'
              ? 'Share link copied'
              : linkStatus === 'failed'
                ? 'Copy failed'
                : 'Copy shareable link'}
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Print / Save PDF
          </button>

          {showSave && <LeadCaptureModal lines={lines} />}
        </div>
      </div>

      {/* Top KPI Cards — distinct tinted metric tiles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="lift rounded-lg border border-indigo-200 bg-indigo-50/70 p-4">
          <div className="text-[11px] font-semibold tracking-wider text-indigo-700 uppercase">Current Monthly Spend</div>
          <div className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-indigo-950">
            {usd(report.currentMonthlySpend)}
          </div>
        </div>

        <div className="lift rounded-lg border border-emerald-300 bg-emerald-50/70 p-4 shadow-[0_1px_2px_rgba(5,150,105,0.10)]">
          <div className="text-[11px] font-semibold tracking-wider text-emerald-800 uppercase">
            Estimated Monthly Savings
          </div>
          <div className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-emerald-700">
            {usd(report.monthlySavings)}
          </div>
          <div className="mt-0.5 text-xs font-medium text-emerald-800 tabular-nums">
            Optimized: {usd(report.optimizedMonthlySpend)}/mo (−{savingsRate.toFixed(1)}%)
          </div>
        </div>

        <div className="lift rounded-lg border border-teal-200 bg-teal-50/70 p-4">
          <div className="text-[11px] font-semibold tracking-wider text-teal-700 uppercase">
            Estimated Annual Savings
          </div>
          <div className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-teal-800">
            {usd(report.annualSavings)}
          </div>
          <div className="mt-0.5 text-xs text-teal-700">12-month run-rate</div>
        </div>
      </div>

      {/* Status Guidance Banner */}
      {report.statusNote === 'high_savings' && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] leading-relaxed text-emerald-950">
          <strong>High-savings opportunity (&gt;$1,000/month):</strong> Significant spend can be reduced without
          sacrificing required quality. Review the lever breakdown and model recommendations below before rolling out
          changes.
        </div>
      )}

      {report.statusNote === 'already_efficient' && (
        <div className="rounded-lg border border-stone-300/70 bg-slate-50 px-4 py-3 text-[13px] leading-relaxed text-slate-700">
          <strong>Already lean / low headroom (&lt;$50/month):</strong> Your current workload is already cost-efficient.
          No artificial savings are added; re-check when provider pricing or traffic volume changes.
        </div>
      )}

      {/* Sequential Lever Breakdown */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Sequential Savings by Lever (No Double-Counting)</h3>
          <span className="text-xs text-slate-500">Applied sequentially on remaining spend</span>
        </div>

        <div className="space-y-2.5">
          {leverItems.map((item) => {
            const widthPct = Math.min(100, Math.round((item.amount / maxLever) * 100));
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <span className="font-semibold text-slate-900">{usd(item.amount)}/mo</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ease-out ${item.color}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Per-Line Recommendations & Top 3 Options */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">
          Workload Line Recommendations &amp; Top 3 Model Options
        </h3>

        {report.lines.map((lineRes, idx) => (
          <div
            key={lineRes.lineId}
            className="lift space-y-3 rounded-lg border border-stone-300/80 bg-white/70 p-4 print:break-inside-avoid"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                    #{idx + 1}
                  </span>
                  <h4 className="text-sm font-semibold text-slate-900">{lineRes.label}</h4>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">{lineRes.reason}</p>
              </div>

              <div className="w-full text-left text-xs tabular-nums sm:w-auto sm:text-right">
                <div className="text-slate-600">
                  {lineRes.currentModelName} →{' '}
                  <strong className="text-slate-900">{lineRes.recommendedModelName}</strong>
                </div>
                <div className="font-semibold text-emerald-700">Save {usd(lineRes.monthlySavings)}/mo</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-140 border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-300/70 text-[11px] tracking-wider text-slate-500 uppercase">
                    <th className="py-1.5 pr-3 font-semibold">Model Option</th>
                    <th className="py-1.5 pr-3 font-semibold">Est. Monthly</th>
                    <th className="py-1.5 pr-3 font-semibold">Quality Fit</th>
                    <th className="py-1.5 font-semibold">Trade-off</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {lineRes.topThreeOptions.map((opt) => {
                    const isRecommended = opt.modelId === lineRes.recommendedModelId;
                    return (
                      <tr
                        key={opt.modelId}
                        className={`border-b border-slate-100 last:border-none ${
                          isRecommended ? 'bg-emerald-50/40' : ''
                        }`}
                      >
                        <td className="py-2 pr-3 font-medium text-slate-800">
                          {opt.modelName} <span className="text-slate-400">({opt.providerName})</span>
                          {isRecommended && (
                            <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                              Recommended
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-3 font-medium text-slate-800">{usd(opt.estimatedMonthlyCost)}</td>
                        <td className="py-2 pr-3 text-slate-600">{opt.qualityFit}</td>
                        <td className="py-2 text-slate-600">{opt.tradeOff}</td>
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
