import { formatBps, formatINR, formatPct, formatSignedINR } from "./format";
import type {
  AIInsight,
  HedgeIdea,
  MacroShockFactors,
  ParseScenarioResponse,
  RiskLevel,
  Sector,
  StressResult,
} from "./types";

/**
 * Maps a deterministic heuristic risk score (1–100) to a risk tier.
 * This is a transparent rule-based heuristic, NOT a calibrated probability of loss.
 */
export function scoreToRiskLevel(score: number): RiskLevel {
  if (score <= 25) return "Low";
  if (score <= 50) return "Moderate";
  if (score <= 75) return "High";
  return "Severe";
}

/**
 * Computes a deterministic integer risk score from 1 to 100 based on:
 * - Net drawdown % (up to 45 pts)
 * - Gross loss % of total portfolio (up to 25 pts)
 * - Largest sector concentration % (up to 18 pts)
 * - Downside shock intensity / holding severity (up to 12 pts)
 */
export function computeHeuristicRiskScore(result: StressResult): number {
  if (result.totalPortfolioINR <= 0 || result.breakdown.length === 0) {
    return 1;
  }

  const grossLossRatioPct =
    (result.grossLossINR / result.totalPortfolioINR) * 100;
  const worstHoldingPctLoss = result.worstHolding
    ? Math.max(0, -result.worstHolding.clampedPctChange)
    : 0;

  const drawdownComponent = Math.min(45, (result.drawdownPct / 15) * 45);
  const grossLossComponent = Math.min(25, (grossLossRatioPct / 18) * 25);
  const concentrationComponent = Math.min(
    18,
    Math.max(0, (result.largestSectorWeightPct - 15) / 45) * 18
  );
  const tailComponent = Math.min(12, (worstHoldingPctLoss / 25) * 12);

  const raw = Math.round(
    drawdownComponent +
      grossLossComponent +
      concentrationComponent +
      tailComponent
  );

  return Math.max(1, Math.min(100, raw));
}

function buildFactorAttributionLine(result: StressResult): string {
  const { worstHolding } = result;
  if (!worstHolding) {
    return "No holdings are currently stressed.";
  }

  const terms = [
    { label: "Crude", value: worstHolding.contributions.crudePct },
    { label: "Global", value: worstHolding.contributions.globalPct },
    { label: "INR", value: worstHolding.contributions.inrPct },
    { label: "RBI", value: worstHolding.contributions.ratePct },
  ].sort((a, b) => a.value - b.value);

  const joined = terms
    .map((t) => `${t.label} ${formatPct(t.value, 2, true)}`)
    .join(", ");
  const clampNote = worstHolding.wasClamped
    ? ` (raw ${formatPct(worstHolding.rawPctChange, 2, true)} capped at ±45.00%)`
    : "";

  return `${joined} = ${formatPct(worstHolding.clampedPctChange, 2, true)}${clampNote}.`;
}

function pickBestDefensiveDestination(
  result: StressResult,
  fromSector: Sector
): { toSector: Sector; reason: string; tradeoff: string } {
  const weightMap = new Map<Sector, number>(
    result.sectorImpacts.map((s) => [s.sector, s.weightPct])
  );
  const { factors } = result;

  let baseOrder: Sector[] = ["Gold", "Debt", "Pharma", "FMCG"];
  if (factors.rateBps >= 25 && factors.globalEquityShockPct <= -3) {
    baseOrder = ["Gold", "Pharma", "FMCG", "Debt"];
  } else if (factors.rateBps <= 0 && factors.globalEquityShockPct <= -5) {
    baseOrder = ["Gold", "Debt", "Pharma", "FMCG"];
  } else if (factors.crudePct >= 20) {
    baseOrder = ["Gold", "Upstream Energy", "Pharma", "FMCG"];
  } else if (factors.inrWeaknessPct >= 2) {
    baseOrder = ["Pharma", "Gold", "IT", "FMCG"];
  }

  // Prefer defensive destinations currently <= 25% weight to avoid piling into concentrated sectors
  const underCap = baseOrder.filter(
    (s) => s !== fromSector && (weightMap.get(s) ?? 0) <= 25
  );
  const chosen =
    underCap[0] ?? baseOrder.find((s) => s !== fromSector) ?? "Gold";
  const existingWeight = weightMap.get(chosen) ?? 0;

  const metadata: Record<Sector, { reason: string; tradeoff: string }> = {
    Gold: {
      reason:
        "Hypothetical matrix treats Gold positively under global equity drawdowns, INR depreciation, and crude spikes.",
      tradeoff:
        "Zero dividend yield and can underperform sharply during equity rallies or real-rate spikes.",
    },
    Debt: {
      reason:
        "High-grade domestic debt acts as a hypothetical portfolio ballast during equity risk-off shocks.",
      tradeoff:
        "Duration remains sensitive if the RBI raises repo rates further.",
    },
    Pharma: {
      reason:
        "Export-linked Pharma carries lower assumed beta to global equity sell-offs and benefits from INR weakness.",
      tradeoff:
        "Exposed to regulatory, pricing, and currency-reversal risks if INR strengthens.",
    },
    FMCG: {
      reason:
        "Defensive domestic demand gives FMCG lower assumed sensitivity to global risk-off moves.",
      tradeoff:
        "Valuation compression during rate hikes and margin pressure when crude-linked inputs rise.",
    },
    "Upstream Energy": {
      reason:
        "Carries a positive hypothetical sensitivity to crude oil spikes (+3.50% per +10% crude move).",
      tradeoff:
        "Cyclical downside if crude oil corrects sharply or global equities sell off.",
    },
    "Downstream Energy": {
      reason: "Benefits if crude prices reverse downward.",
      tradeoff: "Adversely impacted when crude rises or INR weakens.",
    },
    IT: {
      reason:
        "Export revenues benefit hypothetically from rupee depreciation (+1.60% per +1% INR weakness).",
      tradeoff:
        "High negative sensitivity (-9.50%) to global equity and tech risk-off sell-offs.",
    },
    Banking: {
      reason:
        "Liquid domestic cyclical exposure for rebalancing away from niche risks.",
      tradeoff:
        "Vulnerable to global risk-off flows, inflation, and tighter liquidity.",
    },
    Auto: {
      reason: "Rebalances sector concentration away from the source sector.",
      tradeoff: "Rate- and crude-sensitive cyclical sector.",
    },
    Paints: {
      reason: "Rebalances exposure away from the source sector.",
      tradeoff: "Highly sensitive to crude oil input costs.",
    },
  };

  const base = metadata[chosen];
  const concNote =
    existingWeight > 25
      ? ` Note: ${chosen} is already above 25.00% (${formatPct(existingWeight, 2, false)}).`
      : "";

  return {
    toSector: chosen,
    reason: `${base.reason}${concNote}`,
    tradeoff: base.tradeoff,
  };
}

function buildRuleBasedHedges(result: StressResult): HedgeIdea[] {
  const activeSectors = result.sectorImpacts.filter((s) => s.beforeINR > 0);
  if (activeSectors.length === 0) {
    return [];
  }

  const byDamage = [...activeSectors].sort((a, b) => {
    if (a.changeINR !== b.changeINR) return a.changeINR - b.changeINR;
    return b.beforeINR - a.beforeINR;
  });

  const hedges: HedgeIdea[] = [];
  const usedPairs = new Set<string>();
  const weightMap = new Map<Sector, number>(
    activeSectors.map((s) => [s.sector, s.weightPct])
  );

  const tryAdd = (
    fromSector: Sector,
    toSector: Sector,
    shiftPct: number,
    title: string,
    rationale: string,
    tradeoff: string
  ) => {
    if (fromSector === toSector) return;
    const key = `${fromSector}->${toSector}`;
    if (usedPairs.has(key)) return;
    usedPairs.add(key);

    const sectorRow = activeSectors.find((s) => s.sector === fromSector);
    const amount = sectorRow
      ? Math.round(sectorRow.beforeINR * (shiftPct / 100))
      : 0;
    const totalPct =
      result.totalPortfolioINR > 0
        ? (amount / result.totalPortfolioINR) * 100
        : 0;

    hedges.push({
      title,
      action: `Shift ${shiftPct}% of ${fromSector} (${formatPct(totalPct, 2, false)} of total · ${formatINR(amount)}) toward ${toSector}`,
      suggestedShiftPct: shiftPct,
      fromSector,
      toSector,
      rationale,
      tradeoff,
    });
  };

  // Hedge 1: Worst-hit sector -> best defensive destination
  const primarySource = byDamage[0]!;
  const primaryDest = pickBestDefensiveDestination(result, primarySource.sector);
  tryAdd(
    primarySource.sector,
    primaryDest.toSector,
    15,
    `Buffer ${primarySource.sector} Drawdown`,
    `${primarySource.sector} contributes ${formatSignedINR(primarySource.changeINR)} (${formatPct(primarySource.pctChange, 2, true)}) under this scenario. ${primaryDest.reason}`,
    primaryDest.tradeoff
  );

  // Hedge 2: Second-worst sector -> distinct defensive/crude offset
  const secondSource =
    byDamage.find((s) => s.sector !== primarySource.sector) ??
    result.sectorImpacts[0]!;
  const secondDest =
    result.factors.crudePct >= 15 &&
    secondSource.sector !== "Upstream Energy" &&
    (weightMap.get("Upstream Energy") ?? 0) <= 25
      ? {
          toSector: "Upstream Energy" as Sector,
          reason:
            "Upstream energy producers hypothetically offset elevated crude oil shocks inside the model matrix.",
          tradeoff:
            "Can reverse sharply if crude prices pull back below baseline assumptions.",
        }
      : pickBestDefensiveDestination(
          {
            ...result,
            factors: {
              ...result.factors,
              globalEquityShockPct: -5,
            },
          },
          secondSource.sector
        );

  const pickAlt = (avoid: Sector, src: Sector): Sector => {
    const candidates: Sector[] = ["Pharma", "Debt", "FMCG", "Gold"];
    const clean = candidates.filter(
      (s) => s !== avoid && s !== src && (weightMap.get(s) ?? 0) <= 25
    );
    return clean[0] ?? candidates.find((s) => s !== src) ?? "Gold";
  };

  const resolvedSecondDest =
    secondDest.toSector === primaryDest.toSector
      ? pickAlt(primaryDest.toSector, secondSource.sector)
      : secondDest.toSector;

  tryAdd(
    secondSource.sector,
    resolvedSecondDest,
    10,
    `Diversify ${secondSource.sector} Exposure`,
    `${secondSource.sector} represents ${formatPct(secondSource.weightPct, 2, false)} of the portfolio (${formatINR(secondSource.beforeINR)}). Trimming 10% lowers single-sector shock correlation.`,
    secondDest.tradeoff
  );

  // Hedge 3: Trim a largest/tied-largest sector toward Debt or FMCG
  const thirdSource =
    result.largestSectors.find((s) => s !== secondSource.sector) ??
    result.largestSector ??
    primarySource.sector;
  const thirdDest: Sector =
    !usedPairs.has(`${thirdSource}->Debt`) &&
    thirdSource !== "Debt" &&
    (weightMap.get("Debt") ?? 0) <= 25
      ? "Debt"
      : thirdSource !== "FMCG" && (weightMap.get("FMCG") ?? 0) <= 25
        ? "FMCG"
        : "Gold";
  if (hedges.length < 3 && thirdSource !== thirdDest) {
    tryAdd(
      thirdSource,
      thirdDest,
      10,
      `Add ${thirdDest} Ballast`,
      `Trims ${thirdSource} weight (${formatPct(weightMap.get(thirdSource) ?? 0, 2, false)} of starting capital) and introduces lower-volatility ${thirdDest} exposure as an educational diversification concept.`,
      thirdDest === "Debt"
        ? "Bond prices lose value if the RBI raises repo rates further."
        : "Defensive consumer staples may lag during strong risk-on rallies."
    );
  }

  return hedges.slice(0, 3);
}

/**
 * Deterministic rule-based diagnostic fallback matching the exact AIInsight schema.
 * References exact computed Rupee values, tied concentration leaders, Top-2 weight,
 * HHI score, and 4-factor contribution sums formatted consistently to 2 decimals.
 */
export function buildFallbackInsight(result: StressResult): AIInsight {
  const riskScore = computeHeuristicRiskScore(result);
  const riskLevel = scoreToRiskLevel(riskScore);

  const worst = result.worstHolding;
  const best = result.bestHolding;
  const hasTie = result.largestSectors.length > 1;
  const leaderText = hasTie
    ? `${result.largestSectorLabel} (${formatPct(result.largestSectorWeightPct, 2, false)} each)`
    : `${result.largestSectorLabel} (${formatPct(result.largestSectorWeightPct, 2, false)})`;

  const executiveSummary =
    result.totalPortfolioINR <= 0
      ? "Add at least one NSE/BSE holding to compute hypothetical macro stress impacts. All results use deterministic offline assumptions."
      : `Under "${result.scenarioLabel}", the ${formatINR(result.totalPortfolioINR)} portfolio records a hypothetical net impact of ${formatSignedINR(result.totalChangeINR)} (${formatPct(result.netImpactPct, 2, true)}) with ${formatINR(result.grossLossINR)} in gross losses offset by ${formatINR(result.cushionINR)} in natural cushion. Heuristic risk score is ${riskScore}/100 (${riskLevel}) — an educational rule-based metric, not a forecast.`;

  const concentrationAlert =
    result.totalPortfolioINR <= 0
      ? "No sector exposure to evaluate."
      : result.largestSectorWeightPct >= 30 || result.hhi >= 2500
        ? `High concentration in ${leaderText}. Top-2 combined weight is ${formatPct(result.topTwoWeightPct, 2, false)} with an HHI diversity score of ${result.hhi.toLocaleString("en-IN")}/10,000 (${result.hhiLevel} concentration).`
        : `${leaderText} lead sector weights, with Top-2 combined exposure at ${formatPct(result.topTwoWeightPct, 2, false)} and HHI ${result.hhi.toLocaleString("en-IN")}/10,000 (${result.hhiLevel} concentration).`;

  const worstDriverExplanation = worst
    ? `${worst.name} (${worst.sector}) is the largest drag at ${formatSignedINR(worst.changeINR)} (${formatPct(worst.clampedPctChange, 2, true)}). Factors: ${buildFactorAttributionLine(result)}${best && best.changeINR > 0 ? ` ${best.name} provides the strongest cushion at ${formatSignedINR(best.changeINR)} (${formatPct(best.clampedPctChange, 2, true)}).` : ""}`
    : "No holdings are currently available to diagnose.";

  const hedges = buildRuleBasedHedges(result);

  return {
    riskLevel,
    riskScore,
    executiveSummary,
    concentrationAlert,
    worstDriverExplanation,
    hedges,
  };
}

/**
 * Deterministic keyword-based natural-language scenario parser for offline fallback.
 * Supports multiple simultaneous keyword groups without inventing facts.
 */
export function parseScenarioFallback(prompt: string): ParseScenarioResponse {
  const lower = prompt.toLowerCase();
  const factors: MacroShockFactors = {
    crudePct: 0,
    rateBps: 0,
    inrWeaknessPct: 0,
    globalEquityShockPct: 0,
  };
  const matchedKeywords: string[] = [];
  const notes: string[] = [];

  const pctMatchNear = (keywords: string[]): number | null => {
    for (const kw of keywords) {
      const regex = new RegExp(
        `${kw}[^\\d+-]{0,20}([+-]?\\d+(?:\\.\\d+)?)\\s*%`,
        "i"
      );
      const m = prompt.match(regex);
      if (m?.[1]) {
        const parsed = Number(m[1]);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
    return null;
  };

  const bpsMatch = prompt.match(/([+-]?\d{1,3})\s*(?:bps|basis points)/i);

  const crudeTerms = [
    "oil",
    "crude",
    "brent",
    "petroleum",
    "hormuz",
    "red sea",
    "war",
    "supply squeeze",
    "opec",
  ];
  const crudeHits = crudeTerms.filter((t) => lower.includes(t));
  if (crudeHits.length > 0) {
    matchedKeywords.push(...crudeHits);
    const explicit = pctMatchNear(["oil", "crude", "brent", "petroleum"]);
    const isDrop =
      lower.includes("oil drop") ||
      lower.includes("crude fall") ||
      lower.includes("oil crash") ||
      lower.includes("oil plunge");
    if (explicit !== null) {
      factors.crudePct = Math.max(
        -40,
        Math.min(60, isDrop ? -Math.abs(explicit) : explicit)
      );
    } else if (isDrop) {
      factors.crudePct = -20;
    } else if (
      lower.includes("hormuz") ||
      lower.includes("war") ||
      lower.includes("supply squeeze")
    ) {
      factors.crudePct = 35;
    } else {
      factors.crudePct = 20;
    }
    notes.push(
      `Crude oil ${formatPct(factors.crudePct, 2, true)} (inferred from: ${crudeHits.join(", ")})`
    );
  }

  const rateTerms = [
    "rbi",
    "rate",
    "repo",
    "inflation",
    "interest hike",
    "hawkish",
    "tighten",
  ];
  const rateHits = rateTerms.filter((t) => lower.includes(t));
  if (rateHits.length > 0) {
    matchedKeywords.push(...rateHits);
    const isCut =
      lower.includes("rate cut") ||
      lower.includes("easing") ||
      lower.includes("dovish") ||
      lower.includes("cuts rate");
    if (bpsMatch?.[1]) {
      const val = Number(bpsMatch[1]);
      factors.rateBps = Math.max(
        -150,
        Math.min(200, isCut ? -Math.abs(val) : val)
      );
    } else {
      factors.rateBps = isCut ? -50 : 50;
    }
    notes.push(
      `RBI repo rate ${formatBps(factors.rateBps)} (inferred from: ${rateHits.join(", ")})`
    );
  }

  const fxTerms = [
    "rupee",
    "inr",
    "dollar",
    "usd",
    "depreciation",
    "fx",
    "currency",
  ];
  const fxHits = fxTerms.filter((t) => lower.includes(t));
  if (fxHits.length > 0) {
    matchedKeywords.push(...fxHits);
    const explicitFx = pctMatchNear([
      "rupee",
      "inr",
      "usd",
      "dollar",
      "depreciat",
    ]);
    const isStronger =
      lower.includes("rupee strengthens") ||
      lower.includes("inr strengthens") ||
      lower.includes("rupee rises") ||
      lower.includes("appreciat");
    if (explicitFx !== null) {
      factors.inrWeaknessPct = Math.max(
        -5,
        Math.min(12, isStronger ? -Math.abs(explicitFx) : explicitFx)
      );
    } else {
      factors.inrWeaknessPct = isStronger ? -1.5 : 3;
    }
    notes.push(
      `USD/INR ${formatPct(factors.inrWeaknessPct, 2, true)} ${factors.inrWeaknessPct >= 0 ? "weaker INR" : "stronger INR"} (inferred from: ${fxHits.join(", ")})`
    );
  }

  const equityTerms = [
    "crash",
    "recession",
    "sell-off",
    "selloff",
    "global equities",
    "tech decline",
    "risk-off",
    "nasdaq",
    "s&p",
    "fed",
    "rally",
    "bull",
  ];
  const eqHits = equityTerms.filter((t) => lower.includes(t));
  if (eqHits.length > 0) {
    matchedKeywords.push(...eqHits);
    const explicitEq = pctMatchNear([
      "equit",
      "crash",
      "sell",
      "nasdaq",
      "tech",
      "rally",
    ]);
    const isRally = lower.includes("rally") || lower.includes("bull");
    if (explicitEq !== null) {
      factors.globalEquityShockPct = Math.max(
        -30,
        Math.min(15, isRally ? Math.abs(explicitEq) : -Math.abs(explicitEq))
      );
    } else if (isRally) {
      factors.globalEquityShockPct = 8;
    } else if (lower.includes("crash") || lower.includes("recession")) {
      factors.globalEquityShockPct = -15;
    } else {
      factors.globalEquityShockPct = -8;
    }
    notes.push(
      `Global equities ${formatPct(factors.globalEquityShockPct, 2, true)} (inferred from: ${eqHits.join(", ")})`
    );
  }

  const uniqueKeywords = Array.from(new Set(matchedKeywords));

  let scenarioLabel = "Custom Offline Scenario";
  if (notes.length > 0) {
    const cleanPrompt = prompt.trim().replace(/\s+/g, " ");
    scenarioLabel =
      cleanPrompt.length <= 52
        ? cleanPrompt
        : `${cleanPrompt.slice(0, 49).trimEnd()}...`;
  } else {
    notes.push(
      "No known macro keywords matched; factors were left at conservative 0 baselines. Adjust sliders directly or configure Gemini AI for richer parsing."
    );
  }

  return {
    source: "fallback",
    scenarioLabel,
    factors,
    assumptionsSummary: `Offline keyword assumptions (hypothetical only, not a real-world forecast): ${notes.join("; ")}.`,
    matchedKeywords: uniqueKeywords,
  };
}
