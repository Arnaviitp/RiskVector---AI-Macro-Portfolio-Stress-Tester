export const SECTORS = [
  "IT",
  "Banking",
  "Auto",
  "Paints",
  "Upstream Energy",
  "Downstream Energy",
  "Pharma",
  "FMCG",
  "Gold",
  "Debt",
] as const;

export type Sector = (typeof SECTORS)[number];

export const MATRIX_VERSION = "Matrix v1.0 · Illustrative Research Betas";

export const FACTOR_BOUNDS = {
  crudePct: { min: -40, max: 60, step: 1, default: 0 },
  rateBps: { min: -150, max: 200, step: 5, default: 0 },
  inrWeaknessPct: { min: -5, max: 12, step: 0.25, default: 0 },
  globalEquityShockPct: { min: -30, max: 15, step: 0.5, default: 0 },
} as const;

export const MATRIX_COEFFICIENT_BOUNDS = {
  min: -25,
  max: 25,
} as const;

export const HOLDING_PCT_CLAMP = {
  min: -45,
  max: 45,
} as const;

export interface MacroShockFactors {
  crudePct: number;
  rateBps: number;
  inrWeaknessPct: number;
  globalEquityShockPct: number;
}

export interface SectorSensitivity {
  crudePer10Pct: number;
  ratePer50Bps: number;
  inrPer1Pct: number;
  globalPer10PctDrop: number;
}

export type SensitivityMatrix = Record<Sector, SectorSensitivity>;

export interface Holding {
  id: string;
  name: string;
  sector: Sector;
  valueINR: number;
  isSynthetic?: boolean;
}

export interface FactorContributions {
  crudePct: number;
  ratePct: number;
  inrPct: number;
  globalPct: number;
}

export interface HoldingStressBreakdown {
  id: string;
  name: string;
  sector: Sector;
  valueINR: number;
  rawPctChange: number;
  clampedPctChange: number;
  wasClamped: boolean;
  changeINR: number;
  afterINR: number;
  weightPct: number;
  contributions: FactorContributions;
  isSynthetic?: boolean;
}

export interface SectorImpact {
  sector: Sector;
  beforeINR: number;
  changeINR: number;
  afterINR: number;
  pctChange: number;
  weightPct: number;
}

export type ConcentrationLevel = "Low" | "Moderate" | "High";

export interface ConcentrationSummary {
  largestSector: Sector | null;
  largestSectors: Sector[];
  largestSectorLabel: string;
  largestSectorWeightPct: number;
  topTwoWeightPct: number;
  hhi: number;
  hhiLevel: ConcentrationLevel;
}

export interface StressResult {
  totalPortfolioINR: number;
  postShockPortfolioINR: number;
  totalChangeINR: number;
  varianceINR: number;
  netImpactPct: number;
  drawdownPct: number;
  grossLossINR: number;
  cushionINR: number;
  worstHolding: HoldingStressBreakdown | null;
  bestHolding: HoldingStressBreakdown | null;
  breakdown: HoldingStressBreakdown[];
  sectorImpacts: SectorImpact[];
  largestSector: Sector | null;
  largestSectors: Sector[];
  largestSectorLabel: string;
  largestSectorWeightPct: number;
  topTwoWeightPct: number;
  hhi: number;
  hhiLevel: ConcentrationLevel;
  factors: MacroShockFactors;
  scenarioLabel: string;
}

export interface PresetScenario {
  id: string;
  name: string;
  label: string;
  shortTag: string;
  subtitle?: string;
  description: string;
  factors: MacroShockFactors;
}

export type RiskLevel = "Low" | "Moderate" | "High" | "Severe";

export interface HedgeIdea {
  title: string;
  action: string;
  suggestedShiftPct: number;
  fromSector: Sector;
  toSector: Sector;
  rationale: string;
  tradeoff: string;
}

export interface AIInsight {
  riskLevel: RiskLevel;
  riskScore: number;
  executiveSummary: string;
  concentrationAlert: string;
  worstDriverExplanation: string;
  hedges: HedgeIdea[];
}

export type InsightSource = "gemini" | "fallback";

export type AIStatusState =
  | "ai_ready_preview"
  | "ai_loading"
  | "ai_live_fresh"
  | "ai_live_stale"
  | "offline_fallback";

export interface StressTestResponse {
  source: InsightSource;
  model?: string;
  analyzedAt?: string;
  mathResult: StressResult;
  aiInsight: AIInsight;
  fallbackReason?: string;
}

export interface ParseScenarioResponse {
  source: InsightSource;
  model?: string;
  scenarioLabel: string;
  factors: MacroShockFactors;
  assumptionsSummary: string;
  matchedKeywords?: string[];
  fallbackReason?: string;
}

export interface HedgeSimulationSuccess {
  ok: true;
  hedge: HedgeIdea;
  fromSectorBeforeINR: number;
  toSectorBeforeINR: number;
  transferAmountINR: number;
  createdSynthetic: boolean;
  hedgedHoldings: Holding[];
  originalResult: StressResult;
  hedgedResult: StressResult;
  netImpactDeltaINR: number;
  drawdownDeltaPct: number;
  improved: boolean;
}

export interface HedgeSimulationError {
  ok: false;
  hedge: HedgeIdea;
  reason: string;
}

export type HedgeSimulationResult =
  | HedgeSimulationSuccess
  | HedgeSimulationError;
