import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { WorkloadLine } from '../types/workload.ts';
import type { LeadInput } from './lead-validation.ts';

/**
 * File-backed report store (no DB configured yet). Each report is one JSON file
 * named `<uuid>.json` under REPORT_STORE_DIR (default `<cwd>/.data/reports`).
 * Swap this module for a DB-backed implementation without touching callers.
 */
export interface SavedReport {
  id: string;
  createdAt: string;
  lead: LeadInput;
  lines: WorkloadLine[];
}

/** Public projection of a saved report — lead PII is intentionally dropped. */
export interface PublicReport {
  id: string;
  createdAt: string;
  lines: WorkloadLine[];
}

const REPORT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9-]{7,63}$/;

function storeDir(): string {
  return process.env.REPORT_STORE_DIR?.trim() || join(process.cwd(), '.data', 'reports');
}

/** Guards against path traversal — ids are UUIDs issued by saveReport(). */
export function isValidReportId(id: unknown): id is string {
  return typeof id === 'string' && REPORT_ID_RE.test(id);
}

export async function saveReport(input: { lead: LeadInput; lines: WorkloadLine[] }): Promise<SavedReport> {
  const report: SavedReport = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    lead: input.lead,
    lines: input.lines,
  };
  await mkdir(storeDir(), { recursive: true });
  await writeFile(join(storeDir(), `${report.id}.json`), JSON.stringify(report), 'utf8');
  return report;
}

export async function getReport(id: string): Promise<SavedReport | null> {
  if (!isValidReportId(id)) return null;
  try {
    const raw = await readFile(join(storeDir(), `${id}.json`), 'utf8');
    const parsed = JSON.parse(raw) as Partial<SavedReport>;
    if (
      parsed.id !== id ||
      typeof parsed.createdAt !== 'string' ||
      !Array.isArray(parsed.lines) ||
      !parsed.lead ||
      typeof parsed.lead.email !== 'string'
    ) {
      return null;
    }
    return parsed as SavedReport;
  } catch {
    // Missing file, unreadable, or corrupt JSON — all treated as "not found".
    return null;
  }
}

export function toPublicReport(report: SavedReport): PublicReport {
  const { id, createdAt, lines } = report;
  return { id, createdAt, lines };
}
