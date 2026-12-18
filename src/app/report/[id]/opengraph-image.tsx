import { ImageResponse } from 'next/og';
import { getReport } from '@/lib/report-store';
import { calculateCostReport } from '@/lib/cost-engine';

export const alt = 'LLM Cost Optimizer savings report';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function usd(value: number): string {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Per-report OG/Twitter card. Derived from cost math only — lead PII
 * (email/company) is never included. Unknown ids get a generic brand card.
 */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const stored = await getReport(id);
  const report = stored ? calculateCostReport(stored.lines) : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #312e81 100%)',
          color: '#f8fafc',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 56,
              height: 56,
              borderRadius: 14,
              background: '#eef2ff',
              color: '#4f46e5',
              fontSize: 32,
              fontWeight: 700,
            }}
          >
            $
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>LLM Cost Optimizer</div>
            <div style={{ fontSize: 20, color: '#94a3b8' }}>Deterministic savings report</div>
          </div>
        </div>

        {report ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 26, color: '#a5b4fc' }}>Estimated monthly savings</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 20 }}>
                <div style={{ fontSize: 118, fontWeight: 700, color: '#34d399', lineHeight: 1 }}>
                  {usd(report.monthlySavings)}
                </div>
                <div style={{ fontSize: 40, color: '#64748b' }}>/mo</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 32, fontSize: 28, color: '#cbd5e1' }}>
              <div style={{ display: 'flex' }}>Current {usd(report.currentMonthlySpend)}/mo</div>
              <div style={{ display: 'flex', color: '#475569' }}>→</div>
              <div style={{ display: 'flex' }}>Optimized {usd(report.optimizedMonthlySpend)}/mo</div>
              <div style={{ display: 'flex', color: '#475569' }}>·</div>
              <div style={{ display: 'flex' }}>{stored?.lines.length ?? 0} workload line(s)</div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>
              Know your LLM spend.
            </div>
            <div style={{ fontSize: 30, color: '#94a3b8' }}>
              Sequential optimization levers across 6 providers — no double-counting.
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, color: '#64748b' }}>
          <div style={{ display: 'flex' }}>OpenAI · Anthropic · Google · Mistral · DeepSeek · Groq</div>
          <div style={{ display: 'flex' }}>Honest under $50 · High-impact over $1,000</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
