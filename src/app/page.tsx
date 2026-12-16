'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-3 border-b border-slate-200 pb-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
          6-provider deterministic cost analyzer
        </span>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">LLM Cost Optimizer</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-500">
          Analyze monthly LLM API spend across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq — with sequential
          optimization levers and zero double-counting.
        </p>
      </header>

      <PlainEnglishBox onParsedLines={handleParsedLines} onFocusManualForm={handleFocusManualForm} />

      <div ref={manualFormRef}>
        <WorkloadForm
          lines={lines}
          onChangeLines={setLines}
          onCalculate={() => scrollToSection(document.getElementById('results-section'))}
        />
      </div>

      <div id="results-section" className="scroll-mt-6">
        <ResultsView report={report} lines={lines} />
      </div>
    </main>
  );
}
