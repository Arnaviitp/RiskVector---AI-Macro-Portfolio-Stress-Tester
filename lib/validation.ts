import { z } from "zod";
import {
  FACTOR_BOUNDS,
  MATRIX_COEFFICIENT_BOUNDS,
  SECTORS,
  type Sector,
  type SensitivityMatrix,
} from "./types";

export const MAX_HOLDINGS_COUNT = 40;
export const MAX_TOTAL_PORTFOLIO_INR = 100_000_000_000; // ₹10,000 Cr sanity ceiling
export const MAX_SCENARIO_PROMPT_LENGTH = 500;
export const MAX_SHARE_PAYLOAD_CHARS = 4000;

export const sectorSchema = z.enum(SECTORS);

export const macroFactorsSchema = z
  .object({
    crudePct: z
      .number()
      .finite()
      .min(FACTOR_BOUNDS.crudePct.min)
      .max(FACTOR_BOUNDS.crudePct.max),
    rateBps: z
      .number()
      .finite()
      .min(FACTOR_BOUNDS.rateBps.min)
      .max(FACTOR_BOUNDS.rateBps.max),
    inrWeaknessPct: z
      .number()
      .finite()
      .min(FACTOR_BOUNDS.inrWeaknessPct.min)
      .max(FACTOR_BOUNDS.inrWeaknessPct.max),
    globalEquityShockPct: z
      .number()
      .finite()
      .min(FACTOR_BOUNDS.globalEquityShockPct.min)
      .max(FACTOR_BOUNDS.globalEquityShockPct.max),
  })
  .strict();

const coefficientSchema = z
  .number()
  .finite()
  .min(MATRIX_COEFFICIENT_BOUNDS.min)
  .max(MATRIX_COEFFICIENT_BOUNDS.max);

export const sectorSensitivitySchema = z
  .object({
    crudePer10Pct: coefficientSchema,
    ratePer50Bps: coefficientSchema,
    inrPer1Pct: coefficientSchema,
    globalPer10PctDrop: coefficientSchema,
  })
  .strict();

const matrixShape = {} as Record<Sector, typeof sectorSensitivitySchema>;
for (const sector of SECTORS) {
  matrixShape[sector] = sectorSensitivitySchema;
}

export const sensitivityMatrixSchema = z
  .object(matrixShape)
  .strict() as unknown as z.ZodType<SensitivityMatrix>;

export const holdingSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    name: z.string().trim().min(1).max(100),
    sector: sectorSchema,
    valueINR: z
      .number()
      .finite()
      .positive("Holding value must be greater than zero.")
      .max(MAX_TOTAL_PORTFOLIO_INR),
    isSynthetic: z.boolean().optional(),
  })
  .strict();

export const stressTestRequestSchema = z
  .object({
    holdings: z
      .array(holdingSchema)
      .min(1, "Add at least one holding before running analysis.")
      .max(
        MAX_HOLDINGS_COUNT,
        `Maximum ${MAX_HOLDINGS_COUNT} holdings are supported.`
      )
      .superRefine((holdings, ctx) => {
        const ids = new Set<string>();
        let total = 0;
        for (let i = 0; i < holdings.length; i += 1) {
          const item = holdings[i]!;
          if (ids.has(item.id)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Duplicate holding ID "${item.id}".`,
              path: [i, "id"],
            });
          }
          ids.add(item.id);
          total += item.valueINR;
        }
        if (total > MAX_TOTAL_PORTFOLIO_INR) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Total portfolio value exceeds supported ceiling.`,
          });
        }
      }),
    factors: macroFactorsSchema,
    scenarioLabel: z.string().trim().min(1).max(120),
    customMatrix: sensitivityMatrixSchema.optional(),
  })
  .strict();

export const hedgeIdeaSchema = z
  .object({
    title: z.string().trim().min(3).max(80),
    action: z.string().trim().min(5).max(200),
    suggestedShiftPct: z.number().finite().min(5).max(20),
    fromSector: sectorSchema,
    toSector: sectorSchema,
    rationale: z.string().trim().min(10).max(320),
    tradeoff: z.string().trim().min(5).max(240),
  })
  .strict()
  .refine((hedge) => hedge.fromSector !== hedge.toSector, {
    message: "fromSector and toSector must differ.",
  });

export const aiInsightSchema = z
  .object({
    riskLevel: z.enum(["Low", "Moderate", "High", "Severe"]),
    riskScore: z.number().int().min(1).max(100),
    executiveSummary: z.string().trim().min(10).max(480),
    concentrationAlert: z.string().trim().min(10).max(320),
    worstDriverExplanation: z.string().trim().min(10).max(360),
    hedges: z.array(hedgeIdeaSchema).min(2).max(3),
  })
  .strict();

export function validateAIInsightForPortfolio(
  raw: unknown,
  existingSectors: ReadonlySet<Sector>
): z.SafeParseReturnType<unknown, z.infer<typeof aiInsightSchema>> {
  const parsed = aiInsightSchema.safeParse(raw);
  if (!parsed.success) return parsed;

  // Enforce at most 2 concise sentences in executiveSummary
  const sentenceMatches = parsed.data.executiveSummary
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentenceMatches.length > 3) {
    return {
      success: false,
      error: new z.ZodError([
        {
          code: z.ZodIssueCode.custom,
          path: ["executiveSummary"],
          message: "executiveSummary should be at most two concise sentences.",
        },
      ]),
    };
  }

  // Ensure every suggested source sector exists in the portfolio
  for (let i = 0; i < parsed.data.hedges.length; i += 1) {
    const hedge = parsed.data.hedges[i]!;
    if (!existingSectors.has(hedge.fromSector)) {
      return {
        success: false,
        error: new z.ZodError([
          {
            code: z.ZodIssueCode.custom,
            path: ["hedges", i, "fromSector"],
            message: `Suggested source sector "${hedge.fromSector}" is not present in the portfolio.`,
          },
        ]),
      };
    }
  }

  return parsed;
}

export const parseScenarioRequestSchema = z
  .object({
    prompt: z
      .string()
      .trim()
      .min(3, "Please enter a brief scenario description.")
      .max(
        MAX_SCENARIO_PROMPT_LENGTH,
        `Scenario description must be under ${MAX_SCENARIO_PROMPT_LENGTH} characters.`
      ),
  })
  .strict();

export const parsedScenarioOutputSchema = z
  .object({
    scenarioLabel: z.string().trim().min(3).max(80),
    factors: macroFactorsSchema,
    assumptionsSummary: z.string().trim().min(10).max(600),
  })
  .strict();

const partialSensitivitySchema = z
  .object({
    crudePer10Pct: coefficientSchema.optional(),
    ratePer50Bps: coefficientSchema.optional(),
    inrPer1Pct: coefficientSchema.optional(),
    globalPer10PctDrop: coefficientSchema.optional(),
  })
  .strict();

const partialMatrixShape = {} as Record<Sector, z.ZodOptional<typeof partialSensitivitySchema>>;
for (const sector of SECTORS) {
  partialMatrixShape[sector] = partialSensitivitySchema.optional();
}

export const matrixDiffSchema = z.object(partialMatrixShape).strict();

export const sharePayloadSchema = z
  .object({
    holdings: z
      .array(holdingSchema)
      .min(1)
      .max(MAX_HOLDINGS_COUNT)
      .superRefine((holdings, ctx) => {
        const ids = new Set<string>();
        let total = 0;
        for (let i = 0; i < holdings.length; i += 1) {
          const item = holdings[i]!;
          if (ids.has(item.id)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Duplicate holding ID "${item.id}".`,
              path: [i, "id"],
            });
          }
          ids.add(item.id);
          total += item.valueINR;
        }
        if (total > MAX_TOTAL_PORTFOLIO_INR) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Total portfolio value exceeds supported ceiling.",
          });
        }
      }),
    factors: macroFactorsSchema,
    scenarioLabel: z.string().trim().min(1).max(120),
    matrixDiff: matrixDiffSchema.optional(),
  })
  .strict();
