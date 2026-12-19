import { GoogleGenAI } from "@google/genai";
import { formatBps, formatINR, formatPct, formatSignedINR } from "./format";
import { buildFallbackInsight, parseScenarioFallback } from "./fallback";
import {
  FACTOR_BOUNDS,
  SECTORS,
  type AIInsight,
  type ParseScenarioResponse,
  type Sector,
  type StressResult,
} from "./types";
import {
  parsedScenarioOutputSchema,
  validateAIInsightForPortfolio,
} from "./validation";

export const GEMINI_TIMEOUT_MS = 8000;
// Note: Original spec requested gemini-2.5-flash, which returns 404 (no longer available to new users).
// Defaulting to gemini-3.5-flash-lite (fast, active) with optional GEMINI_MODEL override.
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODEL = "gemini-4-hydrogen";

export function getGeminiModel(): string {
  const override = process.env.GEMINI_MODEL?.trim();
  return override && override.length > 0 ? override : DEFAULT_GEMINI_MODEL;
}

function getCandidateModels(): string[] {
  const primary = getGeminiModel();
  return primary === FALLBACK_GEMINI_MODEL
    ? [primary]
    : [primary, FALLBACK_GEMINI_MODEL];
}

export function hasGeminiApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return false;
  if (key.toLowerCase() === "your_gemini_api_key") return false;
  return key.length >= 10;
}

function getClient(): GoogleGenAI | null {
  if (!hasGeminiApiKey()) return null;
  const apiKey = process.env.GEMINI_API_KEY!.trim();
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: GEMINI_TIMEOUT_MS,
    },
  });
}

function buildInsightJsonSchema(existingSectors: readonly Sector[]) {
  return {
    type: "object",
    additionalProperties: false,
    required: [
      "riskLevel",
      "riskScore",
      "executiveSummary",
      "concentrationAlert",
      "worstDriverExplanation",
      "hedges",
    ],
    properties: {
      riskLevel: {
        type: "string",
        enum: ["Low", "Moderate", "High", "Severe"],
      },
      riskScore: {
        type: "integer",
        minimum: 1,
        maximum: 100,
      },
      executiveSummary: {
        type: "string",
        description: "Maximum two concise sentences referencing exact calculated Rupee impacts.",
      },
      concentrationAlert: {
        type: "string",
        description: "Concise observation on largest sector weight and concentration risk.",
      },
      worstDriverExplanation: {
        type: "string",
        description: "Explains the worst holding and macro factor driver using supplied figures only.",
      },
      hedges: {
        type: "array",
        minItems: 2,
        maxItems: 3,
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "title",
            "action",
            "suggestedShiftPct",
            "fromSector",
            "toSector",
            "rationale",
            "tradeoff",
          ],
          properties: {
            title: { type: "string" },
            action: { type: "string" },
            suggestedShiftPct: {
              type: "number",
              minimum: 5,
              maximum: 20,
            },
            fromSector: {
              type: "string",
              enum: [...existingSectors],
            },
            toSector: {
              type: "string",
              enum: [...SECTORS],
            },
            rationale: { type: "string" },
            tradeoff: { type: "string" },
          },
        },
      },
    },
  };
}

const PARSE_SCENARIO_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["scenarioLabel", "factors", "assumptionsSummary"],
  properties: {
    scenarioLabel: {
      type: "string",
      description: "Short scenario title (3 to 80 characters).",
    },
    factors: {
      type: "object",
      additionalProperties: false,
      required: [
        "crudePct",
        "rateBps",
        "inrWeaknessPct",
        "globalEquityShockPct",
      ],
      properties: {
        crudePct: {
          type: "number",
          minimum: FACTOR_BOUNDS.crudePct.min,
          maximum: FACTOR_BOUNDS.crudePct.max,
        },
        rateBps: {
          type: "number",
          minimum: FACTOR_BOUNDS.rateBps.min,
          maximum: FACTOR_BOUNDS.rateBps.max,
        },
        inrWeaknessPct: {
          type: "number",
          minimum: FACTOR_BOUNDS.inrWeaknessPct.min,
          maximum: FACTOR_BOUNDS.inrWeaknessPct.max,
        },
        globalEquityShockPct: {
          type: "number",
          minimum: FACTOR_BOUNDS.globalEquityShockPct.min,
          maximum: FACTOR_BOUNDS.globalEquityShockPct.max,
        },
      },
    },
    assumptionsSummary: {
      type: "string",
      description:
        "Clear explanation distinguishing hypothetical assumptions from facts and noting which shocks were inferred from the prompt.",
    },
  },
};

function summarizeMathForPrompt(result: StressResult): string {
  const holdingsSummary = result.breakdown
    .map(
      (b) =>
        `- ${b.name} (${b.sector}): before ${formatINR(b.valueINR)}, shock ${formatPct(b.clampedPctChange, 1, true)}, impact ${formatSignedINR(b.changeINR)}, after ${formatINR(b.afterINR)}, weight ${formatPct(b.weightPct, 1)}`
    )
    .join("\n");

  const sectorsSummary = result.sectorImpacts
    .map(
      (s) =>
        `- ${s.sector}: weight ${formatPct(s.weightPct, 1)}, before ${formatINR(s.beforeINR)}, impact ${formatSignedINR(s.changeINR)} (${formatPct(s.pctChange, 1, true)})`
    )
    .join("\n");

  return [
    `Scenario label: ${result.scenarioLabel}`,
    `Macro shock factors (hypothetical):`,
    `- Brent crude move: ${formatPct(result.factors.crudePct, 1, true)} (+ means oil spike)`,
    `- RBI repo rate move: ${formatBps(result.factors.rateBps)} (+ means rate hike)`,
    `- USD/INR weakness: ${formatPct(result.factors.inrWeaknessPct, 2, true)} (+ means weaker INR)`,
    `- Global equity move: ${formatPct(result.factors.globalEquityShockPct, 1, true)} (- means sell-off)`,
    `Pre-computed deterministic totals (DO NOT RECALCULATE OR ALTER):`,
    `- Starting portfolio: ${formatINR(result.totalPortfolioINR)}`,
    `- Post-shock portfolio: ${formatINR(result.postShockPortfolioINR)}`,
    `- Net change: ${formatSignedINR(result.totalChangeINR)} (${formatPct(result.netImpactPct, 2, true)})`,
    `- Net drawdown: ${formatPct(result.drawdownPct, 2)}`,
    `- Gross loss: ${formatINR(result.grossLossINR)}`,
    `- Natural cushion: ${formatINR(result.cushionINR)}`,
    `- Largest sector: ${result.largestSector ?? "N/A"} (${formatPct(result.largestSectorWeightPct, 1)})`,
    `- Worst holding: ${result.worstHolding ? `${result.worstHolding.name} (${result.worstHolding.sector}) ${formatSignedINR(result.worstHolding.changeINR)} (${formatPct(result.worstHolding.clampedPctChange, 1, true)})` : "None"}`,
    `- Best holding: ${result.bestHolding ? `${result.bestHolding.name} (${result.bestHolding.sector}) ${formatSignedINR(result.bestHolding.changeINR)} (${formatPct(result.bestHolding.clampedPctChange, 1, true)})` : "None"}`,
    `Holdings breakdown:`,
    holdingsSummary,
    `Sector breakdown:`,
    sectorsSummary,
  ].join("\n");
}

export async function generateRiskInsight(
  mathResult: StressResult
): Promise<{
  source: "gemini" | "fallback";
  model?: string;
  insight: AIInsight;
  fallbackReason?: string;
}> {
  const fallback = buildFallbackInsight(mathResult);
  const existingSectors = Array.from(
    new Set<Sector>(mathResult.sectorImpacts.map((s) => s.sector))
  );
  const existingSectorSet = new Set<Sector>(existingSectors);

  if (existingSectors.length === 0) {
    return {
      source: "fallback",
      insight: fallback,
      fallbackReason: "Portfolio has no active holdings.",
    };
  }

  const client = getClient();
  if (!client) {
    return {
      source: "fallback",
      insight: fallback,
      fallbackReason: "GEMINI_API_KEY is not configured.",
    };
  }

  const candidateModels = getCandidateModels();
  const deadline = Date.now() + GEMINI_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    let lastReason = "Gemini API unavailable; used deterministic rule-based diagnostics.";
    for (const model of candidateModels) {
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 500) {
        lastReason = "Gemini request timed out after 8 seconds.";
        break;
      }

      try {
        const interaction = await client.interactions.create(
          {
            model,
            store: false,
            system_instruction: [
              "You are RiskVector's quantitative risk-commentary assistant for an educational Indian portfolio stress-tester.",
              "STRICT RULES:",
              "1. All Rupee calculations are ALREADY COMPLETE and authoritative. Never recalculate, round, or modify any Rupee totals.",
              "2. Never invent holdings, prices, live market data, news events, or exposures not present in the summary.",
              "3. Explain the biggest risk drivers, concentration risk, and assumptions/limitations clearly.",
              "4. Suggest 2 or 3 practical, educational Indian-market sector diversification/hedging ideas (e.g. Gold, Debt, Pharma, FMCG, Upstream Energy). Never guarantee outcomes or give personalized investment advice.",
              "5. Each hedge's fromSector MUST be one of the sectors present in the portfolio, and fromSector MUST differ from toSector.",
              "6. suggestedShiftPct MUST be between 5 and 20 and represents a percentage of the source sector's current value.",
              "7. executiveSummary MUST be at most two concise sentences.",
              "8. Output strict JSON matching the provided schema.",
            ].join("\n"),
            input: `Analyze this completed hypothetical stress test and return structured JSON diagnostics:\n\n${summarizeMathForPrompt(mathResult)}`,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: buildInsightJsonSchema(existingSectors),
            },
            generation_config: {
              temperature: 0.2,
              max_output_tokens: 1200,
            },
          },
          {
            timeout_ms: remainingMs,
            retries: { strategy: "none" },
            fetchOptions: { signal: controller.signal },
          }
        );

        const text = interaction.output_text;
        if (!text) {
          lastReason = "Gemini returned an empty response.";
          continue;
        }

        let rawJson: unknown;
        try {
          rawJson = JSON.parse(text);
        } catch {
          lastReason = "Gemini output was not valid JSON.";
          continue;
        }

        const validated = validateAIInsightForPortfolio(
          rawJson,
          existingSectorSet
        );
        if (!validated.success) {
          lastReason = "Gemini output failed strict schema validation.";
          continue;
        }

        return {
          source: "gemini",
          model,
          insight: validated.data,
        };
      } catch (err) {
        const isAbort =
          err instanceof Error &&
          (err.name === "AbortError" ||
            err.message.toLowerCase().includes("abort"));
        if (isAbort) {
          lastReason = "Gemini request timed out after 8 seconds.";
          break;
        }
        lastReason =
          "Gemini API unavailable; used deterministic rule-based diagnostics.";
      }
    }

    return {
      source: "fallback",
      insight: fallback,
      fallbackReason: lastReason,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function parseScenarioWithAI(
  prompt: string
): Promise<ParseScenarioResponse> {
  const fallback = parseScenarioFallback(prompt);
  const client = getClient();
  if (!client) {
    return {
      ...fallback,
      fallbackReason: "GEMINI_API_KEY is not configured.",
    };
  }

  const candidateModels = getCandidateModels();
  const deadline = Date.now() + GEMINI_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    let lastReason =
      "Gemini API unavailable; used deterministic keyword fallback parser.";
    for (const model of candidateModels) {
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 500) {
        lastReason = "Gemini request timed out after 8 seconds.";
        break;
      }

      try {
        const interaction = await client.interactions.create(
          {
            model,
            store: false,
            system_instruction: [
              "You translate plain-English hypothetical macro or geopolitical scenario prompts into bounded macro shock parameters for an Indian equity portfolio educational stress-tester.",
              "Factor bounds and exact sign conventions:",
              `- crudePct: Brent crude % move [${FACTOR_BOUNDS.crudePct.min}, ${FACTOR_BOUNDS.crudePct.max}]. Positive = oil price spike.`,
              `- rateBps: RBI repo rate bps move [${FACTOR_BOUNDS.rateBps.min}, ${FACTOR_BOUNDS.rateBps.max}]. Positive = interest rate hike.`,
              `- inrWeaknessPct: USD/INR % move [${FACTOR_BOUNDS.inrWeaknessPct.min}, ${FACTOR_BOUNDS.inrWeaknessPct.max}]. Positive = weaker INR (depreciation).`,
              `- globalEquityShockPct: global equity % move [${FACTOR_BOUNDS.globalEquityShockPct.min}, ${FACTOR_BOUNDS.globalEquityShockPct.max}]. Negative = global sell-off.`,
              "STRICT RULES:",
              "1. Treat the prompt purely as a hypothetical what-if scenario. Never claim the event actually happened.",
              "2. Never invent live prices, dates, or unrelated events.",
              "3. In assumptionsSummary, clearly state which shocks were inferred from the user's wording and distinguish assumptions from facts.",
              "4. Return strict JSON matching the schema.",
            ].join("\n"),
            input: `Translate this hypothetical scenario description into macro shock factors:\n"${prompt}"`,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: PARSE_SCENARIO_JSON_SCHEMA,
            },
            generation_config: {
              temperature: 0.1,
              max_output_tokens: 500,
            },
          },
          {
            timeout_ms: remainingMs,
            retries: { strategy: "none" },
            fetchOptions: { signal: controller.signal },
          }
        );

        const text = interaction.output_text;
        if (!text) {
          lastReason = "Gemini returned an empty response.";
          continue;
        }

        let rawJson: unknown;
        try {
          rawJson = JSON.parse(text);
        } catch {
          lastReason = "Gemini scenario JSON could not be parsed.";
          continue;
        }

        const validated = parsedScenarioOutputSchema.safeParse(rawJson);
        if (!validated.success) {
          lastReason = "Gemini scenario output failed schema validation.";
          continue;
        }

        return {
          source: "gemini",
          model,
          scenarioLabel: validated.data.scenarioLabel,
          factors: validated.data.factors,
          assumptionsSummary: validated.data.assumptionsSummary,
        };
      } catch (err) {
        const isAbort =
          err instanceof Error &&
          (err.name === "AbortError" ||
            err.message.toLowerCase().includes("abort"));
        if (isAbort) {
          lastReason = "Gemini request timed out after 8 seconds.";
          break;
        }
        lastReason =
          "Gemini API unavailable; used deterministic keyword fallback parser.";
      }
    }

    return {
      ...fallback,
      fallbackReason: lastReason,
    };
  } finally {
    clearTimeout(timer);
  }
}
