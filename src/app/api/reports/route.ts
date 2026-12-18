import { NextRequest, NextResponse } from 'next/server';
import { after } from 'next/server';
import { checkIpRateLimit, getClientIp } from '@/lib/rate-limit';
import { MAX_PAYLOAD_CHARS, validateLeadSubmission } from '@/lib/lead-validation';
import { saveReport } from '@/lib/report-store';
import { notifyNewLead } from '@/lib/lead-email';
import { calculateCostReport } from '@/lib/cost-engine';

// Generous ceiling above a realistic lead payload (lead fields + workload lines).
const MAX_BODY_BYTES = 64 * 1024;

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rate = checkIpRateLimit(ip); // Shared per-IP bucket with AI intake (15/min).

  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: `Too many requests. Please try again in ${rate.retryAfterSeconds ?? 30} seconds.` },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds ?? 30) } }
    );
  }

  const contentLength = Number(req.headers.get('content-length') ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: 'Request payload too large.' }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  // Bound payload even when content-length is absent (chunked requests).
  if (JSON.stringify(body).length > MAX_PAYLOAD_CHARS) {
    return NextResponse.json({ ok: false, error: 'Request payload too large.' }, { status: 413 });
  }

  const check = validateLeadSubmission(body);
  if (!check.ok) {
    return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
  }

  let saved;
  try {
    saved = await saveReport(check.value);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Could not save your report right now. Please try again.' },
      { status: 500 }
    );
  }

  // Optional lead notification — runs after the response is sent, never blocks it.
  const summary = calculateCostReport(saved.lines);
  after(
    notifyNewLead({
      id: saved.id,
      createdAt: saved.createdAt,
      email: saved.lead.email,
      companyName: saved.lead.companyName,
      spendBand: saved.lead.spendBand,
      summaryMessage: summary.summaryMessage,
      lineCount: saved.lines.length,
    })
  );

  return NextResponse.json({ ok: true, id: saved.id, reportPath: `/report/${saved.id}` }, { status: 201 });
}
