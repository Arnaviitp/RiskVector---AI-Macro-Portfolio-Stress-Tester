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
    name: "Oil Price Spike",
    label: "Oil Price Spike (Brent +25%)",
    shortTag: "Brent +25%",
    subtitle: "Illustrative $76 → $95/bbl assumption",
    description:
      "Hypothetical oil-shock scenario (Brent +25%, illustrative $76 → $95/bbl assumption) paired with mild tightening (+25 bps), INR softness (+2.50%), and equity risk aversion (-5.00%).",
    factors: {
      crudePct: 25,
      rateBps: 25,
      inrWeaknessPct: 2.5,
      globalEquityShockPct: -5,
    },
  },
  {
    id: "rbi-hike",
    name: "RBI Rate Hike",
    label: "RBI Rate Hike (+50 bps)",
    shortTag: "Repo +50 bps",
    subtitle: "+0.50% policy rate jump",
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
    name: "Rupee Falls",
    label: "Rupee Falls (USD/INR +3%)",
    shortTag: "USD/INR +3%",
    subtitle: "Rupee weakens vs. US Dollar",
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
    name: "Global Market Crash",
    label: "Global Market Crash (-15%)",
    shortTag: "Global -15%",
    subtitle: "Broad equity risk-off sell-off",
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
    name: "Shipping Crisis",
    label: "Shipping Crisis (Crude +35%)",
    shortTag: "Crude +35%",
    subtitle: "Supply squeeze & global risk-off",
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
