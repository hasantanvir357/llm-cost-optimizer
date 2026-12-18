'use client';

import React, { useState } from 'react';
import type { WorkloadLine } from '../types/workload';
import { SPEND_BANDS, type SpendBand } from '../lib/lead-validation';

interface LeadCaptureModalProps {
  lines: WorkloadLine[];
}

const SPEND_BAND_LABELS: Record<SpendBand, string> = {
  under_1k: 'Under $1k/mo',
  '1k_5k': '$1k – $5k/mo',
  '5k_20k': '$5k – $20k/mo',
  '20k_plus': '$20k+/mo',
  prefer_not_to_say: 'Prefer not to say',
};

const inputClass =
  'w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-500';

const triggerClass =
  'rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600';

// Same rule as the server — server-side validation remains authoritative.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function LeadCaptureModal({ lines }: LeadCaptureModalProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [role, setRole] = useState('');
  const [spendBand, setSpendBand] = useState<SpendBand | ''>('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [reportPath, setReportPath] = useState('');
  const [copied, setCopied] = useState(false);

  function reset() {
    setStatus('idle');
    setErrorMsg('');
    setReportPath('');
    setCopied(false);
  }

  function handleClose() {
    setOpen(false);
    reset();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'submitting') return;

    const cleanEmail = email.trim();
    if (!EMAIL_RE.test(cleanEmail)) {
      setStatus('error');
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (lines.length === 0) {
      setStatus('error');
      setErrorMsg('Calculate a report before saving it.');
      return;
    }

    setStatus('submitting');
    setErrorMsg('');
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          companyName: companyName.trim(),
          role: role.trim(),
          spendBand: spendBand || undefined,
          lines,
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; reportPath?: string } | null;
      if (!res.ok || !data?.ok || !data.reportPath) {
        setStatus('error');
        setErrorMsg(data?.error || 'Could not save your report. Please try again.');
        return;
      }
      setReportPath(data.reportPath);
      setStatus('success');
    } catch {
      setStatus('error');
      setErrorMsg('Network error — could not save your report. Please try again.');
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard?.writeText(`${window.location.origin}${reportPath}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={triggerClass}>
        Save report &amp; get link
      </button>
    );
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 print:hidden"
        role="presentation"
        onClick={handleClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lead-capture-title"
          className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-5 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 id="lead-capture-title" className="text-sm font-semibold text-slate-900">
                Save this report
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                Get a shareable link. Your email is never shown on the public report page.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className="rounded-md px-2 py-1 text-sm text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              ✕
            </button>
          </div>

          {status === 'success' ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[13px] leading-relaxed text-emerald-900">
                Report saved. Share the link below — it shows savings only, with no personal details.
              </div>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={`${typeof window !== 'undefined' ? window.location.origin : ''}${reportPath}`}
                  className={`${inputClass} text-slate-600`}
                  aria-label="Shareable report link"
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="shrink-0 rounded-md bg-slate-900 px-3 py-2 text-[13px] font-medium text-white transition hover:bg-slate-700"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px] font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
              <div>
                <label htmlFor="lead-email" className="block text-xs font-medium text-slate-700">
                  Email <span className="text-slate-400">(required)</span>
                </label>
                <input
                  id="lead-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="lead-company" className="block text-xs font-medium text-slate-700">
                    Company <span className="text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="lead-company"
                    type="text"
                    maxLength={120}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Acme Inc."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="lead-role" className="block text-xs font-medium text-slate-700">
                    Role <span className="text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="lead-role"
                    type="text"
                    maxLength={80}
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Backend engineer"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="lead-spend" className="block text-xs font-medium text-slate-700">
                  Monthly LLM spend <span className="text-slate-400">(optional)</span>
                </label>
                <select
                  id="lead-spend"
                  value={spendBand}
                  onChange={(e) => setSpendBand(e.target.value as SpendBand | '')}
                  className={inputClass}
                >
                  <option value="">Select a band…</option>
                  {SPEND_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {SPEND_BAND_LABELS[band]}
                    </option>
                  ))}
                </select>
              </div>

              {status === 'error' && errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] leading-relaxed text-red-800"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="flex-1 rounded-md bg-emerald-600 px-3 py-2 text-[13px] font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {status === 'submitting' ? 'Saving…' : 'Save report'}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px] font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
