import { findModelById, LLM_MODELS, TASK_LABELS } from '../data/models.ts';
import type {
  CostReportSummary,
  LeverBreakdown,
  LineCostResult,
  LlmModel,
  ModelOptionComparison,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from '../types/workload.ts';

const ROUTING_EASY_SHARE = 0.35; // 35% of requests routed to a smaller/cheaper model when eligible
const COMMITTED_CAPACITY_DISCOUNT = 0.2; // 20% flat discount on remaining spend

function clampShare(value: number): number {
  if (Number.isNaN(value) || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function clampNonNegative(value: number): number {
  if (Number.isNaN(value) || !Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function calculateRawModelCost(
  model: LlmModel,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  const reqs = clampNonNegative(monthlyRequests);
  const inTokensTotal = reqs * clampNonNegative(avgInputTokens);
  const outTokensTotal = reqs * clampNonNegative(avgOutputTokens);

  const inputCost = (inTokensTotal / 1_000_000) * model.inputPer1M;
  const outputCost = (outTokensTotal / 1_000_000) * model.outputPer1M;
  return inputCost + outputCost;
}

function maxAllowedRank(req: QualityRequirement): 1 | 2 | 3 {
  if (req === 'must_stay_frontier') return 1;
  if (req === 'good_enough') return 2;
  return 3;
}

function selectRecommendedModel(
  currentModel: LlmModel,
  taskType: TaskType,
  qualityReq: QualityRequirement,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number
): LlmModel {
  const allowedRank = maxAllowedRank(qualityReq);
  const currentCost = calculateRawModelCost(currentModel, monthlyRequests, avgInputTokens, avgOutputTokens);

  const candidates = LLM_MODELS.filter((m) => m.taskRanks[taskType] <= allowedRank);
  if (candidates.length === 0) return currentModel;

  let bestModel = currentModel;
  let bestCost = currentCost;

  for (const candidate of candidates) {
    const cost = calculateRawModelCost(candidate, monthlyRequests, avgInputTokens, avgOutputTokens);
    if (cost < bestCost) {
      bestCost = cost;
      bestModel = candidate;
    }
  }

  return bestModel;
}

function pickCheaperRoutingModel(
  selectedModel: LlmModel,
  taskType: TaskType,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number
): LlmModel | null {
  const currentCost = calculateRawModelCost(selectedModel, monthlyRequests, avgInputTokens, avgOutputTokens);

  const smallerCandidates = LLM_MODELS.filter((m) => {
    if (m.id === selectedModel.id) return false;
    const rank = m.taskRanks[taskType];
    if (taskType === 'agentic') return rank <= 2 && m.tier !== 'flagship';
    return rank <= 3 && m.tier === 'small';
  });

  let cheapestSmall: LlmModel | null = null;
  let lowestCost = currentCost;

  for (const cand of smallerCandidates) {
    const cost = calculateRawModelCost(cand, monthlyRequests, avgInputTokens, avgOutputTokens);
    if (cost < lowestCost) {
      lowestCost = cost;
      cheapestSmall = cand;
    }
  }

  return cheapestSmall;
}

function buildTopThreeOptions(
  line: WorkloadLine,
  recommendedModel: LlmModel,
  taskType: TaskType
): ModelOptionComparison[] {
  const scored = LLM_MODELS.map((m) => {
    const cost = calculateRawModelCost(m, line.monthlyRequests, line.avgInputTokens, line.avgOutputTokens);
    const rank = m.taskRanks[taskType];
    const qualityFit =
      rank === 1
        ? `Strong fit for ${TASK_LABELS[taskType]}`
        : rank === 2
          ? `Good fit for ${TASK_LABELS[taskType]}`
          : `Basic/cheapest fit for ${TASK_LABELS[taskType]}`;

    const tradeOff =
      m.id === recommendedModel.id
        ? 'Recommended balance of cost and task quality.'
        : m.tier === 'flagship'
          ? 'Higher per-token cost; best only when frontier reasoning is required.'
          : m.tier === 'small'
            ? 'Lowest cost, but may require stricter prompt/validation guardrails on complex tasks.'
            : 'Mid-tier balance of capability and token efficiency.';

    return {
      modelId: m.id,
      modelName: m.name,
      providerName: m.providerName,
      tier: m.tier,
      estimatedMonthlyCost: roundMoney(cost),
      qualityFit,
      tradeOff,
    };
  });

  // Sort by cost ascending, keeping recommended model visible among top options
  scored.sort((a, b) => a.estimatedMonthlyCost - b.estimatedMonthlyCost);
  const topThree = scored.slice(0, 3);

  if (!topThree.some((opt) => opt.modelId === recommendedModel.id)) {
    const recOption = scored.find((opt) => opt.modelId === recommendedModel.id);
    if (recOption) {
      topThree[topThree.length - 1] = recOption;
    }
  }

  return topThree;
}

export function evaluateWorkloadLine(line: WorkloadLine): LineCostResult {
  const currentModel = findModelById(line.modelId) ?? LLM_MODELS[0];
  // Untrusted inputs (share links, storage) may carry invalid enums — normalize before use.
  const taskType: TaskType = Object.hasOwn(TASK_LABELS, line.taskType) ? line.taskType : 'chat';
  const qualityRequirement: QualityRequirement =
    line.qualityRequirement === 'must_stay_frontier' || line.qualityRequirement === 'cheapest_that_works'
      ? line.qualityRequirement
      : 'good_enough';
  const reqs = clampNonNegative(line.monthlyRequests);
  const inTokens = clampNonNegative(line.avgInputTokens);
  const outTokens = clampNonNegative(line.avgOutputTokens);
  const prefixShare = clampShare(line.repeatedPrefixShare);
  const batchShare = clampShare(line.batchableShare);

  const currentMonthlyCost = calculateRawModelCost(currentModel, reqs, inTokens, outTokens);

  // Step 1: Model downgrade (deterministic selection respecting task quality tier)
  const recommendedModel = selectRecommendedModel(currentModel, taskType, qualityRequirement, reqs, inTokens, outTokens);

  const afterDowngradeCost = calculateRawModelCost(recommendedModel, reqs, inTokens, outTokens);
  const downgradeSavings = Math.max(0, currentMonthlyCost - afterDowngradeCost);

  // Working spend after downgrade (prevents double-counting downgrade savings)
  let workingSpend = currentMonthlyCost - downgradeSavings;

  // Step 2: Prompt caching on the recommended model's input tokens (applied once to remaining input cost)
  let cachingSavings = 0;
  if (prefixShare > 0 && recommendedModel.cacheReadPer1M !== undefined) {
    const totalInputTokens = reqs * inTokens;
    const cachedInputTokens = totalInputTokens * prefixShare;
    const normalInputRate = recommendedModel.inputPer1M;
    const cacheReadRate = recommendedModel.cacheReadPer1M;

    if (cacheReadRate < normalInputRate) {
      const rawCacheSavings = (cachedInputTokens / 1_000_000) * (normalInputRate - cacheReadRate);
      // Cap caching savings to 50% of current workingSpend so it cannot over-deduct
      cachingSavings = Math.min(rawCacheSavings, workingSpend * 0.5);
      workingSpend -= cachingSavings;
    }
  }

  // Step 3: Batch pricing on eligible non-cached / remaining share
  let batchSavings = 0;
  if (batchShare > 0 && recommendedModel.batchMultiplier < 1) {
    const eligibleSpend = workingSpend * batchShare;
    batchSavings = eligibleSpend * (1 - recommendedModel.batchMultiplier);
    workingSpend -= batchSavings;
  }

  // Step 4: Routing (send a conservative share of requests to a cheaper model when quality allows)
  let routingSavings = 0;
  if (qualityRequirement !== 'must_stay_frontier' && workingSpend > 0) {
    const smallModel = pickCheaperRoutingModel(recommendedModel, taskType, reqs, inTokens, outTokens);
    if (smallModel) {
      const routedShare = ROUTING_EASY_SHARE * (1 - batchShare * 0.5);
      const routedPortionSpend = workingSpend * routedShare;
      const smallCost = calculateRawModelCost(smallModel, reqs * routedShare, inTokens, outTokens);
      const baselineSmallCost = calculateRawModelCost(recommendedModel, reqs * routedShare, inTokens, outTokens);
      if (baselineSmallCost > smallCost && baselineSmallCost > 0) {
        const discountRatio = (baselineSmallCost - smallCost) / baselineSmallCost;
        routingSavings = Math.min(routedPortionSpend * discountRatio, workingSpend * 0.4);
        workingSpend -= routingSavings;
      }
    }
  }

  // Step 5: Meterline Committed Capacity (flat 20% discount on remaining spend)
  const committedSavings = workingSpend * COMMITTED_CAPACITY_DISCOUNT;
  workingSpend -= committedSavings;

  const optimizedMonthlyCost = Math.max(0, workingSpend);
  const monthlySavings = Math.max(0, currentMonthlyCost - optimizedMonthlyCost);

  const reason =
    recommendedModel.id !== currentModel.id
      ? `Switching ${currentModel.name} to ${recommendedModel.name} for ${TASK_LABELS[taskType]} cuts base token cost while preserving required quality.`
      : `Keeping ${currentModel.name} preserves quality while applying caching, batching, routing, and committed capacity discounts to lower spend.`;

  return {
    lineId: line.id,
    label: line.label || `${currentModel.name} Workload`,
    currentModelId: currentModel.id,
    currentModelName: currentModel.name,
    recommendedModelId: recommendedModel.id,
    recommendedModelName: recommendedModel.name,
    currentMonthlyCost: roundMoney(currentMonthlyCost),
    optimizedMonthlyCost: roundMoney(optimizedMonthlyCost),
    monthlySavings: roundMoney(monthlySavings),
    reason,
    topThreeOptions: buildTopThreeOptions(line, recommendedModel, taskType),
    levers: {
      downgradeSavingsMonthly: roundMoney(downgradeSavings),
      cachingSavingsMonthly: roundMoney(cachingSavings),
      batchSavingsMonthly: roundMoney(batchSavings),
      routingSavingsMonthly: roundMoney(routingSavings),
      committedSavingsMonthly: roundMoney(committedSavings),
      applicationOrder: [
        '1. Model Downgrade',
        '2. Prompt Caching',
        '3. Batch Pricing',
        '4. Smart Routing (35% eligible share)',
        '5. Meterline Committed Capacity (20% off remaining spend)',
      ],
    },
  };
}

export function calculateCostReport(lines: WorkloadLine[]): CostReportSummary {
  const results = lines.map(evaluateWorkloadLine);

  const currentMonthlySpend = roundMoney(results.reduce((acc, r) => acc + r.currentMonthlyCost, 0));
  const optimizedMonthlySpend = roundMoney(results.reduce((acc, r) => acc + r.optimizedMonthlyCost, 0));
  const monthlySavings = roundMoney(Math.max(0, currentMonthlySpend - optimizedMonthlySpend));
  const annualSavings = roundMoney(monthlySavings * 12);

  const levers: LeverBreakdown = results.reduce<LeverBreakdown>(
    (acc, r) => ({
      downgradeSavingsMonthly: roundMoney(acc.downgradeSavingsMonthly + r.levers.downgradeSavingsMonthly),
      cachingSavingsMonthly: roundMoney(acc.cachingSavingsMonthly + r.levers.cachingSavingsMonthly),
      batchSavingsMonthly: roundMoney(acc.batchSavingsMonthly + r.levers.batchSavingsMonthly),
      routingSavingsMonthly: roundMoney(acc.routingSavingsMonthly + r.levers.routingSavingsMonthly),
      committedSavingsMonthly: roundMoney(acc.committedSavingsMonthly + r.levers.committedSavingsMonthly),
      applicationOrder: r.levers.applicationOrder,
    }),
    {
      downgradeSavingsMonthly: 0,
      cachingSavingsMonthly: 0,
      batchSavingsMonthly: 0,
      routingSavingsMonthly: 0,
      committedSavingsMonthly: 0,
      applicationOrder: [
        '1. Model Downgrade',
        '2. Prompt Caching',
        '3. Batch Pricing',
        '4. Smart Routing (35% eligible share)',
        '5. Meterline Committed Capacity (20% off remaining spend)',
      ],
    }
  );

  let statusNote: CostReportSummary['statusNote'] = 'moderate_savings';
  let summaryMessage = `Estimated monthly savings of $${monthlySavings.toFixed(
    2
  )} ($${annualSavings.toFixed(2)}/year).`;

  if (monthlySavings > 1000) {
    statusNote = 'high_savings';
    summaryMessage = `High-impact savings opportunity: save $${monthlySavings.toFixed(
      2
    )}/month ($${annualSavings.toFixed(2)}/year) with Meterline.`;
  } else if (monthlySavings < 50 || currentMonthlySpend === 0) {
    statusNote = 'already_efficient';
    summaryMessage =
      currentMonthlySpend === 0
        ? 'Current monthly spend is $0.00. Add workload volume to estimate potential savings.'
        : `Your current setup is already relatively lean (under $50/month potential savings). No artificial savings are invented—sign up for price-drop alerts instead.`;
  }

  return {
    lines: results,
    currentMonthlySpend,
    optimizedMonthlySpend,
    monthlySavings,
    annualSavings,
    levers,
    statusNote,
    summaryMessage,
  };
}
