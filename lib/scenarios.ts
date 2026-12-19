import type { Holding, MacroShockFactors, PresetScenario } from "./types";

export const DEFAULT_FACTORS: MacroShockFactors = {
  crudePct: 0,
  rateBps: 0,
  inrWeaknessPct: 0,
  globalEquityShockPct: 0,
};

export const DEFAULT_PORTFOLIO: Holding[] = [
  {
    id: "holding-tcs",
    name: "TCS",
    sector: "IT",
    valueINR: 300000,
  },
  {
    id: "holding-hdfc-bank",
    name: "HDFC Bank",
    sector: "Banking",
    valueINR: 300000,
  },
  {
    id: "holding-asian-paints",
    name: "Asian Paints",
    sector: "Paints",
    valueINR: 200000,
  },
  {
    id: "holding-tata-motors",
    name: "Tata Motors",
    sector: "Auto",
    valueINR: 100000,
  },
  {
    id: "holding-nippon-goldbees",
    name: "Nippon GoldBees",
    sector: "Gold",
    valueINR: 100000,
  },
];

export const PRESET_SCENARIOS: readonly PresetScenario[] = [
  {
    id: "crude-spike",
    name: "Crude Oil Spike",
    label: "Crude Oil Hits $95/bbl",
    shortTag: "Brent +25%",
    subtitle: "Brent +25% · Illustrative $76 → $95/bbl assumption",
    description:
      "Hypothetical oil-shock scenario (Brent +25%, illustrative $76 to $95/bbl assumption) paired with mild tightening, INR softness, and equity risk aversion.",
    factors: {
      crudePct: 25,
      rateBps: 25,
      inrWeaknessPct: 2.5,
      globalEquityShockPct: -5,
    },
  },
  {
    id: "rbi-hike",
    name: "RBI Emergency Rate Hike",
    label: "RBI Emergency Rate Hike (+50 bps)",
    shortTag: "Repo +50 bps",
    description:
      "Hypothetical unexpected +50 bps domestic policy tightening with slight rupee firmness and modest equity pressure.",
    factors: {
      crudePct: 0,
      rateBps: 50,
      inrWeaknessPct: -0.5,
      globalEquityShockPct: -3,
    },
  },
  {
    id: "inr-depreciation",
    name: "INR Depreciation",
    label: "INR Depreciation (+3.0%)",
    shortTag: "USD/INR +3%",
    description:
      "Hypothetical 3% rupee weakening against USD alongside modest crude firmness and mild global risk-off pressure.",
    factors: {
      crudePct: 5,
      rateBps: 0,
      inrWeaknessPct: 3,
      globalEquityShockPct: -2,
    },
  },
  {
    id: "global-risk-off",
    name: "Global Tech & Risk-Off Crash",
    label: "Global Tech & Risk-Off Crash (-15%)",
    shortTag: "Global -15%",
    description:
      "Hypothetical sharp global equity sell-off with lower crude demand expectations, slight policy easing, and defensive INR pressure.",
    factors: {
      crudePct: -10,
      rateBps: -25,
      inrWeaknessPct: 2,
      globalEquityShockPct: -15,
    },
  },
  {
    id: "red-sea-hormuz",
    name: "Red Sea / Hormuz Supply Squeeze",
    label: "Red Sea / Hormuz Supply Squeeze",
    shortTag: "Crude +35% / Risk-Off",
    description:
      "Hypothetical maritime energy choke-point stress combining a sharp +35% crude jump, INR weakness, modest rate pressure, and -10% global equity drop.",
    factors: {
      crudePct: 35,
      rateBps: 25,
      inrWeaknessPct: 3.5,
      globalEquityShockPct: -10,
    },
  },
] as const;

export function factorsMatch(
  a: MacroShockFactors,
  b: MacroShockFactors
): boolean {
  return (
    Math.abs(a.crudePct - b.crudePct) < 1e-6 &&
    Math.abs(a.rateBps - b.rateBps) < 1e-6 &&
    Math.abs(a.inrWeaknessPct - b.inrWeaknessPct) < 1e-6 &&
    Math.abs(a.globalEquityShockPct - b.globalEquityShockPct) < 1e-6
  );
}

export function findMatchingPreset(
  factors: MacroShockFactors
): PresetScenario | null {
  return PRESET_SCENARIOS.find((p) => factorsMatch(p.factors, factors)) ?? null;
}

export const DISCLAIMER_TEXT =
  "Hypothetical Scenario Assumptions — Educational Only, Not Live Forecasts or Investment Advice.";
