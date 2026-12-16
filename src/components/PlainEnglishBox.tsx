'use client';

import React, { useState } from 'react';
import type { WorkloadLine } from '../types/workload';

interface PlainEnglishBoxProps {
  onParsedLines: (lines: WorkloadLine[]) => void;
  onFocusManualForm: () => void;
}

interface IntakeResponse {
  ok?: boolean;
  error?: string;
  lines?: WorkloadLine[];
  inferredFields?: string[];
}

const SAMPLE_PROMPT =
  'We run a support bot on GPT-4o with about 40k chats a month, ~900 input tokens and ~250 output tokens, long system prompt (~60% repeated), and a nightly tagging job.';

const secondaryButtonClass =
  'rounded-md border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400';

const primaryButtonClass =
  'inline-flex items-center gap-2 rounded-md bg-slate-900 px-3.5 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50';

export default function PlainEnglishBox({ onParsedLines, onFocusManualForm }: PlainEnglishBoxProps) {
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState(false);

  async function handleParse(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);
    setIsFallback(false);

    if (description.trim().length < 10) {
      setStatusMessage('Please describe your workload in at least 10 characters or use the manual form below.');
      setIsFallback(true);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/parse-workload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: description.trim() }),
      });

      const data = (await res.json().catch(() => null)) as IntakeResponse | null;

      if (!data || !res.ok || !data.ok || !Array.isArray(data.lines) || data.lines.length === 0) {
        setIsFallback(true);
        setStatusMessage(
          data?.error ||
            'AI intake could not parse your description. Falling back to the manual form—please fill or adjust fields below.'
        );
        return;
      }

      const inferred = Array.isArray(data.inferredFields)
        ? data.inferredFields.filter((field): field is string => typeof field === 'string')
        : [];
      onParsedLines(data.lines);
      setIsFallback(false);
      setStatusMessage(
        inferred.length > 0
          ? `Extracted ${data.lines.length} workload line(s). Please review and edit fields below (some defaults were inferred).`
          : `Extracted ${data.lines.length} workload line(s). Please review and edit fields below before calculating.`
      );
    } catch {
      setIsFallback(true);
      setStatusMessage('Network or AI service issue. Falling back to the manual workload form below.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-label="Plain-English workload intake"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Step 1 · Optional AI intake
          </p>
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">
            Describe your workload in plain English
          </h2>
          <p className="text-[13px] leading-relaxed text-slate-500">
            AI only structures your description into form fields — all cost math runs deterministically in code.
          </p>
        </div>
        <button type="button" onClick={() => setDescription(SAMPLE_PROMPT)} className={secondaryButtonClass}>
          Try sample text
        </button>
      </div>

      <form onSubmit={handleParse} className="space-y-3">
        <div>
          <label htmlFor="workload-description" className="sr-only">
            Workload description
          </label>
          <textarea
            id="workload-description"
            rows={4}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='e.g., "We run a support bot on GPT-4o, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
            className="min-h-[96px] w-full resize-y rounded-md border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 transition-colors placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] tabular-nums text-slate-400" aria-hidden="true">
            {description.length}/2000 characters
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onFocusManualForm} className={secondaryButtonClass}>
              Use manual form
            </button>
            <button type="submit" disabled={loading} className={primaryButtonClass}>
              {loading && (
                <span
                  className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  aria-hidden="true"
                />
              )}
              {loading ? 'Parsing…' : 'Fill form with AI'}
            </button>
          </div>
        </div>
      </form>

      {statusMessage && (
        <div
          role="status"
          className={`mt-3 rounded-md border px-3 py-2 text-[13px] leading-relaxed ${
            isFallback
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {statusMessage}
        </div>
      )}
    </section>
  );
}
