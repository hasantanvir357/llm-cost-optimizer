const MAX_INPUT_CHARS = 2000;
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 15;
const DAILY_ESTIMATED_SPEND_CAP_USD = 4.5; // Kept strictly below the $5/day hard safety cap

interface RateEntry {
  count: number;
  resetAt: number;
}

interface DailySpendEntry {
  dateKey: string;
  estimatedSpendUsd: number;
}

const ipBuckets = new Map<string, RateEntry>();
const MAX_TRACKED_IPS = 5_000;
let dailySpendState: DailySpendEntry = {
  dateKey: new Date().toISOString().slice(0, 10),
  estimatedSpendUsd: 0,
};

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return headers.get('x-real-ip')?.trim() || 'unknown-ip';
}

export function validatePlainEnglishInput(text: unknown): {
  ok: boolean;
  cleaned: string;
  error?: string;
} {
  if (typeof text !== 'string') {
    return { ok: false, cleaned: '', error: 'Description must be text.' };
  }
  const cleaned = text.trim();
  if (cleaned.length < 10) {
    return {
      ok: false,
      cleaned: '',
      error: 'Please enter at least 10 characters describing your LLM workload.',
    };
  }
  if (cleaned.length > MAX_INPUT_CHARS) {
    return {
      ok: false,
      cleaned: '',
      error: `Input exceeds maximum length of ${MAX_INPUT_CHARS} characters.`,
    };
  }
  return { ok: true, cleaned };
}

// Bound memory: evict expired buckets once we hit capacity, then drop the oldest.
function pruneIpBuckets(now: number): void {
  if (ipBuckets.size < MAX_TRACKED_IPS) return;
  for (const [ip, entry] of ipBuckets) {
    if (now > entry.resetAt) ipBuckets.delete(ip);
  }
  while (ipBuckets.size >= MAX_TRACKED_IPS) {
    const oldest = ipBuckets.keys().next().value;
    if (oldest === undefined) break;
    ipBuckets.delete(oldest);
  }
}

export function checkIpRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  pruneIpBuckets(now);
  const existing = ipBuckets.get(ip);

  if (!existing || now > existing.resetAt) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true };
  }

  if (existing.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true };
}

export function canSpendOnLlm(estimatedCallCostUsd = 0.002): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (dailySpendState.dateKey !== today) {
    dailySpendState = { dateKey: today, estimatedSpendUsd: 0 };
  }
  return dailySpendState.estimatedSpendUsd + estimatedCallCostUsd <= DAILY_ESTIMATED_SPEND_CAP_USD;
}

export function recordLlmSpend(estimatedCallCostUsd = 0.002): void {
  const today = new Date().toISOString().slice(0, 10);
  if (dailySpendState.dateKey !== today) {
    dailySpendState = { dateKey: today, estimatedSpendUsd: 0 };
  }
  dailySpendState.estimatedSpendUsd =
    Math.round((dailySpendState.estimatedSpendUsd + estimatedCallCostUsd) * 10000) / 10000;
}

export function getDailySpendSnapshot(): DailySpendEntry {
  return { ...dailySpendState };
}
