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
      {/* Decorative background layer: faint math + provider watermark art. */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none print:hidden"
      >
        <span className="bg-art bg-art-amber absolute -left-4 top-[10%] -rotate-12 text-[6rem] leading-none sm:text-[8rem]">
          +
        </span>
        <span className="bg-art bg-art-slate absolute right-[6%] top-[5%] rotate-6 text-[5rem] leading-none sm:text-[7rem]">
          −
        </span>
        <span className="bg-art bg-art-amber absolute left-[10%] top-[62%] hidden rotate-12 text-[5rem] leading-none sm:block sm:text-[7rem]">
          ×
        </span>
        <span className="bg-art bg-art-slate absolute -right-3 top-[46%] -rotate-6 text-[6rem] leading-none sm:text-[8rem]">
          ÷
        </span>
        <span className="bg-art bg-art-amber absolute -top-4 left-[42%] hidden -rotate-3 text-[5rem] leading-none sm:block sm:text-[7rem]">
          =
        </span>
        <span className="bg-art bg-art-slate absolute bottom-[3%] right-[16%] rotate-12 text-[5rem] leading-none sm:text-[7rem]">
          %
        </span>

        <span className="bg-art bg-art-provider bg-art-amber absolute left-[2%] top-[34%] hidden -rotate-6 sm:block">
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-24 w-24 sm:h-32 sm:w-32">
            <circle cx="32" cy="32" r="8" />
            <ellipse cx="32" cy="32" rx="22" ry="9" />
            <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(60 32 32)" />
            <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(120 32 32)" />
          </svg>
        </span>
        <span className="bg-art bg-art-provider bg-art-slate absolute right-[2%] top-[24%] hidden rotate-6 sm:block">
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" className="h-28 w-28 sm:h-36 sm:w-36">
            <path d="M32 9 L54 55 H45 L32 27 L19 55 H10 Z" />
            <path d="M25 43h14" />
          </svg>
        </span>
        <span className="bg-art bg-art-provider bg-art-slate absolute bottom-[6%] left-[18%] hidden rotate-3 sm:block">
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.6" className="h-20 w-20 sm:h-28 sm:w-28">
            <path d="M52 32 A20 20 0 1 1 46 17" />
            <path d="M52 17H34v8" />
            <path d="M34 32h18" />
          </svg>
        </span>
        <span className="bg-art bg-art-provider bg-art-amber absolute bottom-[8%] right-[19%] hidden -rotate-6 sm:block">
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-24 w-24 sm:h-32 sm:w-32">
            <path d="M12 25c10-8 18 8 28 0s12-2 12-2" />
            <path d="M12 40c10-8 18 8 28 0s12-2 12-2" />
            <path d="M20 15c6-4 12-4 18 0" />
          </svg>
        </span>
        <span className="bg-art bg-art-provider bg-art-amber absolute -left-2 top-[72%] rotate-6">
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" className="h-20 w-20 sm:h-28 sm:w-28">
            <path d="M51 20c-13-8-29-1-29 13 0 12 12 20 25 16 8-2 13-9 10-16-3-6-11-7-15-2-3 4 0 9 5 9" />
            <circle cx="43" cy="35" r="1.8" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <span className="bg-art bg-art-provider bg-art-slate absolute -right-2 top-[70%] -rotate-3">
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" className="h-20 w-20 sm:h-28 sm:w-28">
            <rect x="16" y="16" width="32" height="32" rx="8" />
            <rect x="26" y="26" width="12" height="12" rx="3" />
            <path d="M32 8v8M32 48v8M8 32h8M48 32h8" />
          </svg>
        </span>
      </div>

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
