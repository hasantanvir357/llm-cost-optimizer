import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getReport, toPublicReport } from '@/lib/report-store';
import { decodeWorkloadParam } from '@/lib/share-link';
import { calculateCostReport } from '@/lib/cost-engine';
import ResultsView from '@/components/ResultsView';

interface ReportPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ w?: string }>;
}

/**
 * Saved report (store lookup) first; legacy `?w=` share links second.
 * The public view only ever uses the PII-stripped projection — no email,
 * company name, or role is rendered or included in metadata.
 */
async function loadReport(id: string, rawW: string | undefined) {
  const stored = await getReport(id);
  if (stored) {
    const pub = toPublicReport(stored);
    return { lines: pub.lines, createdAt: pub.createdAt, source: 'saved' as const };
  }
  if (rawW) {
    const lines = decodeWorkloadParam(rawW);
    if (lines) return { lines, createdAt: null, source: 'share' as const };
  }
  return null;
}

function usd(value: number): string {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export async function generateMetadata({
  params,
  searchParams,
}: ReportPageProps): Promise<Metadata> {
  const [{ id }, { w }] = await Promise.all([params, searchParams]);
  const stored = await getReport(id);

  if (!stored) {
    // No saved report: only a valid `?w=` share-link preview may render.
    // Throwing here (before the response shell) yields a real 404 status —
    // notFound() inside the streamed Suspense body would return 200.
    if (!w || !decodeWorkloadParam(w)) notFound();
    return {
      title: 'LLM Cost Report',
      description: 'Deterministic LLM API cost and savings analysis.',
    };
  }

  // Metadata is derived from cost math only — never from lead PII.
  const report = calculateCostReport(stored.lines);
  const title = `LLM Cost Report — ${usd(report.monthlySavings)}/mo savings`;
  const description = `Current spend ${usd(report.currentMonthlySpend)}/mo → optimized ${usd(
    report.optimizedMonthlySpend
  )}/mo across ${stored.lines.length} workload line(s). ${report.summaryMessage}`;

  return {
    title,
    description,
    openGraph: { type: 'website', title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

async function ReportBody({ params, searchParams }: ReportPageProps) {
  const [{ id }, { w }] = await Promise.all([params, searchParams]);
  const loaded = await loadReport(id, w);
  if (!loaded) notFound();

  const report = calculateCostReport(loaded.lines);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-1 border-b border-stone-300/70 pb-5">
        <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          {loaded.source === 'saved' ? 'Saved shared report' : 'Share-link preview'}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">LLM Cost &amp; Savings Report</h1>
        <p className="text-sm leading-relaxed text-slate-500">
          {loaded.createdAt
            ? `Generated ${new Date(loaded.createdAt).toLocaleString('en-US', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })} · `
            : ''}
          Deterministic estimate — no personal details are shown on this page.
        </p>
      </header>

      <ResultsView report={report} lines={loaded.lines} showSave={loaded.source === 'share'} />
    </main>
  );
}

export default function ReportPage(props: ReportPageProps) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading report…</div>}>
      <ReportBody {...props} />
    </Suspense>
  );
}
