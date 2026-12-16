import { NextRequest, NextResponse } from 'next/server';
import { parsePlainEnglishWithLlm } from '@/lib/ai-intake';
import {
  canSpendOnLlm,
  checkIpRateLimit,
  getClientIp,
  recordLlmSpend,
  validatePlainEnglishInput,
} from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rate = checkIpRateLimit(ip);

  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error: `Too many requests. Please try again in ${rate.retryAfterSeconds ?? 30} seconds.`,
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error: 'Invalid JSON request body.',
      },
      { status: 400 }
    );
  }

  const rawText = body && typeof body === 'object' ? (body as Record<string, unknown>).description : '';

  const inputCheck = validatePlainEnglishInput(rawText);
  if (!inputCheck.ok) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error: inputCheck.error,
      },
      { status: 400 }
    );
  }

  if (!canSpendOnLlm(0.002)) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error: 'Daily AI intake budget cap reached to protect cost safety. Please use the manual workload form.',
      },
      { status: 429 }
    );
  }

  const result = await parsePlainEnglishWithLlm(inputCheck.cleaned);
  if (!result.valid) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error: result.error ?? 'Unable to parse workload. Use manual form.',
      },
      { status: 200 }
    );
  }

  recordLlmSpend(0.002);

  return NextResponse.json({
    ok: true,
    fallbackToManual: false,
    lines: result.lines,
    inferredFields: result.inferredFields,
  });
}
