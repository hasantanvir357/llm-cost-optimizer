/**
 * Optional transactional email hook for new leads. No-op unless a provider is
 * configured — lead saving never fails because of this hook.
 *
 * Supported providers (checked in order):
 *  - Resend:     RESEND_API_KEY        (+ LEAD_NOTIFY_EMAIL recipient)
 *  - Postmark:   POSTMARK_SERVER_TOKEN (+ LEAD_NOTIFY_EMAIL recipient)
 *  - AWS SES:    not implemented yet (requires AWS SDK / SigV4 signing).
 */
const NOTIFY_TIMEOUT_MS = 8_000;

interface LeadNotice {
  id: string;
  createdAt: string;
  email: string;
  companyName?: string;
  spendBand?: string;
  summaryMessage: string;
  lineCount: number;
}

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NOTIFY_TIMEOUT_MS);
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/** Fire-and-forget lead notification. Never throws. */
export async function notifyNewLead(notice: LeadNotice): Promise<void> {
  try {
    const to = process.env.LEAD_NOTIFY_EMAIL?.trim();
    if (!to) return; // No recipient configured → no-op.

    const subject = `New LLM Cost Optimizer lead — report ${notice.id}`;
    const lines = [
      `Report: /report/${notice.id}`,
      `Saved at: ${notice.createdAt}`,
      `Contact: ${notice.email}`,
      notice.companyName ? `Company: ${notice.companyName}` : null,
      notice.spendBand ? `Spend band: ${notice.spendBand}` : null,
      `Workload lines: ${notice.lineCount}`,
      '',
      notice.summaryMessage,
    ].filter((l): l is string => l !== null);
    const text = lines.join('\n');

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      await postJson(
        'https://api.resend.com/emails',
        { Authorization: `Bearer ${resendKey}` },
        {
          from: process.env.RESEND_FROM?.trim() || 'LLM Cost Optimizer <onboarding@resend.dev>',
          to: [to],
          subject,
          text,
        }
      );
      return;
    }

    const postmarkToken = process.env.POSTMARK_SERVER_TOKEN?.trim();
    if (postmarkToken) {
      await postJson(
        'https://api.postmarkapp.com/email',
        { 'X-Postmark-Server-Token': postmarkToken },
        {
          From: process.env.POSTMARK_FROM?.trim() || 'LLM Cost Optimizer <no-reply@postmarkapp.com>',
          To: to,
          Subject: subject,
          TextBody: text,
        }
      );
      return;
    }

    // AWS SES / unconfigured → safe no-op (documented in README).
  } catch {
    // Notification failures must never affect the lead-save response.
  }
}
