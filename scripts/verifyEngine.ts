import assert from "node:assert/strict";
import {
  DEFAULT_FACTORS,
  DEFAULT_PORTFOLIO,
  PRESET_SCENARIOS,
} from "../lib/scenarios";
import {
  DEFAULT_SENSITIVITY_MATRIX,
  STRESS_CYCLE_MATRIX,
  StressEngineError,
  calculateHoldingShock,
  cloneSensitivityMatrix,
  runStressTest,
  simulateHedge,
} from "../lib/stressEngine";
import {
  buildFallbackInsight,
  parseScenarioFallback,
} from "../lib/fallback";
import {
  stressTestRequestSchema,
  validateAIInsightForPortfolio,
} from "../lib/validation";
import {
  exportAuditReportToCsv,
  exportPortfolioToCsv,
  importPortfolioFromCsv,
} from "../lib/csv";
import {
  formatPct,
  formatSignedINR,
  roundHalfAway,
} from "../lib/format";
import {
  INDIAN_ASSETS,
  STARTER_PORTFOLIOS,
  lookupIndianAsset,
  searchIndianAssets,
} from "../lib/indianAssets";
import { InMemoryRateLimiter } from "../lib/rateLimit";
import { decodeShareState, encodeShareState } from "../lib/shareLink";
import { SECTORS, type Holding, type Sector } from "../lib/types";

let passed = 0;

function test(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// Test 1 — Exact Rupee Arithmetic across all five presets
test("Test 1: Exact Rupee arithmetic invariants across all presets", () => {
  for (const preset of PRESET_SCENARIOS) {
    const result = runStressTest(
      DEFAULT_PORTFOLIO,
      preset.factors,
      preset.label
    );

    const sumChange = result.breakdown.reduce((sum, x) => sum + x.changeINR, 0);
    assert.equal(
      sumChange,
      result.totalChangeINR,
      `${preset.id}: sum(breakdown.changeINR) must equal totalChangeINR`
    );

    assert.equal(
      result.postShockPortfolioINR,
      result.totalPortfolioINR + result.totalChangeINR,
      `${preset.id}: postShockPortfolioINR must equal totalPortfolioINR + totalChangeINR`
    );

    assert.equal(
      result.totalChangeINR,
      result.cushionINR - result.grossLossINR,
      `${preset.id}: totalChangeINR must equal cushionINR - grossLossINR`
    );

    // Sector aggregates must also reconcile exactly
    const sectorBeforeSum = result.sectorImpacts.reduce(
      (sum, s) => sum + s.beforeINR,
      0
    );
    const sectorChangeSum = result.sectorImpacts.reduce(
      (sum, s) => sum + s.changeINR,
      0
    );
    assert.equal(
      sectorBeforeSum,
      result.totalPortfolioINR,
      `${preset.id}: sector before sum must match total portfolio`
    );
    assert.equal(
      sectorChangeSum,
      result.totalChangeINR,
      `${preset.id}: sector change sum must match totalChangeINR`
    );

    // Drawdown invariant
    if (result.totalChangeINR >= 0) {
      assert.equal(result.drawdownPct, 0);
    } else {
      assert.ok(result.drawdownPct > 0);
    }
  }
});

// Test 2 — INR Depreciation on all-IT portfolio
test("Test 2: INR depreciation (+3%) lifts an all-IT portfolio", () => {
  const itOnly: Holding[] = [
    { id: "it-1", name: "TCS", sector: "IT", valueINR: 500000 },
  ];
  const result = runStressTest(itOnly, {
    crudePct: 0,
    rateBps: 0,
    inrWeaknessPct: 3,
    globalEquityShockPct: 0,
  });
  assert.ok(
    result.totalChangeINR > 0,
    `Expected positive impact, got ${result.totalChangeINR}`
  );
  // 3 * 1.6% = +4.8% of 5,00,000 = +24,000
  assert.equal(result.totalChangeINR, 24000);
});

// Test 3 — Crude Oil Direction (+25% isolated)
test("Test 3: Isolated +25% crude shock directions", () => {
  const energyHoldings: Holding[] = [
    { id: "up-1", name: "ONGC", sector: "Upstream Energy", valueINR: 100000 },
    {
      id: "dn-1",
      name: "BPCL",
      sector: "Downstream Energy",
      valueINR: 100000,
    },
    { id: "pt-1", name: "Asian Paints", sector: "Paints", valueINR: 100000 },
  ];
  const result = runStressTest(energyHoldings, {
    crudePct: 25,
    rateBps: 0,
    inrWeaknessPct: 0,
    globalEquityShockPct: 0,
  });

  const up = result.breakdown.find((x) => x.id === "up-1")!;
  const dn = result.breakdown.find((x) => x.id === "dn-1")!;
  const pt = result.breakdown.find((x) => x.id === "pt-1")!;

  assert.ok(up.changeINR > 0, "Upstream Energy must rise on +25% crude");
  assert.ok(dn.changeINR < 0, "Downstream Energy must fall on +25% crude");
  assert.ok(pt.changeINR < 0, "Paints must fall on +25% crude");
  assert.equal(up.changeINR, 8750);
  assert.equal(dn.changeINR, -8000);
  assert.equal(pt.changeINR, -9500);
});

// Test 4 — Global Equity Sell-Off & Rally Sign Convention
test("Test 4: Global equity sell-off (-15%) and rally (+10%) sign convention", () => {
  const holdings: Holding[] = [
    { id: "g-1", name: "GoldBees", sector: "Gold", valueINR: 100000 },
    { id: "i-1", name: "Infosys", sector: "IT", valueINR: 100000 },
  ];

  // -10% benchmark exact check
  const drop10 = runStressTest(holdings, {
    crudePct: 0,
    rateBps: 0,
    inrWeaknessPct: 0,
    globalEquityShockPct: -10,
  });
  assert.equal(drop10.breakdown.find((x) => x.id === "g-1")!.changeINR, 3000);
  assert.equal(drop10.breakdown.find((x) => x.id === "i-1")!.changeINR, -9500);

  // -15% sell-off
  const sellOff = runStressTest(holdings, {
    crudePct: 0,
    rateBps: 0,
    inrWeaknessPct: 0,
    globalEquityShockPct: -15,
  });
  assert.ok(sellOff.breakdown.find((x) => x.id === "g-1")!.changeINR > 0);
  assert.ok(sellOff.breakdown.find((x) => x.id === "i-1")!.changeINR < 0);

  // +10% rally reverses direction
  const rally = runStressTest(holdings, {
    crudePct: 0,
    rateBps: 0,
    inrWeaknessPct: 0,
    globalEquityShockPct: 10,
  });
  assert.equal(rally.breakdown.find((x) => x.id === "g-1")!.changeINR, -3000);
  assert.equal(rally.breakdown.find((x) => x.id === "i-1")!.changeINR, 9500);
});

// Test 5 — Edge Cases & Validation
test("Test 5: Rejects invalid holdings, non-finite values, invalid sectors, and clamps extremes", () => {
  // Zero holding value
  assert.throws(
    () =>
      runStressTest(
        [{ id: "1", name: "Zero", sector: "IT", valueINR: 0 }],
        DEFAULT_FACTORS
      ),
    StressEngineError
  );

  // Negative holding value
  assert.throws(
    () =>
      runStressTest(
        [{ id: "1", name: "Neg", sector: "IT", valueINR: -5000 }],
        DEFAULT_FACTORS
      ),
    StressEngineError
  );

  // NaN / Infinity holdings
  assert.throws(
    () =>
      runStressTest(
        [{ id: "1", name: "NaN", sector: "IT", valueINR: Number.NaN }],
        DEFAULT_FACTORS
      ),
    StressEngineError
  );
  assert.throws(
    () =>
      runStressTest(
        [
          {
            id: "1",
            name: "Inf",
            sector: "IT",
            valueINR: Number.POSITIVE_INFINITY,
          },
        ],
        DEFAULT_FACTORS
      ),
    StressEngineError
  );

  // Invalid sector
  assert.throws(
    () =>
      runStressTest(
        [
          {
            id: "1",
            name: "Bad",
            sector: "Crypto" as Sector,
            valueINR: 10000,
          },
        ],
        DEFAULT_FACTORS
      ),
    StressEngineError
  );

  // Non-finite macro factor
  assert.throws(
    () =>
      runStressTest(DEFAULT_PORTFOLIO, {
        ...DEFAULT_FACTORS,
        crudePct: Number.NaN,
      }),
    StressEngineError
  );

  // API Zod schema strictly rejects out-of-range factors
  const outOfRangeCheck = stressTestRequestSchema.safeParse({
    holdings: DEFAULT_PORTFOLIO,
    factors: { ...DEFAULT_FACTORS, crudePct: 999 },
    scenarioLabel: "Too extreme",
  });
  assert.equal(outOfRangeCheck.success, false);

  // Engine safely clamps extreme finite factors to FACTOR_BOUNDS
  const clampedFactorResult = runStressTest(DEFAULT_PORTFOLIO, {
    crudePct: 999,
    rateBps: 999,
    inrWeaknessPct: 999,
    globalEquityShockPct: -999,
  });
  assert.equal(clampedFactorResult.factors.crudePct, 60);
  assert.equal(clampedFactorResult.factors.rateBps, 200);
  assert.equal(clampedFactorResult.factors.inrWeaknessPct, 12);
  assert.equal(clampedFactorResult.factors.globalEquityShockPct, -30);

  // Holding movement clamping to [-45%, +45%]
  for (const item of clampedFactorResult.breakdown) {
    assert.ok(
      item.clampedPctChange >= -45 && item.clampedPctChange <= 45,
      `${item.name} exceeded [-45%, +45%]: ${item.clampedPctChange}`
    );
  }

  const extremePos = calculateHoldingShock(
    { crudePct: 60, rateBps: -150, inrWeaknessPct: 12, globalEquityShockPct: -30 },
    { crudePer10Pct: 20, ratePer50Bps: -20, inrPer1Pct: 20, globalPer10PctDrop: 20 }
  );
  assert.equal(extremePos.clampedPct, 45);
  assert.equal(extremePos.wasClamped, true);

  // Empty holdings return clean zeroed output
  const emptyRes = runStressTest([], DEFAULT_FACTORS, "Empty");
  assert.equal(emptyRes.totalPortfolioINR, 0);
  assert.equal(emptyRes.postShockPortfolioINR, 0);
  assert.equal(emptyRes.totalChangeINR, 0);
  assert.equal(emptyRes.worstHolding, null);
  assert.equal(emptyRes.bestHolding, null);
  assert.equal(emptyRes.largestSector, null);
  assert.equal(Number.isNaN(emptyRes.netImpactPct), false);

  // Invalid custom matrix rejected cleanly with StressEngineError
  const badMatrix = cloneSensitivityMatrix(DEFAULT_SENSITIVITY_MATRIX);
  badMatrix.IT.crudePer10Pct = Number.NaN;
  assert.throws(
    () => runStressTest(DEFAULT_PORTFOLIO, DEFAULT_FACTORS, "Bad", badMatrix),
    StressEngineError
  );
});

// Additional test — Multiple holdings in same sector + tie-breaking + zero/positive/negative scenarios
test("Additional: Multi-holding sector aggregation, all-positive, all-negative, zero-impact", () => {
  const sameSector: Holding[] = [
    { id: "b1", name: "HDFC Bank", sector: "Banking", valueINR: 200001 },
    { id: "b2", name: "ICICI Bank", sector: "Banking", valueINR: 150003 },
    { id: "b3", name: "Kotak Bank", sector: "Banking", valueINR: 100001 },
  ];
  const zeroRes = runStressTest(sameSector, DEFAULT_FACTORS, "Zero");
  assert.equal(zeroRes.totalChangeINR, 0);
  assert.equal(zeroRes.grossLossINR, 0);
  assert.equal(zeroRes.cushionINR, 0);
  assert.equal(zeroRes.drawdownPct, 0);
  assert.equal(zeroRes.largestSector, "Banking");
  assert.equal(zeroRes.largestSectorWeightPct, 100);
  assert.equal(zeroRes.worstHolding?.id, "b1"); // deterministic tie-break by id

  // Positive only
  const posRes = runStressTest(
    [{ id: "g1", name: "GoldBees", sector: "Gold", valueINR: 100000 }],
    { crudePct: 25, rateBps: 0, inrWeaknessPct: 3, globalEquityShockPct: -10 }
  );
  assert.ok(posRes.totalChangeINR > 0);
  assert.equal(posRes.grossLossINR, 0);
  assert.equal(posRes.cushionINR, posRes.totalChangeINR);
  assert.equal(posRes.drawdownPct, 0);

  // Negative only
  const negRes = runStressTest(sameSector, {
    crudePct: 25,
    rateBps: 50,
    inrWeaknessPct: 3,
    globalEquityShockPct: -10,
  });
  assert.ok(negRes.totalChangeINR < 0);
  assert.equal(negRes.cushionINR, 0);
  assert.equal(negRes.grossLossINR, Math.abs(negRes.totalChangeINR));
});

// Additional test — Hedge simulation conservation & synthetic allocation
test("Additional: Hedge simulation preserves total portfolio value and creates synthetic holdings", () => {
  const redSea = PRESET_SCENARIOS[4]!;
  // Debt is not in DEFAULT_PORTFOLIO -> should create synthetic Debt allocation
  const simSynthetic = simulateHedge(
    DEFAULT_PORTFOLIO,
    {
      title: "Shift Paints to Debt",
      action: "Shift 15% of Paints to Debt",
      suggestedShiftPct: 15,
      fromSector: "Paints",
      toSector: "Debt",
      rationale: "Reduces crude sensitivity under hypothetical assumptions.",
      tradeoff: "Duration exposure during rate hikes.",
    },
    redSea.factors,
    redSea.label
  );

  assert.equal(simSynthetic.ok, true);
  if (simSynthetic.ok) {
    assert.equal(simSynthetic.transferAmountINR, 30000); // 15% of ₹2,00,000
    assert.equal(simSynthetic.createdSynthetic, true);
    assert.equal(
      simSynthetic.hedgedResult.totalPortfolioINR,
      simSynthetic.originalResult.totalPortfolioINR
    );
    assert.ok(
      simSynthetic.hedgedHoldings.some(
        (h) => h.isSynthetic && h.sector === "Debt" && h.valueINR === 30000
      )
    );
    // Original portfolio must remain untouched
    assert.equal(
      DEFAULT_PORTFOLIO.find((h) => h.id === "holding-asian-paints")!.valueINR,
      200000
    );
  }

  // Existing destination sector (Gold) should NOT create synthetic holding
  const simExisting = simulateHedge(
    DEFAULT_PORTFOLIO,
    {
      title: "Shift Banking to Gold",
      action: "Shift 10% of Banking to Gold",
      suggestedShiftPct: 10,
      fromSector: "Banking",
      toSector: "Gold",
      rationale: "Shifts ₹30,000 from Banking into Gold.",
      tradeoff: "No dividend yield.",
    },
    redSea.factors,
    redSea.label
  );
  assert.equal(simExisting.ok, true);
  if (simExisting.ok) {
    assert.equal(simExisting.transferAmountINR, 30000);
    assert.equal(simExisting.createdSynthetic, false);
    assert.equal(
      simExisting.hedgedResult.totalPortfolioINR,
      simExisting.originalResult.totalPortfolioINR
    );
    assert.equal(simExisting.improved, true);
  }

  // Missing source sector must fail gracefully
  const simMissing = simulateHedge(
    DEFAULT_PORTFOLIO,
    {
      title: "Shift Pharma to Gold",
      action: "Shift 10% of Pharma to Gold",
      suggestedShiftPct: 10,
      fromSector: "Pharma",
      toSector: "Gold",
      rationale: "Invalid source test.",
      tradeoff: "None.",
    },
    redSea.factors,
    redSea.label
  );
  assert.equal(simMissing.ok, false);
});

// Additional test — Fallback diagnostics conform to AIInsight Zod schema
test("Additional: Rule-based fallback conforms strictly to AIInsight schema", () => {
  const existingSectors = new Set<Sector>(
    DEFAULT_PORTFOLIO.map((h) => h.sector)
  );
  for (const preset of PRESET_SCENARIOS) {
    const mathResult = runStressTest(
      DEFAULT_PORTFOLIO,
      preset.factors,
      preset.label
    );
    const insight = buildFallbackInsight(mathResult);
    const check = validateAIInsightForPortfolio(insight, existingSectors);
    assert.equal(
      check.success,
      true,
      `Fallback failed schema for ${preset.id}: ${check.success ? "" : check.error.message}`
    );
  }
});

// Additional test — Multi-keyword offline scenario parser
test("Additional: Offline scenario parser matches multiple simultaneous macro keywords", () => {
  const parsed = parseScenarioFallback(
    "Strait of Hormuz war spikes crude oil 35%, RBI hikes repo 50 bps, rupee weakens 3%, global equities crash"
  );
  assert.equal(parsed.source, "fallback");
  assert.equal(parsed.factors.crudePct, 35);
  assert.equal(parsed.factors.rateBps, 50);
  assert.equal(parsed.factors.inrWeaknessPct, 3);
  assert.ok(parsed.factors.globalEquityShockPct < 0);
  assert.ok(parsed.matchedKeywords && parsed.matchedKeywords.length >= 4);
});

// Additional test — CSV export/import roundtrip & formula injection protection
test("Additional: CSV export/import neutralizes formula injection", () => {
  const evil: Holding[] = [
    { id: "e1", name: "=SUM(A1:A2)", sector: "IT", valueINR: 100000 },
    { id: "e2", name: "HDFC, Bank", sector: "Banking", valueINR: 200000 },
  ];
  const csv = exportPortfolioToCsv(evil);
  assert.ok(csv.includes("'=SUM(A1:A2)"), "Formula prefix must be neutralized");
  assert.ok(csv.includes('"HDFC, Bank"'), "Comma in name must be quoted");

  const reimported = importPortfolioFromCsv(csv);
  assert.equal(reimported.ok, true);
  if (reimported.ok) {
    assert.equal(reimported.holdings.length, 2);
    assert.equal(reimported.holdings[1]!.name, "HDFC, Bank");
    assert.equal(reimported.holdings[0]!.valueINR, 100000);
    assert.ok(!reimported.holdings[0]!.name.startsWith("="));
  }

  const badCsv = importPortfolioFromCsv("Name,Sector,ValueINR\nTest,IT,=1+1");
  assert.equal(badCsv.ok, false);
});

// Additional test — Factor attribution sum matches rawPctChange exactly
test("Additional: Factor attribution contributions reconcile to rawPctChange", () => {
  for (const preset of PRESET_SCENARIOS) {
    const res = runStressTest(DEFAULT_PORTFOLIO, preset.factors, preset.label);
    for (const row of res.breakdown) {
      const sum =
        row.contributions.crudePct +
        row.contributions.ratePct +
        row.contributions.inrPct +
        row.contributions.globalPct;
      assert.ok(
        Math.abs(sum - row.rawPctChange) < 1e-9,
        `${preset.id} / ${row.name}: contribution sum ${sum} !== rawPctChange ${row.rawPctChange}`
      );
    }
  }
});

// Additional test — Audit CSV export neutralizes formulas and reconciles totals
test("Additional: Audit CSV export neutralizes formulas and includes exact totals", () => {
  const holdings: Holding[] = [
    { id: "a1", name: "=HYPERLINK(\"http://evil\")", sector: "IT", valueINR: 250000 },
    { id: "a2", name: "Nippon GoldBees", sector: "Gold", valueINR: 150000 },
  ];
  const res = runStressTest(holdings, PRESET_SCENARIOS[4]!.factors, "=FormulaScenario");
  const csv = exportAuditReportToCsv(res);
  assert.ok(csv.includes("'=FormulaScenario"), "Scenario formula prefix must be neutralized");
  assert.ok(csv.includes("'=HYPERLINK"), "Holding formula prefix must be neutralized");
  assert.ok(csv.includes(`TOTAL PORTFOLIO,All,${res.totalPortfolioINR},100.00`));
  assert.ok(csv.includes(`,${res.totalChangeINR},${res.postShockPortfolioINR},`));
});

// Additional test — Sliding-window rate limiter enforces maxRequests & resets after window
test("Additional: InMemoryRateLimiter blocks excess traffic and resets after window", () => {
  const limiter = new InMemoryRateLimiter({ maxRequests: 2, windowMs: 1000 });
  assert.equal(limiter.check("ip-1", 1000).allowed, true);
  assert.equal(limiter.check("ip-1", 1100).allowed, true);
  const blocked = limiter.check("ip-1", 1200);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
  // Different IP is independent
  assert.equal(limiter.check("ip-2", 1200).allowed, true);
  // After window expires, IP is allowed again
  assert.equal(limiter.check("ip-1", 2200).allowed, true);
});

// Audit test — Decimal-safe rounding & formatting
test("Audit: roundHalfAway, formatPct (2 decimals), and formatSignedINR(0)", () => {
  assert.equal(roundHalfAway(-7.45, 1), -7.5);
  assert.equal(roundHalfAway(7.45, 1), 7.5);
  assert.equal(roundHalfAway(12.065, 2), 12.07);
  assert.equal(roundHalfAway(-12.065, 2), -12.07);
  assert.equal(roundHalfAway(-0.001, 2), 0);
  assert.equal(formatPct(-7.45, 2), "-7.45%");
  assert.equal(formatPct(0, 2), "0.00%");
  assert.equal(formatPct(3.5, 2, false), "3.50%");
  assert.equal(formatSignedINR(0), "₹0");
  assert.equal(formatSignedINR(7000), "+₹7,000");
  assert.equal(formatSignedINR(-74500), "-₹74,500");
});

// Audit test — Exact ₹0 variance across randomized holdings (seeded LCG)
test("Audit: Exact ₹0 variance across 25 randomized portfolios", () => {
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let trial = 0; trial < 25; trial += 1) {
    const count = 1 + Math.floor(rand() * 12);
    const portfolio: Holding[] = [];
    for (let i = 0; i < count; i += 1) {
      portfolio.push({
        id: `r-${trial}-${i}`,
        name: `Asset ${i + 1}`,
        sector: SECTORS[Math.floor(rand() * SECTORS.length)]!,
        valueINR: Math.max(1000, Math.round(rand() * 500000)),
      });
    }
    const factors = {
      crudePct: Math.round((rand() * 100 - 40) * 10) / 10,
      rateBps: Math.round(rand() * 350 - 150),
      inrWeaknessPct: Math.round((rand() * 17 - 5) * 100) / 100,
      globalEquityShockPct: Math.round((rand() * 45 - 30) * 10) / 10,
    };
    const res = runStressTest(portfolio, factors, `Random-${trial}`);
    const sumBreakdown = res.breakdown.reduce((s, r) => s + r.changeINR, 0);
    assert.equal(res.varianceINR, 0);
    assert.equal(res.totalChangeINR, sumBreakdown);
    assert.equal(res.postShockPortfolioINR, res.totalPortfolioINR + res.totalChangeINR);
    assert.equal(res.totalChangeINR, res.cushionINR - res.grossLossINR);
  }
});

// Audit test — Tied max-sector concentration detection, Top-2, and HHI
test("Audit: Detects tied max-sector leaders (Banking & IT at 30.00% each)", () => {
  const res = runStressTest(
    DEFAULT_PORTFOLIO,
    PRESET_SCENARIOS[0]!.factors,
    PRESET_SCENARIOS[0]!.label
  );
  assert.deepEqual(res.largestSectors, ["Banking", "IT"]);
  assert.equal(res.largestSectorLabel, "Banking & IT");
  assert.equal(res.largestSectorWeightPct, 30);
  assert.equal(res.topTwoWeightPct, 60);
  // 30^2 + 30^2 + 20^2 + 10^2 + 10^2 = 900+900+400+100+100 = 2400
  assert.equal(res.hhi, 2400);
  assert.equal(res.hhiLevel, "Moderate");

  const insight = buildFallbackInsight(res);
  assert.ok(
    insight.concentrationAlert.includes("Banking & IT"),
    `Expected tied alert, got: ${insight.concentrationAlert}`
  );
  assert.ok(
    !insight.worstDriverExplanation.includes("capped"),
    "Unclamped holding must not mention ±45% clamping"
  );
  assert.ok(
    insight.worstDriverExplanation.includes("Crude") &&
      insight.worstDriverExplanation.includes("Global") &&
      insight.worstDriverExplanation.includes("INR") &&
      insight.worstDriverExplanation.includes("RBI"),
    "Worst driver must list all 4 inline factor contributions"
  );
});

// Audit test — CSV =CMD(...) neutralization while keeping negative numbers numeric
test("Audit: CSV export neutralizes =CMD(...) and keeps negative numbers numeric", () => {
  const crafted: Holding[] = [
    { id: "c1", name: '=CMD|\' /C calc\'!A0', sector: "Paints", valueINR: 200000 },
    { id: "c2", name: "Gold", sector: "Gold", valueINR: 100000 },
  ];
  const res = runStressTest(crafted, PRESET_SCENARIOS[0]!.factors, "Crude Test");
  const csv = exportAuditReportToCsv(res);
  assert.ok(csv.includes("'=CMD|"), "Crafted formula cell must be prefixed with '");
  // Numeric columns for Paints (-16.35%, -32700) must remain unquoted raw numbers
  assert.ok(csv.includes(",-16.35,"), "Negative shock % must remain numeric");
  assert.ok(csv.includes(",-32700,"), "Negative Rupee impact must remain numeric");
});

// Audit test — Shareable link round-trip & malformed rejection
test("Audit: Share link encodes/decodes valid state and rejects invalid payloads", () => {
  const encoded = encodeShareState({
    holdings: DEFAULT_PORTFOLIO,
    factors: PRESET_SCENARIOS[4]!.factors,
    scenarioLabel: PRESET_SCENARIOS[4]!.label,
  });
  assert.ok(encoded && encoded.length > 10);
  const decoded = decodeShareState(encoded);
  assert.ok(decoded !== null);
  assert.equal(decoded.holdings.length, 5);
  assert.equal(decoded.factors.crudePct, 35);
  assert.equal(decodeShareState("not-valid-base64!!!"), null);
  assert.equal(decodeShareState("a".repeat(5000)), null);
});

// UX Upgrade tests — Rounding values, non-contradictory HHI wording, Indian assets dictionary
test("UX Upgrade: Half-away rounding values, HHI wording, and hedge action format", () => {
  assert.equal(formatPct(-7.45, 2), "-7.45%");
  assert.equal(formatPct(3.865, 2, false), "3.87%");
  assert.equal(formatPct(12.065, 2, false), "12.07%");
  assert.equal(formatSignedINR(0), "₹0");

  const res = runStressTest(
    DEFAULT_PORTFOLIO,
    PRESET_SCENARIOS[0]!.factors,
    PRESET_SCENARIOS[0]!.label
  );
  const insight = buildFallbackInsight(res);
  assert.ok(
    insight.concentrationAlert.includes(
      "Elevated single-sector weight in Banking & IT (30.00% each)"
    ),
    `Unexpected concentration alert: ${insight.concentrationAlert}`
  );
  assert.ok(
    insight.concentrationAlert.includes("2,400/10,000 (Moderate)"),
    `Expected comma-formatted HHI concentration: ${insight.concentrationAlert}`
  );
  assert.ok(
    !insight.concentrationAlert.toLowerCase().includes("diversity"),
    "Must not call HHI a diversity score"
  );
  assert.ok(
    !insight.concentrationAlert.includes("High concentration"),
    "Must not contradict Moderate HHI band with High concentration"
  );
  assert.ok(
    insight.hedges[0]!.action.includes("Move ₹") &&
      insight.hedges[0]!.action.includes("→") &&
      insight.hedges[0]!.action.includes("of total portfolio"),
    `Unexpected hedge action format: ${insight.hedges[0]!.action}`
  );
});

test("UX Upgrade: Indian asset autocomplete maps major stocks & Upstream/Downstream Energy", () => {
  assert.ok(
    INDIAN_ASSETS.length >= 60,
    `Expected 60+ assets, got ${INDIAN_ASSETS.length}`
  );
  assert.equal(lookupIndianAsset("HDFC Bank")?.sector, "Banking");
  assert.equal(lookupIndianAsset("Reliance")?.sector, "Upstream Energy");
  assert.equal(lookupIndianAsset("ONGC")?.sector, "Upstream Energy");
  assert.equal(lookupIndianAsset("BPCL")?.sector, "Downstream Energy");
  assert.equal(lookupIndianAsset("Asian Paints")?.sector, "Paints");
  assert.equal(lookupIndianAsset("GoldBees")?.sector, "Gold");
  assert.ok(searchIndianAssets("gold").some((a) => a.sector === "Gold"));
  assert.equal(STARTER_PORTFOLIOS.length, 3);
  for (const starter of STARTER_PORTFOLIOS) {
    const sum = starter.holdings.reduce((s, h) => s + h.valueINR, 0);
    assert.equal(sum, 1_000_000, `${starter.label} must sum to ₹10,00,000`);
  }
  // Proxy assets carry explicit disclaimer notes
  assert.ok(lookupIndianAsset("NIFTYBEES")?.note?.includes("proxy"));
  assert.ok(lookupIndianAsset("Reliance")?.note?.includes("proxy"));
});

test("Audit Fixes: Custom matrix diff round-trips via Share Link and Stress-Cycle preset validates", () => {
  const custom = cloneSensitivityMatrix(STRESS_CYCLE_MATRIX);
  custom.IT.crudePer10Pct = -1.5;
  const encoded = encodeShareState({
    holdings: DEFAULT_PORTFOLIO,
    factors: PRESET_SCENARIOS[0]!.factors,
    scenarioLabel: PRESET_SCENARIOS[0]!.label,
    customMatrix: custom,
  });
  assert.ok(encoded && encoded.length > 20);
  const decoded = decodeShareState(encoded);
  assert.ok(decoded?.customMatrix, "Decoded share state must include customMatrix");
  assert.equal(decoded.customMatrix.IT.crudePer10Pct, -1.5);
  assert.equal(decoded.customMatrix.Gold.globalPer10PctDrop, 4.2);

  // Stress-Cycle matrix produces exact ₹0 variance
  const res = runStressTest(
    DEFAULT_PORTFOLIO,
    PRESET_SCENARIOS[4]!.factors,
    PRESET_SCENARIOS[4]!.label,
    STRESS_CYCLE_MATRIX
  );
  assert.equal(res.varianceINR, 0);
});

test("Audit Fixes: Audit CSV uses roundHalfAway matching UI percentages", () => {
  // Construct holding where contribution hits -7.45% exact
  const holdings: Holding[] = [
    { id: "p1", name: "TestStock", sector: "IT", valueINR: 100000 },
  ];
  const custom = cloneSensitivityMatrix(DEFAULT_SENSITIVITY_MATRIX);
  custom.IT = {
    crudePer10Pct: -7.45,
    ratePer50Bps: 0,
    inrPer1Pct: 0,
    globalPer10PctDrop: 0,
  };
  const res = runStressTest(
    holdings,
    { crudePct: 10, rateBps: 0, inrWeaknessPct: 0, globalEquityShockPct: 0 },
    "HalfAway",
    custom
  );
  const csv = exportAuditReportToCsv(res);
  assert.ok(csv.includes(",-7.45,-7.45,"), "Audit CSV must preserve exact half-away rounded decimals");
});

console.log(`\nALL ${passed} TESTS PASSED SUCCESSFULLY.`);
