import { sanitizeWorkloadLines } from './share-link.ts';
import type { WorkloadLine } from '../types/workload.ts';

/** Allowed spend bands for lead capture — keep in sync with LeadCaptureModal. */
export const SPEND_BANDS = ['under_1k', '1k_5k', '5k_20k', '20k_plus', 'prefer_not_to_say'] as const;
export type SpendBand = (typeof SPEND_BANDS)[number];

export interface LeadInput {
  email: string;
  companyName?: string;
  role?: string;
  spendBand?: SpendBand;
}

export interface LeadSubmission {
  lead: LeadInput;
  lines: WorkloadLine[];
}

export const MAX_EMAIL_CHARS = 254;
export const MAX_COMPANY_NAME_CHARS = 120;
export const MAX_ROLE_CHARS = 80;
/** Absolute ceiling on the JSON payload body for POST /api/reports. */
export const MAX_PAYLOAD_CHARS = 32_768;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function optionalBounded(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, max);
}

/**
 * Server-authoritative validation for lead capture payloads. Client-side checks
 * in LeadCaptureModal are convenience only — everything is re-checked here.
 * Returns the cleaned submission or a user-facing error string.
 */
export function validateLeadSubmission(
  raw: unknown
): { ok: true; value: LeadSubmission } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid payload: expected an object.' };
  }
  const record = raw as Record<string, unknown>;

  const email = typeof record.email === 'string' ? record.email.trim() : '';
  if (!email || email.length > MAX_EMAIL_CHARS || !EMAIL_RE.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  let spendBand: SpendBand | undefined;
  if (record.spendBand !== undefined && record.spendBand !== null && record.spendBand !== '') {
    if (typeof record.spendBand !== 'string' || !SPEND_BANDS.includes(record.spendBand as SpendBand)) {
      return { ok: false, error: 'Invalid spend band selection.' };
    }
    spendBand = record.spendBand as SpendBand;
  }

  const lines = sanitizeWorkloadLines(record.lines);
  if (!lines) {
    return { ok: false, error: 'Workload lines are missing or invalid — calculate a report first.' };
  }

  return {
    ok: true,
    value: {
      lead: {
        email,
        companyName: optionalBounded(record.companyName, MAX_COMPANY_NAME_CHARS),
        role: optionalBounded(record.role, MAX_ROLE_CHARS),
        spendBand,
      },
      lines,
    },
  };
}
