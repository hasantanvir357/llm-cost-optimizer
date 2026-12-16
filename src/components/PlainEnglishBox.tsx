'use client';

import React, { useState } from 'react';
import type { WorkloadLine } from '../types/workload';

interface PlainEnglishBoxProps {
  onParsedLines: (lines: WorkloadLine[], inferredFields: string[]) => void;
  onFocusManualForm: () => void;
}

const SAMPLE_PROMPT =
  'We run a support bot on GPT-4o with about 40k chats a month, ~900 input tokens and ~250 output tokens, long system prompt (~60% repeated), and a nightly tagging job.';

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

      const data = await res.json();

      if (!res.ok || !data.ok || !Array.isArray(data.lines) || data.lines.length === 0) {
        setIsFallback(true);
        setStatusMessage(
          data.error ||
            'AI intake could not parse your description. Falling back to the manual form—please fill or adjust fields below.'
        );
        return;
      }

      const inferred: string[] = Array.isArray(data.inferredFields) ? data.inferredFields : [];
      onParsedLines(data.lines as WorkloadLine[], inferred);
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
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Describe Your Workload in Plain English (Optional AI Assist)
          </h2>
          <p className="text-xs text-slate-500">
            AI only structures your description into form fields—all cost math runs deterministically in code.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDescription(SAMPLE_PROMPT)}
          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          Try sample text
        </button>
      </div>

      <form onSubmit={handleParse} className="space-y-3">
        <textarea
          rows={3}
          maxLength={2000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder='e.g., "We run a support bot on GPT-4o, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-600 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">{description.length}/2000 characters</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onFocusManualForm}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Use manual form
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {loading ? 'Parsing...' : 'Fill form with AI'}
            </button>
          </div>
        </div>
      </form>

      {statusMessage && (
        <div
          role="status"
          className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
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
