import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MAX_COMPANY_NAME_CHARS, SPEND_BANDS, validateLeadSubmission } from "./lead-validation.ts";
import { getReport, isValidReportId, saveReport, toPublicReport } from "./report-store.ts";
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

test('1. Accepts a valid lead submission and trims whitespace', () => {
  const res = validateLeadSubmission({
    email: '  dev@example.com  ',
    companyName: '  Acme Inc. ',
    role: 'Backend engineer',
    spendBand: '5k_20k',
    lines: [sampleLine],
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value.lead.email, 'dev@example.com');
  assert.equal(res.value.lead.companyName, 'Acme Inc.');
  assert.equal(res.value.lead.spendBand, '5k_20k');
  assert.equal(res.value.lines.length, 1);
});

test('2. Rejects invalid email, invalid spend band, and missing lines', () => {
  assert.equal(validateLeadSubmission({ email: 'not-an-email', lines: [sampleLine] }).ok, false);
  assert.equal(validateLeadSubmission({ email: 'a@b.co', spendBand: 'huge', lines: [sampleLine] }).ok, false);
  assert.equal(validateLeadSubmission({ email: 'a@b.co', lines: [] }).ok, false);
  assert.equal(validateLeadSubmission('not-an-object').ok, false);
});

test('3. Bounds optional lead fields instead of rejecting', () => {
  const res = validateLeadSubmission({
    email: 'a@b.co',
    companyName: 'x'.repeat(500),
    role: 'y'.repeat(500),
    spendBand: SPEND_BANDS[0],
    lines: [sampleLine],
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value.lead.companyName?.length, MAX_COMPANY_NAME_CHARS);
  assert.equal(res.value.lead.role?.length, 80);
});

test('4. Save/get round-trip persists lead + lines, and public projection strips PII', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'report-store-test-'));
  const previousDir = process.env.REPORT_STORE_DIR;
  process.env.REPORT_STORE_DIR = dir;
  try {
    const saved = await saveReport({
      lead: { email: 'lead@example.com', companyName: 'Secret Co', spendBand: '1k_5k' },
      lines: [sampleLine],
    });
    assert.ok(isValidReportId(saved.id));

    const loaded = await getReport(saved.id);
    assert.ok(loaded);
    assert.equal(loaded?.lead.email, 'lead@example.com');
    assert.equal(loaded?.lines[0]?.label, 'Support Classifier');

    // PII must never appear in the public projection used by /report/[id].
    const pub = toPublicReport(loaded!);
    assert.equal('lead' in pub, false);
    assert.equal(JSON.stringify(pub).includes('lead@example.com'), false);
    assert.equal(JSON.stringify(pub).includes('Secret Co'), false);
  } finally {
    if (previousDir === undefined) delete process.env.REPORT_STORE_DIR;
    else process.env.REPORT_STORE_DIR = previousDir;
    await rm(dir, { recursive: true, force: true });
  }
});

test('5. getReport rejects path-traversal ids and reports unknown ids as null', async () => {
  assert.equal(await getReport('../../etc/passwd'), null);
  assert.equal(await getReport('..%2F..%2Fsecret'), null);
  assert.equal(await getReport('00000000-0000-0000-0000-000000000000'), null);
  assert.equal(isValidReportId(42 as unknown as string), false);
});
