import {
  FACTOR_BOUNDS,
  HOLDING_PCT_CLAMP,
  MATRIX_COEFFICIENT_BOUNDS,
  SECTORS,
  type ConcentrationLevel,
  type ConcentrationSummary,
  type FactorContributions,
  type HedgeIdea,
  type HedgeSimulationResult,
  type Holding,
  type HoldingStressBreakdown,
  type MacroShockFactors,
  type Sector,
  type SectorImpact,
  type SectorSensitivity,
  type SensitivityMatrix,
  type StressResult,
} from "./types";

/**
 * Default hypothetical sector sensitivity matrix.
 * Each coefficient represents an assumed percentage move for the stated factor step:
 * - crudePer10Pct: response to a +10% move in Brent crude
 * - ratePer50Bps: response to a +50 bps RBI repo rate hike
 * - inrPer1Pct: response to a +1% INR depreciation (weaker rupee vs USD)
 * - globalPer10PctDrop: response to a -10% global equity sell-off
 *
 * These values are hypothetical educational assumptions, not empirically calibrated forecasts.
 */
export const DEFAULT_SENSITIVITY_MATRIX: SensitivityMatrix = {
  IT: {
    crudePer10Pct: -0.2,
    ratePer50Bps: -1.8,
    inrPer1Pct: 1.6,
    globalPer10PctDrop: -9.5,
  },
  Banking: {
    crudePer10Pct: -1.5,
    ratePer50Bps: -1.5,
    inrPer1Pct: -0.5,
    globalPer10PctDrop: -7.0,
  },
  Auto: {
    crudePer10Pct: -2.8,
    ratePer50Bps: -3.2,
    inrPer1Pct: -0.8,
    globalPer10PctDrop: -8.0,
  },
  Paints: {
    crudePer10Pct: -3.8,
    ratePer50Bps: -2.2,
    inrPer1Pct: -1.1,
    globalPer10PctDrop: -6.0,
  },
  "Upstream Energy": {
    crudePer10Pct: 3.5,
    ratePer50Bps: -0.5,
    inrPer1Pct: 0.4,
    globalPer10PctDrop: -6.0,
  },
  "Downstream Energy": {
    crudePer10Pct: -3.2,
    ratePer50Bps: -1.5,
    inrPer1Pct: -1.2,
    globalPer10PctDrop: -5.0,
  },
  Pharma: {
    crudePer10Pct: -0.3,
    ratePer50Bps: -0.8,
    inrPer1Pct: 1.2,
    globalPer10PctDrop: -3.5,
  },
  FMCG: {
    crudePer10Pct: -0.8,
    ratePer50Bps: -1.0,
    inrPer1Pct: -0.2,
    globalPer10PctDrop: -3.0,
  },
  Gold: {
    crudePer10Pct: 1.2,
    ratePer50Bps: -0.5,
    inrPer1Pct: 1.1,
    globalPer10PctDrop: 3.0,
  },
  Debt: {
    crudePer10Pct: -0.5,
    ratePer50Bps: -1.8,
    inrPer1Pct: -0.2,
    globalPer10PctDrop: 1.0,
  },
};

/**
 * Optional illustrative "Stress-Cycle (Higher Macro Beta)" matrix preset
 * simulating wider cross-asset drawdowns during liquidity crunches.
 * Strictly educational assumptions — NOT empirically calibrated regressions.
 */
export const STRESS_CYCLE_MATRIX: SensitivityMatrix = {
  IT: {
    crudePer10Pct: -0.4,
    ratePer50Bps: -2.4,
    inrPer1Pct: 1.4,
    globalPer10PctDrop: -12.0,
  },
  Banking: {
    crudePer10Pct: -2.2,
    ratePer50Bps: -2.2,
    inrPer1Pct: -0.9,
    globalPer10PctDrop: -9.5,
  },
  Auto: {
    crudePer10Pct: -3.6,
    ratePer50Bps: -4.0,
    inrPer1Pct: -1.2,
    globalPer10PctDrop: -10.5,
  },
  Paints: {
    crudePer10Pct: -4.8,
    ratePer50Bps: -2.8,
    inrPer1Pct: -1.5,
    globalPer10PctDrop: -8.0,
  },
  "Upstream Energy": {
    crudePer10Pct: 4.2,
    ratePer50Bps: -0.8,
    inrPer1Pct: 0.5,
    globalPer10PctDrop: -8.5,
  },
  "Downstream Energy": {
    crudePer10Pct: -4.2,
    ratePer50Bps: -2.0,
    inrPer1Pct: -1.6,
    globalPer10PctDrop: -7.0,
  },
  Pharma: {
    crudePer10Pct: -0.5,
    ratePer50Bps: -1.0,
    inrPer1Pct: 1.1,
    globalPer10PctDrop: -4.8,
  },
  FMCG: {
    crudePer10Pct: -1.2,
    ratePer50Bps: -1.4,
    inrPer1Pct: -0.4,
    globalPer10PctDrop: -4.2,
  },
  Gold: {
    crudePer10Pct: 1.6,
    ratePer50Bps: -0.7,
    inrPer1Pct: 1.2,
    globalPer10PctDrop: 4.2,
  },
  Debt: {
    crudePer10Pct: -0.8,
    ratePer50Bps: -2.3,
    inrPer1Pct: -0.4,
    globalPer10PctDrop: 1.4,
  },
};

export class StressEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StressEngineError";
  }
}

export function isSector(value: unknown): value is Sector {
  return (
    typeof value === "string" &&
    (SECTORS as readonly string[]).includes(value)
  );
}

export function cloneSensitivityMatrix(
  matrix: SensitivityMatrix = DEFAULT_SENSITIVITY_MATRIX
): SensitivityMatrix {
  const copy = {} as SensitivityMatrix;
  for (const sector of SECTORS) {
    const row = matrix[sector];
    copy[sector] = {
      crudePer10Pct: row.crudePer10Pct,
      ratePer50Bps: row.ratePer50Bps,
      inrPer1Pct: row.inrPer1Pct,
      globalPer10PctDrop: row.globalPer10PctDrop,
    };
  }
  return copy;
}

/**
 * Validates that every factor is finite and clamps it to FACTOR_BOUNDS.
 * Throws StressEngineError if any value is NaN, Infinity, or non-numeric.
 */
export function normalizeFactors(factors: MacroShockFactors): MacroShockFactors {
  const entries: Array<keyof MacroShockFactors> = [
    "crudePct",
    "rateBps",
    "inrWeaknessPct",
    "globalEquityShockPct",
  ];
  const result = {} as MacroShockFactors;

  for (const key of entries) {
    const raw = factors[key];
    if (typeof raw !== "number" || !Number.isFinite(raw)) {
      throw new StressEngineError(
        `Invalid macro factor "${key}": expected a finite number.`
      );
    }
    const { min, max } = FACTOR_BOUNDS[key];
    result[key] = Math.max(min, Math.min(max, raw));
  }

  return result;
}

/**
 * Strictly validates a sensitivity matrix without silently mutating invalid data.
 */
export function validateSensitivityMatrix(
  matrix: SensitivityMatrix
): SensitivityMatrix {
  if (!matrix || typeof matrix !== "object") {
    throw new StressEngineError("Sensitivity matrix must be an object.");
  }

  const coeffKeys: Array<keyof SectorSensitivity> = [
    "crudePer10Pct",
    "ratePer50Bps",
    "inrPer1Pct",
    "globalPer10PctDrop",
  ];

  const clean = {} as SensitivityMatrix;
  for (const sector of SECTORS) {
    const row = matrix[sector];
    if (!row || typeof row !== "object") {
      throw new StressEngineError(
        `Sensitivity matrix is missing sector "${sector}".`
      );
    }
    const cleanRow = {} as SectorSensitivity;
    for (const key of coeffKeys) {
      const value = row[key];
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new StressEngineError(
          `Invalid coefficient ${sector}.${key}: expected a finite number.`
        );
      }
      if (
        value < MATRIX_COEFFICIENT_BOUNDS.min ||
        value > MATRIX_COEFFICIENT_BOUNDS.max
      ) {
        throw new StressEngineError(
          `Coefficient ${sector}.${key} (${value}) is outside bounds [${MATRIX_COEFFICIENT_BOUNDS.min}, ${MATRIX_COEFFICIENT_BOUNDS.max}].`
        );
      }
      cleanRow[key] = value;
    }
    clean[sector] = cleanRow;
  }

  return clean;
}

/**
 * Validates portfolio holdings strictly.
 */
export function validateHoldings(holdings: readonly Holding[]): Holding[] {
  if (!Array.isArray(holdings)) {
    throw new StressEngineError("Holdings must be an array.");
  }

  const seenIds = new Set<string>();
  const validated: Holding[] = [];

  for (let i = 0; i < holdings.length; i += 1) {
    const h = holdings[i];
    if (!h || typeof h !== "object") {
      throw new StressEngineError(`Holding at index ${i} is invalid.`);
    }
    if (typeof h.id !== "string" || h.id.trim().length === 0) {
      throw new StressEngineError(
        `Holding at index ${i} must have a non-empty string id.`
      );
    }
    if (seenIds.has(h.id)) {
      throw new StressEngineError(`Duplicate holding id "${h.id}".`);
    }
    seenIds.add(h.id);

    if (typeof h.name !== "string" || h.name.trim().length === 0) {
      throw new StressEngineError(
        `Holding "${h.id}" must have a non-empty name.`
      );
    }
    if (!isSector(h.sector)) {
      throw new StressEngineError(
        `Holding "${h.name}" has invalid sector "${String(h.sector)}".`
      );
    }
    if (
      typeof h.valueINR !== "number" ||
      !Number.isFinite(h.valueINR) ||
      h.valueINR <= 0
    ) {
      throw new StressEngineError(
        `Holding "${h.name}" value must be a positive finite number.`
      );
    }

    validated.push({
      id: h.id.trim(),
      name: h.name.trim(),
      sector: h.sector,
      valueINR: Math.round(h.valueINR),
      ...(h.isSynthetic ? { isSynthetic: true } : {}),
    });
  }

  // Re-check that rounding didn't collapse a tiny positive value to 0
  for (const h of validated) {
    if (h.valueINR <= 0) {
      throw new StressEngineError(
        `Holding "${h.name}" value must be at least ₹1.`
      );
    }
  }

  return validated;
}

/**
 * Single authoritative formula for per-holding percentage movement.
 *
 * pctChange =
 *   (factors.crudePct / 10) * sensitivity.crudePer10Pct
 *   + (factors.rateBps / 50) * sensitivity.ratePer50Bps
 *   + factors.inrWeaknessPct * sensitivity.inrPer1Pct
 *   - (factors.globalEquityShockPct / 10) * sensitivity.globalPer10PctDrop
 *
 * Final move is clamped to [-45%, +45%].
 */
export function calculateHoldingShock(
  factors: MacroShockFactors,
  sensitivity: SectorSensitivity
): {
  rawPct: number;
  clampedPct: number;
  wasClamped: boolean;
  contributions: FactorContributions;
} {
  const crudePct = (factors.crudePct / 10) * sensitivity.crudePer10Pct;
  const ratePct = (factors.rateBps / 50) * sensitivity.ratePer50Bps;
  const inrPct = factors.inrWeaknessPct * sensitivity.inrPer1Pct;
  // Explicit sign convention: globalPer10PctDrop is the sector move for a -10% global shock.
  const globalPct =
    -(factors.globalEquityShockPct / 10) * sensitivity.globalPer10PctDrop;

  const rawPct = crudePct + ratePct + inrPct + globalPct;
  if (!Number.isFinite(rawPct)) {
    throw new StressEngineError("Computed percentage shock is not finite.");
  }

  const clampedPct = Math.max(
    HOLDING_PCT_CLAMP.min,
    Math.min(HOLDING_PCT_CLAMP.max, rawPct)
  );

  return {
    rawPct,
    clampedPct,
    wasClamped: clampedPct !== rawPct,
    contributions: {
      crudePct,
      ratePct,
      inrPct,
      globalPct,
    },
  };
}

export function formatSectorList(sectors: readonly Sector[]): string {
  if (sectors.length === 0) return "None";
  if (sectors.length === 1) return sectors[0]!;
  if (sectors.length === 2) return `${sectors[0]} & ${sectors[1]}`;
  return `${sectors.slice(0, -1).join(", ")} & ${sectors[sectors.length - 1]}`;
}

/**
 * Computes tie-aware concentration metrics including all sectors tied at the
 * maximum weight, Top-2 combined weight, and Herfindahl-Hirschman Index (0–10,000).
 */
export function computeConcentration(
  sectorImpacts: readonly SectorImpact[]
): ConcentrationSummary {
  if (sectorImpacts.length === 0) {
    return {
      largestSector: null,
      largestSectors: [],
      largestSectorLabel: "None",
      largestSectorWeightPct: 0,
      topTwoWeightPct: 0,
      hhi: 0,
      hhiLevel: "Low",
    };
  }

  const byWeight = [...sectorImpacts].sort((a, b) => {
    if (b.weightPct !== a.weightPct) return b.weightPct - a.weightPct;
    return a.sector.localeCompare(b.sector);
  });

  const maxWeight = byWeight[0]!.weightPct;
  const largestSectors = byWeight
    .filter((s) => Math.abs(s.weightPct - maxWeight) < 1e-6)
    .map((s) => s.sector);

  const topTwoWeightPct =
    (byWeight[0]?.weightPct ?? 0) + (byWeight[1]?.weightPct ?? 0);

  const rawHhi = byWeight.reduce(
    (sum, s) => sum + s.weightPct * s.weightPct,
    0
  );
  const hhi = Math.min(10_000, Math.max(0, Math.round(rawHhi)));
  const hhiLevel: ConcentrationLevel =
    hhi >= 2500 ? "High" : hhi >= 1500 ? "Moderate" : "Low";

  return {
    largestSector: largestSectors[0] ?? null,
    largestSectors,
    largestSectorLabel: formatSectorList(largestSectors),
    largestSectorWeightPct: maxWeight,
    topTwoWeightPct,
    hhi,
    hhiLevel,
  };
}

/**
 * Pure deterministic portfolio stress-test engine.
 * Single source of truth for both client previews and server API recalculations.
 */
export function runStressTest(
  holdings: readonly Holding[],
  factors: MacroShockFactors,
  scenarioLabel = "Custom Scenario",
  matrix: SensitivityMatrix = DEFAULT_SENSITIVITY_MATRIX
): StressResult {
  const cleanHoldings = validateHoldings(holdings);
  const cleanFactors = normalizeFactors(factors);
  const cleanMatrix = validateSensitivityMatrix(matrix);
  const cleanLabel =
    typeof scenarioLabel === "string" && scenarioLabel.trim().length > 0
      ? scenarioLabel.trim().slice(0, 120)
      : "Custom Scenario";

  if (cleanHoldings.length === 0) {
    return {
      totalPortfolioINR: 0,
      postShockPortfolioINR: 0,
      totalChangeINR: 0,
      varianceINR: 0,
      netImpactPct: 0,
      drawdownPct: 0,
      grossLossINR: 0,
      cushionINR: 0,
      worstHolding: null,
      bestHolding: null,
      breakdown: [],
      sectorImpacts: [],
      largestSector: null,
      largestSectors: [],
      largestSectorLabel: "None",
      largestSectorWeightPct: 0,
      topTwoWeightPct: 0,
      hhi: 0,
      hhiLevel: "Low",
      factors: cleanFactors,
      scenarioLabel: cleanLabel,
    };
  }

  const totalPortfolioINR = cleanHoldings.reduce(
    (sum, h) => sum + h.valueINR,
    0
  );

  const breakdown: HoldingStressBreakdown[] = cleanHoldings.map((holding) => {
    const sensitivity = cleanMatrix[holding.sector];
    const shock = calculateHoldingShock(cleanFactors, sensitivity);
    const changeINR = Math.round(holding.valueINR * (shock.clampedPct / 100));
    const afterINR = holding.valueINR + changeINR;
    const weightPct = (holding.valueINR / totalPortfolioINR) * 100;

    return {
      id: holding.id,
      name: holding.name,
      sector: holding.sector,
      valueINR: holding.valueINR,
      rawPctChange: shock.rawPct,
      clampedPctChange: shock.clampedPct,
      wasClamped: shock.wasClamped,
      changeINR,
      afterINR,
      weightPct,
      contributions: shock.contributions,
      ...(holding.isSynthetic ? { isSynthetic: true } : {}),
    };
  });

  // Aggregate strictly from already-rounded holding-level Rupee changes
  const totalChangeINR = breakdown.reduce(
    (sum, item) => sum + item.changeINR,
    0
  );
  const grossLossINR = breakdown.reduce(
    (sum, item) => (item.changeINR < 0 ? sum + Math.abs(item.changeINR) : sum),
    0
  );
  const cushionINR = breakdown.reduce(
    (sum, item) => (item.changeINR > 0 ? sum + item.changeINR : sum),
    0
  );
  const postShockPortfolioINR = totalPortfolioINR + totalChangeINR;
  const netImpactPct = (totalChangeINR / totalPortfolioINR) * 100;
  const drawdownPct =
    totalChangeINR < 0
      ? (Math.abs(totalChangeINR) / totalPortfolioINR) * 100
      : 0;

  // Deterministic tie-breaking for worst and best holdings
  const sortedForWorst = [...breakdown].sort((a, b) => {
    if (a.changeINR !== b.changeINR) return a.changeINR - b.changeINR;
    if (a.clampedPctChange !== b.clampedPctChange) {
      return a.clampedPctChange - b.clampedPctChange;
    }
    return a.id.localeCompare(b.id);
  });

  const sortedForBest = [...breakdown].sort((a, b) => {
    if (a.changeINR !== b.changeINR) return b.changeINR - a.changeINR;
    if (a.clampedPctChange !== b.clampedPctChange) {
      return b.clampedPctChange - a.clampedPctChange;
    }
    return a.id.localeCompare(b.id);
  });

  const worstHolding = sortedForWorst[0] ?? null;
  const bestHolding = sortedForBest[0] ?? null;

  // Sector aggregation from rounded holding values
  const sectorMap = new Map<
    Sector,
    { beforeINR: number; changeINR: number }
  >();
  for (const item of breakdown) {
    const existing = sectorMap.get(item.sector) ?? {
      beforeINR: 0,
      changeINR: 0,
    };
    sectorMap.set(item.sector, {
      beforeINR: existing.beforeINR + item.valueINR,
      changeINR: existing.changeINR + item.changeINR,
    });
  }

  const sectorImpacts: SectorImpact[] = Array.from(sectorMap.entries())
    .map(([sector, agg]) => ({
      sector,
      beforeINR: agg.beforeINR,
      changeINR: agg.changeINR,
      afterINR: agg.beforeINR + agg.changeINR,
      pctChange: agg.beforeINR > 0 ? (agg.changeINR / agg.beforeINR) * 100 : 0,
      weightPct:
        totalPortfolioINR > 0 ? (agg.beforeINR / totalPortfolioINR) * 100 : 0,
    }))
    .sort((a, b) => {
      if (b.beforeINR !== a.beforeINR) return b.beforeINR - a.beforeINR;
      return a.sector.localeCompare(b.sector);
    });

  const concentration = computeConcentration(sectorImpacts);
  const varianceINR =
    totalChangeINR - breakdown.reduce((sum, item) => sum + item.changeINR, 0);

  return {
    totalPortfolioINR,
    postShockPortfolioINR,
    totalChangeINR,
    varianceINR,
    netImpactPct,
    drawdownPct,
    grossLossINR,
    cushionINR,
    worstHolding,
    bestHolding,
    breakdown,
    sectorImpacts,
    largestSector: concentration.largestSector,
    largestSectors: concentration.largestSectors,
    largestSectorLabel: concentration.largestSectorLabel,
    largestSectorWeightPct: concentration.largestSectorWeightPct,
    topTwoWeightPct: concentration.topTwoWeightPct,
    hhi: concentration.hhi,
    hhiLevel: concentration.hhiLevel,
    factors: cleanFactors,
    scenarioLabel: cleanLabel,
  };
}

/**
 * Deterministic hedge simulation.
 * suggestedShiftPct is a percentage of the CURRENT value of fromSector (not total portfolio).
 * Never mutates the original holdings array.
 */
export function simulateHedge(
  originalHoldings: readonly Holding[],
  hedge: HedgeIdea,
  factors: MacroShockFactors,
  scenarioLabel: string,
  matrix: SensitivityMatrix = DEFAULT_SENSITIVITY_MATRIX
): HedgeSimulationResult {
  if (hedge.fromSector === hedge.toSector) {
    return {
      ok: false,
      hedge,
      reason: "Source and destination sectors must be different.",
    };
  }

  if (
    !Number.isFinite(hedge.suggestedShiftPct) ||
    hedge.suggestedShiftPct <= 0 ||
    hedge.suggestedShiftPct > 50
  ) {
    return {
      ok: false,
      hedge,
      reason: "Suggested shift percentage must be between 0% and 50%.",
    };
  }

  const cleanHoldings = validateHoldings(originalHoldings);
  const originalResult = runStressTest(
    cleanHoldings,
    factors,
    scenarioLabel,
    matrix
  );

  // Clone holdings
  const cloned: Holding[] = cleanHoldings.map((h) => ({ ...h }));

  const sourceIndices: number[] = [];
  const destIndices: number[] = [];
  let sourceTotal = 0;
  let destTotal = 0;

  for (let i = 0; i < cloned.length; i += 1) {
    const h = cloned[i]!;
    if (h.sector === hedge.fromSector) {
      sourceIndices.push(i);
      sourceTotal += h.valueINR;
    } else if (h.sector === hedge.toSector) {
      destIndices.push(i);
      destTotal += h.valueINR;
    }
  }

  if (sourceIndices.length === 0 || sourceTotal <= 0) {
    return {
      ok: false,
      hedge,
      reason: `Cannot simulate hedge: no active holdings in ${hedge.fromSector}.`,
    };
  }

  const transferAmountINR = Math.round(
    sourceTotal * (hedge.suggestedShiftPct / 100)
  );

  if (transferAmountINR <= 0) {
    return {
      ok: false,
      hedge,
      reason: `Calculated transfer from ${hedge.fromSector} is below ₹1.`,
    };
  }

  if (transferAmountINR >= sourceTotal) {
    return {
      ok: false,
      hedge,
      reason: `Cannot transfer the entire ${hedge.fromSector} exposure in a partial hedge simulation.`,
    };
  }

  // Proportionally reduce source-sector holdings with exact remainder reconciliation
  let remainingToDeduct = transferAmountINR;
  const sourceByLargest = [...sourceIndices].sort(
    (a, b) => cloned[b]!.valueINR - cloned[a]!.valueINR
  );

  for (let idx = 0; idx < sourceByLargest.length; idx += 1) {
    const holdingIndex = sourceByLargest[idx]!;
    const holding = cloned[holdingIndex]!;
    const isLast = idx === sourceByLargest.length - 1;
    const rawCut = isLast
      ? remainingToDeduct
      : Math.round((holding.valueINR / sourceTotal) * transferAmountINR);
    const boundedCut = Math.max(
      0,
      Math.min(rawCut, holding.valueINR - 1, remainingToDeduct)
    );
    holding.valueINR -= boundedCut;
    remainingToDeduct -= boundedCut;
  }

  // If rounding left anything, drain 1+ from holdings with capacity
  if (remainingToDeduct > 0) {
    for (const holdingIndex of sourceByLargest) {
      if (remainingToDeduct <= 0) break;
      const holding = cloned[holdingIndex]!;
      const available = holding.valueINR - 1;
      const take = Math.min(available, remainingToDeduct);
      holding.valueINR -= take;
      remainingToDeduct -= take;
    }
  }

  const actualTransferred = transferAmountINR - remainingToDeduct;

  let createdSynthetic = false;
  if (destIndices.length > 0 && destTotal > 0) {
    let remainingToAdd = actualTransferred;
    const destByLargest = [...destIndices].sort(
      (a, b) => cloned[b]!.valueINR - cloned[a]!.valueINR
    );
    for (let idx = 0; idx < destByLargest.length; idx += 1) {
      const holdingIndex = destByLargest[idx]!;
      const holding = cloned[holdingIndex]!;
      const isLast = idx === destByLargest.length - 1;
      const add = isLast
        ? remainingToAdd
        : Math.round((holding.valueINR / destTotal) * actualTransferred);
      holding.valueINR += add;
      remainingToAdd -= add;
    }
  } else {
    createdSynthetic = true;
    const slug = hedge.toSector.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    let syntheticId = `synthetic-${slug}`;
    let counter = 1;
    const usedIds = new Set(cloned.map((h) => h.id));
    while (usedIds.has(syntheticId)) {
      counter += 1;
      syntheticId = `synthetic-${slug}-${counter}`;
    }
    cloned.push({
      id: syntheticId,
      name: `Simulated ${hedge.toSector} Allocation`,
      sector: hedge.toSector,
      valueINR: actualTransferred,
      isSynthetic: true,
    });
  }

  // Strict conservation invariant check
  const hedgedTotal = cloned.reduce((sum, h) => sum + h.valueINR, 0);
  if (hedgedTotal !== originalResult.totalPortfolioINR) {
    throw new StressEngineError(
      `Hedge simulation violated portfolio total invariant: ${hedgedTotal} !== ${originalResult.totalPortfolioINR}`
    );
  }

  const hedgedResult = runStressTest(cloned, factors, scenarioLabel, matrix);
  const netImpactDeltaINR =
    hedgedResult.totalChangeINR - originalResult.totalChangeINR;
  const drawdownDeltaPct =
    originalResult.drawdownPct - hedgedResult.drawdownPct;

  return {
    ok: true,
    hedge,
    fromSectorBeforeINR: sourceTotal,
    toSectorBeforeINR: destTotal,
    transferAmountINR: actualTransferred,
    createdSynthetic,
    hedgedHoldings: cloned,
    originalResult,
    hedgedResult,
    netImpactDeltaINR,
    drawdownDeltaPct,
    improved: netImpactDeltaINR > 0,
  };
}
