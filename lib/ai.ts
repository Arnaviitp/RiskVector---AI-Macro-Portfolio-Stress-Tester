import { GoogleGenAI } from "@google/genai";
import { formatBps, formatINR, formatPct, formatSignedINR } from "./format";
import {
  buildFallbackInsight,
  computeHeuristicRiskScore,
  parseScenarioFallback,
  scoreToRiskLevel,
} from "./fallback";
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
// Default active model (gemini-2.5-flash is auto-routed / deprecated as of Dec 2026)
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
// Fast, healthy secondary model (gemini-4-hydrogen intermittently returns 503/timeouts)
const FALLBACK_GEMINI_MODEL = "gemini-3.1-flash-lite";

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

/**
 * Intentionally flat JSON schema without bloated minItems/maxItems/minimum/maximum
 * grammar constraints. Numeric & array bounds are strictly enforced with Zod after parsing.
 */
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
      riskScore: { type: "integer" },
      executiveSummary: { type: "string" },
      concentrationAlert: { type: "string" },
      worstDriverExplanation: { type: "string" },
      hedges: {
        type: "array",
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
            suggestedShiftPct: { type: "number" },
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

/**
 * Intentionally flat JSON schema without numeric min/max grammar constraints;
 * strict bounds are enforced via Zod after parsing.
 */
const PARSE_SCENARIO_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["scenarioLabel", "factors", "assumptionsSummary"],
  properties: {
    scenarioLabel: { type: "string" },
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
        crudePct: { type: "number" },
        rateBps: { type: "number" },
        inrWeaknessPct: { type: "number" },
        globalEquityShockPct: { type: "number" },
      },
    },
    assumptionsSummary: { type: "string" },
  },
};

function summarizeMathForPrompt(result: StressResult): string {
  // Send only sector weights, shock factors, and aggregated quantitative summary — no raw holding names.
  const sectorsSummary = result.sectorImpacts
    .map(
      (s) =>
        `- ${s.sector}: weight ${formatPct(s.weightPct, 2, false)}, before ${formatINR(s.beforeINR)}, impact ${formatSignedINR(s.changeINR)} (${formatPct(s.pctChange, 2, true)})`
    )
    .join("\n");

  const worst = result.worstHolding;
  const best = result.bestHolding;
  const heuristicScore = computeHeuristicRiskScore(result);
  const heuristicLevel = scoreToRiskLevel(heuristicScore);

  return [
    `Scenario: ${result.scenarioLabel}`,
    `Macro factors: crude ${formatPct(result.factors.crudePct, 2, true)}, RBI rate ${formatBps(result.factors.rateBps)}, USD/INR ${formatPct(result.factors.inrWeaknessPct, 2, true)} (+ means weaker INR), global equities ${formatPct(result.factors.globalEquityShockPct, 2, true)}`,
    `Pre-computed totals (DO NOT ALTER):`,
    `- Heuristic Risk Score: ${heuristicScore}/100 (${heuristicLevel}) — use this exact score and level`,
    `- Starting: ${formatINR(result.totalPortfolioINR)}, Post-shock: ${formatINR(result.postShockPortfolioINR)}`,
    `- Net change: ${formatSignedINR(result.totalChangeINR)} (${formatPct(result.netImpactPct, 2, true)}), Drawdown: ${formatPct(result.drawdownPct, 2, false)}`,
    `- Gross loss: ${formatINR(result.grossLossINR)}, Natural cushion: ${formatINR(result.cushionINR)}`,
    `- Largest sector leader(s): ${result.largestSectorLabel} (${formatPct(result.largestSectorWeightPct, 2, false)}${result.largestSectors.length > 1 ? " each" : ""}), Top-2 combined: ${formatPct(result.topTwoWeightPct, 2, false)}, HHI concentration: ${result.hhi.toLocaleString("en-IN")}/10,000 (${result.hhiLevel})`,
    `- Worst sector position: ${worst ? `${worst.sector} ${formatSignedINR(worst.changeINR)} (${formatPct(worst.clampedPctChange, 2, true)}; Crude ${formatPct(worst.contributions.crudePct, 2, true)}, Global ${formatPct(worst.contributions.globalPct, 2, true)}, INR ${formatPct(worst.contributions.inrPct, 2, true)}, RBI ${formatPct(worst.contributions.ratePct, 2, true)}${worst.wasClamped ? ", capped ±45%" : ""})` : "None"}`,
    `- Best sector position: ${best ? `${best.sector} ${formatSignedINR(best.changeINR)} (${formatPct(best.clampedPctChange, 2, true)})` : "None"}`,
    `Sector breakdown:`,
    sectorsSummary,
  ].join("\n");
}

function isTruncatedInteraction(interaction: {
  status?: string;
  incomplete_details?: unknown;
}): boolean {
  return interaction.status === "incomplete" || Boolean(interaction.incomplete_details);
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
    let lastReason =
      "Gemini API unavailable; used deterministic rule-based diagnostics.";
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
              "You are RiskVector's educational Indian-market risk-commentary assistant.",
              "Never recalculate or alter any Rupee totals, never invent prices or live forecasts, and never give personalized advice.",
              "Format all percentages with 2 decimal places (e.g., -7.45%) and zero Rupee values as ₹0.",
              "If sectors tie for largest weight, name all tied sectors in concentrationAlert.",
              "Standardize concentrationAlert wording: 'Elevated single-sector weight in {tiedSectors} ({maxWeight}% each) with Top-2 combined at {top2}%. Overall HHI concentration is {hhi}/10,000 ({hhiBand}).' Always call HHI 'HHI concentration' (never diversity) and format with commas (e.g., 2,400).",
              "Format hedge action lines as: 'Move ₹{amount} from {fromSector} → {toSector} ({portfolioPct}% of total portfolio)'.",
              "Only mention ±45% clamping if explicitly marked capped in the input.",
              "Write at most 2 concise sentences in executiveSummary, riskScore integer 1–100, and 2 or 3 independent hedge ideas (suggestedShiftPct 5–20, fromSector present in portfolio, fromSector != toSector). Avoid suggesting adding to a sector already above 25% weight without explicitly noting it.",
            ].join("\n"),
            input: summarizeMathForPrompt(mathResult),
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

        if (isTruncatedInteraction(interaction as { status?: string; incomplete_details?: unknown })) {
          lastReason = "Gemini response was truncated (MAX_TOKENS).";
          continue;
        }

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
              "Translate a plain-English hypothetical macro event into bounded Indian-market shock parameters.",
              `Bounds: crudePct [${FACTOR_BOUNDS.crudePct.min}, ${FACTOR_BOUNDS.crudePct.max}] (+ oil spike), rateBps [${FACTOR_BOUNDS.rateBps.min}, ${FACTOR_BOUNDS.rateBps.max}] (+ hike), inrWeaknessPct [${FACTOR_BOUNDS.inrWeaknessPct.min}, ${FACTOR_BOUNDS.inrWeaknessPct.max}] (+ weaker INR), globalEquityShockPct [${FACTOR_BOUNDS.globalEquityShockPct.min}, ${FACTOR_BOUNDS.globalEquityShockPct.max}] (- sell-off).`,
              "Treat strictly as a hypothetical what-if assumption; never claim it occurred or invent live data. State inferred shocks clearly in assumptionsSummary.",
            ].join("\n"),
            input: `Scenario: "${prompt}"`,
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

        if (isTruncatedInteraction(interaction as { status?: string; incomplete_details?: unknown })) {
          lastReason = "Gemini response was truncated (MAX_TOKENS).";
          continue;
        }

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
