export type ProviderId = 'openai' | 'anthropic' | 'google' | 'mistral' | 'deepseek' | 'groq';

export type ModelTier = 'flagship' | 'mid' | 'small';

export type TaskType = 'chat' | 'classification' | 'summarisation' | 'code_generation' | 'rag_qa' | 'agentic';

export type QualityRequirement = 'must_stay_frontier' | 'good_enough' | 'cheapest_that_works';

export interface LlmModel {
  id: string;
  name: string;
  provider: ProviderId;
  providerName: string;
  tier: ModelTier;
  // Prices per 1 million tokens (USD)
  inputPer1M: number;
  outputPer1M: number;
  // Optional cache read/write prices per 1M tokens (USD)
  cacheReadPer1M?: number;
  cacheWritePer1M?: number;
  // Discount multiplier for batch jobs (e.g., 0.5 = 50% of normal price)
  batchMultiplier: number;
  // Task quality rank (1 = highest quality, 3 = basic/cheapest)
  taskRanks: Record<TaskType, 1 | 2 | 3>;
  pricingUrl: string;
  lastChecked: string;
}

export interface WorkloadLine {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixShare: number; // 0 to 1 (e.g., 0.4 = 40%)
  batchableShare: number; // 0 to 1 (e.g., 0.2 = 20%)
  inferredFields?: string[];
}

export interface LeverBreakdown {
  downgradeSavingsMonthly: number;
  cachingSavingsMonthly: number;
  batchSavingsMonthly: number;
  routingSavingsMonthly: number;
  committedSavingsMonthly: number;
  applicationOrder: string[];
}

export interface ModelOptionComparison {
  modelId: string;
  modelName: string;
  providerName: string;
  tier: ModelTier;
  estimatedMonthlyCost: number;
  qualityFit: string;
  tradeOff: string;
}

export interface LineCostResult {
  lineId: string;
  label: string;
  currentModelId: string;
  currentModelName: string;
  recommendedModelId: string;
  recommendedModelName: string;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  reason: string;
  topThreeOptions: ModelOptionComparison[];
  levers: LeverBreakdown;
}

export interface CostReportSummary {
  lines: LineCostResult[];
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  monthlySavings: number;
  annualSavings: number;
  levers: LeverBreakdown;
  statusNote: 'high_savings' | 'moderate_savings' | 'already_efficient';
  summaryMessage: string;
}
