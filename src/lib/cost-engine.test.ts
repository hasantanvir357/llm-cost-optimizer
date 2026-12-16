import assert from "node:assert/strict";
import test from "node:test";
import { calculateCostReport, evaluateWorkloadLine } from "./cost-engine.ts";
import { validateAndNormalizeIntake } from "./ai-intake.ts";
import { decodeWorkloadParam, encodeWorkloadParam, sanitizeWorkloadLines } from "./share-link.ts";
import type { WorkloadLine } from "../types/workload.ts";
const sampleLine: WorkloadLine = {
  id: 'w-1',
  label: 'Support Classifier',
  provider: 'openai',
  modelId: 'gpt-4o',
  monthlyRequests: 200_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 200,
  taskType: 'classification',
  qualityRequirement: 'good_enough',
  repeatedPrefixShare: 0.5,
  batchableShare: 0.3,
};

test('1. Calculates positive baseline cost for a standard workload', () => {
  const res = evaluateWorkloadLine(sampleLine);
  assert.ok(res.currentMonthlyCost > 0);
  assert.ok(res.optimizedMonthlyCost < res.currentMonthlyCost);
  assert.ok(res.monthlySavings > 0);
});

test('2. Prevents double-counting: sum of individual levers never exceeds total savings', () => {
  const res = evaluateWorkloadLine(sampleLine);
  const sumOfLevers =
    res.levers.downgradeSavingsMonthly +
    res.levers.cachingSavingsMonthly +
    res.levers.batchSavingsMonthly +
    res.levers.routingSavingsMonthly +
    res.levers.committedSavingsMonthly;

  assert.ok(
    sumOfLevers <= res.monthlySavings + 0.05,
    `Expected lever sum (${sumOfLevers}) <= total savings (${res.monthlySavings})`
  );
});

test('3. Respects must_stay_frontier by not downgrading to a rank-3 small model', () => {
  const frontierLine: WorkloadLine = {
    ...sampleLine,
    id: 'w-frontier',
    taskType: 'agentic',
    qualityRequirement: 'must_stay_frontier',
  };
  const res = evaluateWorkloadLine(frontierLine);
  const rank3Small = ['gpt-4o-mini', 'gemini-2-5-flash-lite', 'ministral-8b', 'llama-3-1-8b-groq'];
  assert.ok(!rank3Small.includes(res.recommendedModelId));
  assert.ok(res.levers.downgradeSavingsMonthly >= 0);
});

test('4. Applies prompt caching savings only when repeatedPrefixShare > 0', () => {
  const noCacheLine: WorkloadLine = {
    ...sampleLine,
    id: 'w-nocache',
    repeatedPrefixShare: 0,
  };
  const withCacheLine: WorkloadLine = {
    ...sampleLine,
    id: 'w-cache',
    modelId: 'claude-sonnet-4',
    qualityRequirement: 'must_stay_frontier',
    repeatedPrefixShare: 0.7,
  };
  const rNoCache = evaluateWorkloadLine(noCacheLine);
  const rWithCache = evaluateWorkloadLine(withCacheLine);

  assert.equal(rNoCache.levers.cachingSavingsMonthly, 0);
  assert.ok(rWithCache.levers.cachingSavingsMonthly > 0);
});

test('5. Marks small or zero savings honestly as already_efficient without inventing savings', () => {
  const tinyLine: WorkloadLine = {
    id: 'w-tiny',
    label: 'Tiny Test',
    provider: 'groq',
    modelId: 'llama-3-1-8b-groq',
    monthlyRequests: 100,
    avgInputTokens: 100,
    avgOutputTokens: 50,
    taskType: 'chat',
    qualityRequirement: 'cheapest_that_works',
    repeatedPrefixShare: 0,
    batchableShare: 0,
  };
  const report = calculateCostReport([tinyLine]);
  assert.equal(report.statusNote, 'already_efficient');
  assert.ok(report.monthlySavings < 50);
});

test('6. Marks savings above $1,000/month as high_savings', () => {
  const heavyLine: WorkloadLine = {
    id: 'w-heavy',
    label: 'High Volume',
    provider: 'anthropic',
    modelId: 'claude-sonnet-4',
    monthlyRequests: 5_000_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 800,
    taskType: 'classification',
    qualityRequirement: 'good_enough',
    repeatedPrefixShare: 0.6,
    batchableShare: 0.4,
  };
  const report = calculateCostReport([heavyLine]);
  assert.ok(report.monthlySavings > 1000);
  assert.equal(report.statusNote, 'high_savings');
});

test('7. Validates well-formed LLM intake JSON and normalizes fields', () => {
  const parsed = validateAndNormalizeIntake({
    lines: [
      {
        label: 'Support Bot',
        modelId: 'gpt-4o',
        monthlyRequests: 40000,
        avgInputTokens: 900,
        avgOutputTokens: 250,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixShare: 0.4,
        batchableShare: 0.1,
      },
    ],
  });
  assert.equal(parsed.valid, true);
  assert.equal(parsed.lines.length, 1);
  assert.equal(parsed.lines[0].monthlyRequests, 40000);
});

test('8. Rejects malformed LLM intake payload cleanly for manual fallback', () => {
  const invalid = validateAndNormalizeIntake({ badField: true });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.lines.length, 0);
});

test('9. inferredFields are scoped per line, never accumulated across lines', () => {
  const parsed = validateAndNormalizeIntake({
    lines: [
      // Line 1 omits several fields → they are inferred for line 1 only.
      { label: 'Sparse line', modelId: 'gpt-4o' },
      // Line 2 is fully specified → must not inherit line 1's inferred fields.
      {
        id: 'w-2',
        label: 'Complete line',
        modelId: 'claude-sonnet-4',
        monthlyRequests: 5000,
        avgInputTokens: 100,
        avgOutputTokens: 50,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixShare: 0.2,
        batchableShare: 0.1,
      },
    ],
  });
  assert.equal(parsed.valid, true);
  const [first, second] = parsed.lines;
  assert.ok((first.inferredFields ?? []).length > 0, 'line 1 should record its own inferred fields');
  assert.deepEqual(second.inferredFields, [], 'line 2 must not accumulate line 1\'s inferred fields');
});

test('10. Zero, negative and NaN inputs never produce NaN or negative costs', () => {
  const dirty: WorkloadLine = {
    ...sampleLine,
    id: 'w-dirty',
    monthlyRequests: Number.NaN,
    avgInputTokens: -100,
    avgOutputTokens: Number.POSITIVE_INFINITY,
    repeatedPrefixShare: Number.NaN,
    batchableShare: 2,
    qualityRequirement: 'not-a-real-quality' as WorkloadLine['qualityRequirement'],
    taskType: 'not-a-real-task' as WorkloadLine['taskType'],
  };
  const res = evaluateWorkloadLine(dirty);
  const values = [
    res.currentMonthlyCost,
    res.optimizedMonthlyCost,
    res.monthlySavings,
    res.levers.downgradeSavingsMonthly,
    res.levers.cachingSavingsMonthly,
    res.levers.batchSavingsMonthly,
    res.levers.routingSavingsMonthly,
    res.levers.committedSavingsMonthly,
  ];
  for (const value of values) {
    assert.ok(Number.isFinite(value) && value >= 0, `expected finite non-negative number, got ${value}`);
  }
  const report = calculateCostReport([dirty]);
  assert.ok(Number.isFinite(report.currentMonthlySpend) && report.currentMonthlySpend >= 0);
  assert.ok(Number.isFinite(report.monthlySavings) && report.monthlySavings >= 0);
});

test('11. Sequential levers sum exactly to total savings (no double-counting)', () => {
  const res = evaluateWorkloadLine(sampleLine);
  const leverSum =
    res.levers.downgradeSavingsMonthly +
    res.levers.cachingSavingsMonthly +
    res.levers.batchSavingsMonthly +
    res.levers.routingSavingsMonthly +
    res.levers.committedSavingsMonthly;
  const totalSavings = res.currentMonthlyCost - res.optimizedMonthlyCost;
  assert.ok(
    Math.abs(leverSum - totalSavings) <= 0.06,
    `lever sum (${leverSum}) should equal total savings (${totalSavings}) within rounding tolerance`
  );
});

test('12. Share-link encoding round-trips and rejects malformed payloads', () => {
  const unicodeLine: WorkloadLine = { ...sampleLine, label: 'Café ✓ support bot' };
  const encoded = encodeWorkloadParam([unicodeLine]);

  const decoded = decodeWorkloadParam(encoded);
  assert.ok(decoded);
  assert.equal(decoded.length, 1);
  assert.equal(decoded[0].label, 'Café ✓ support bot');
  assert.equal(decoded[0].modelId, sampleLine.modelId);

  // Legacy links whose base64 `+` was turned into a space by URLSearchParams.
  const withSpaces = decodeWorkloadParam(encoded.replace(/\+/g, ' '));
  assert.deepEqual(withSpaces, decoded);

  assert.equal(decodeWorkloadParam('not valid base64!!'), null);
  assert.equal(sanitizeWorkloadLines({ nope: true }), null);
  assert.equal(sanitizeWorkloadLines([]), null);
});
