import { z } from "zod";
import { cloneSensitivityMatrix, DEFAULT_SENSITIVITY_MATRIX } from "./stressEngine";
import type {
  Holding,
  InsightSource,
  MacroShockFactors,
  RiskLevel,
  SensitivityMatrix,
} from "./types";
import {
  holdingSchema,
  macroFactorsSchema,
  sensitivityMatrixSchema,
} from "./validation";

const KEYS = {
  holdings: "riskvector:v1:holdings",
  matrix: "riskvector:v1:matrix",
  history: "riskvector:v1:history",
  viewMode: "riskvector:v1:viewMode",
  welcomeDismissed: "riskvector:v1:welcomeDismissed",
} as const;

export type ViewMode = "simple" | "pro";

export interface SavedRunSnapshot {
  id: string;
  timestampIso: string;
  scenarioLabel: string;
  factors: MacroShockFactors;
  totalPortfolioINR: number;
  totalChangeINR: number;
  drawdownPct: number;
  riskScore: number;
  riskLevel: RiskLevel;
  source: InsightSource;
}

const savedRunSchema = z.object({
  id: z.string().min(1).max(80),
  timestampIso: z.string().min(10).max(40),
  scenarioLabel: z.string().min(1).max(120),
  factors: macroFactorsSchema,
  totalPortfolioINR: z.number().finite().nonnegative(),
  totalChangeINR: z.number().finite(),
  drawdownPct: z.number().finite().nonnegative(),
  riskScore: z.number().int().min(1).max(100),
  riskLevel: z.enum(["Low", "Moderate", "High", "Severe"]),
  source: z.enum(["gemini", "fallback"]),
});

const MAX_HISTORY_ITEMS = 8;

function canUseStorage(): boolean {
  try {
    return typeof window !== "undefined" && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

export function loadPersistedHoldings(): Holding[] | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.holdings);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const result = z.array(holdingSchema).max(40).safeParse(parsed);
    if (!result.success) return null;
    const ids = new Set<string>();
    for (const h of result.data) {
      if (ids.has(h.id)) return null;
      ids.add(h.id);
    }
    return result.data;
  } catch {
    return null;
  }
}

export function savePersistedHoldings(holdings: readonly Holding[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(KEYS.holdings, JSON.stringify(holdings));
  } catch {
    // Ignore quota/privacy storage errors cleanly
  }
}

export function loadPersistedMatrix(): SensitivityMatrix | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.matrix);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const result = sensitivityMatrixSchema.safeParse(parsed);
    if (!result.success) return null;
    return cloneSensitivityMatrix(result.data);
  } catch {
    return null;
  }
}

export function savePersistedMatrix(
  matrix: SensitivityMatrix | null
): void {
  if (!canUseStorage()) return;
  try {
    if (!matrix) {
      window.localStorage.removeItem(KEYS.matrix);
    } else {
      window.localStorage.setItem(KEYS.matrix, JSON.stringify(matrix));
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadRunHistory(): SavedRunSnapshot[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const result = z.array(savedRunSchema).max(MAX_HISTORY_ITEMS).safeParse(parsed);
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

export function saveRunHistory(runs: readonly SavedRunSnapshot[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(
      KEYS.history,
      JSON.stringify(runs.slice(0, MAX_HISTORY_ITEMS))
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadViewMode(): ViewMode {
  if (!canUseStorage()) return "simple";
  try {
    const raw = window.localStorage.getItem(KEYS.viewMode);
    return raw === "pro" ? "pro" : "simple";
  } catch {
    return "simple";
  }
}

export function saveViewMode(mode: ViewMode): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(KEYS.viewMode, mode);
  } catch {
    // Ignore storage errors
  }
}

export function loadWelcomeDismissed(): boolean {
  if (!canUseStorage()) return false;
  try {
    return window.localStorage.getItem(KEYS.welcomeDismissed) === "1";
  } catch {
    return false;
  }
}

export function saveWelcomeDismissed(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(KEYS.welcomeDismissed, "1");
  } catch {
    // Ignore storage errors
  }
}

export function clearAllPersistedData(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(KEYS.holdings);
    window.localStorage.removeItem(KEYS.matrix);
    window.localStorage.removeItem(KEYS.history);
    window.localStorage.removeItem(KEYS.viewMode);
    window.localStorage.removeItem(KEYS.welcomeDismissed);
  } catch {
    // Ignore storage errors
  }
}

export { DEFAULT_SENSITIVITY_MATRIX };
