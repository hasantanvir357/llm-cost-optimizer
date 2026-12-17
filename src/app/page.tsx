'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import PlainEnglishBox from '../components/PlainEnglishBox';
import WorkloadForm, { createDefaultLine } from '../components/WorkloadForm';
import ResultsView from '../components/ResultsView';
import { calculateCostReport } from '../lib/cost-engine';
import { decodeWorkloadParam, sanitizeWorkloadLines } from '../lib/share-link';
import type { WorkloadLine } from '../types/workload';

const STORAGE_KEY = 'llm_cost_optimizer_lines_v1';

function decodeLinesFromUrl(): WorkloadLine[] | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('w');
  if (!raw) return null;
  return decodeWorkloadParam(raw);
}

function scrollToSection(el: HTMLElement | null): void {
  if (!el) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

export default function HomePage() {
  const [lines, setLines] = useState<WorkloadLine[]>(() => [createDefaultLine()]);
  const [hydrated, setHydrated] = useState(false);
  const manualFormRef = useRef<HTMLDivElement | null>(null);

  // Restore shared (?w=) or previously saved lines once after hydration.
  // The restore is deferred out of the effect body (setState must not run
  // synchronously in an effect) and to avoid a server/client render mismatch.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const fromUrl = decodeLinesFromUrl();
      if (fromUrl) {
        setLines(fromUrl);
        setHydrated(true);
        return;
      }

      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const restored = sanitizeWorkloadLines(JSON.parse(saved));
          if (restored) setLines(restored);
        }
      } catch {
        // Ignore corrupt storage and keep the default line
      } finally {
        setHydrated(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Ignore storage quota errors
    }
  }, [lines, hydrated]);

  const report = useMemo(() => calculateCostReport(lines), [lines]);

  function handleParsedLines(parsedLines: WorkloadLine[]) {
    setLines(parsedLines);
    scrollToSection(manualFormRef.current);
  }

  function handleFocusManualForm() {
    scrollToSection(manualFormRef.current);
  }

  return (
    <>
      {/* Sticky navbar — hidden when printing the report. */}
      <header className="sticky top-0 z-40 border-b border-stone-300/80 bg-stone-100/90 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          {/* Brand block */}
          <Link href="/" className="brand inline-flex items-center gap-2 rounded-xl border border-indigo-200/80 bg-indigo-100/60 py-1.5 pl-1.5 pr-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
            <span className="emblem flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-300/70 bg-white/90 text-indigo-600">
              {/* Calculator + ruler emblem */}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <rect x="7" y="2.5" width="14" height="19" rx="2" />
                <path d="M10 6.5h8M10 11h.01M14 11h.01M18 11h.01M10 15h.01M14 15h.01M18 15h.01M10 18.5h.01M14 18.5h.01M18 18.5h.01" />
                <path d="M3 3v18M3 3h2M3 8h1.5M3 13h2M3 18h1.5" />
              </svg>
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-900 sm:text-[15px]">LLM Cost Optimizer</span>
          </Link>

          {/* Step blocks (desktop) + prominent status block */}
          <nav aria-label="Steps" className="flex flex-wrap items-center gap-1.5">
            <span className="hidden items-center gap-1.5 rounded-lg border border-stone-300/80 bg-white/85 py-1.5 pl-1.5 pr-3 text-[11px] font-semibold text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:inline-flex">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-indigo-600 text-[10px] font-bold tabular-nums text-white">1</span>
              Describe
            </span>
            <span className="hidden items-center gap-1.5 rounded-lg border border-stone-300/80 bg-white/85 py-1.5 pl-1.5 pr-3 text-[11px] font-semibold text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:inline-flex">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-indigo-600 text-[10px] font-bold tabular-nums text-white">2</span>
              Configure
            </span>
            <span className="hidden items-center gap-1.5 rounded-lg border border-stone-300/80 bg-white/85 py-1.5 pl-1.5 pr-3 text-[11px] font-semibold text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:inline-flex">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-700 text-[10px] font-bold tabular-nums text-white">3</span>
              Results
            </span>
            <span className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold tabular-nums text-white shadow-sm">
              <span className="h-2 w-2 rounded-full bg-white/85" aria-hidden="true" />
              {lines.length} {lines.length === 1 ? 'line' : 'lines'}
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="reveal space-y-3 border-b border-stone-300/70 pb-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-stone-300/70 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            6-provider deterministic cost analyzer
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">LLM Cost Optimizer</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-500">
            Analyze monthly LLM API spend across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq — with
            sequential optimization levers and zero double-counting.
          </p>
        </header>

        <div className="reveal lift">
          <PlainEnglishBox onParsedLines={handleParsedLines} onFocusManualForm={handleFocusManualForm} />
        </div>

        <div ref={manualFormRef} className="scroll-mt-20">
          <WorkloadForm
            lines={lines}
            onChangeLines={setLines}
            onCalculate={() => scrollToSection(document.getElementById('results-section'))}
          />
        </div>

        <div id="results-section" className="reveal scroll-mt-20">
          <ResultsView report={report} lines={lines} />
        </div>
      </main>
    </>
  );
}
