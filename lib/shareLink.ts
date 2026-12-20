import {
  DEFAULT_SENSITIVITY_MATRIX,
  cloneSensitivityMatrix,
} from "./stressEngine";
import {
  SECTORS,
  type Holding,
  type MacroShockFactors,
  type Sector,
  type SectorSensitivity,
  type SensitivityMatrix,
} from "./types";
import { MAX_SHARE_PAYLOAD_CHARS, sharePayloadSchema } from "./validation";

export type MatrixDiff = Partial<Record<Sector, Partial<SectorSensitivity>>>;

export interface SharedState {
  holdings: Holding[];
  factors: MacroShockFactors;
  scenarioLabel: string;
  customMatrix?: SensitivityMatrix;
}

const COEFF_KEYS: Array<keyof SectorSensitivity> = [
  "crudePer10Pct",
  "ratePer50Bps",
  "inrPer1Pct",
  "globalPer10PctDrop",
];

function computeMatrixDiff(matrix: SensitivityMatrix): MatrixDiff | undefined {
  const diff: MatrixDiff = {};
  let hasAny = false;
  for (const sector of SECTORS) {
    const row = matrix[sector];
    const base = DEFAULT_SENSITIVITY_MATRIX[sector];
    const rowDiff: Partial<SectorSensitivity> = {};
    let rowHasDiff = false;
    for (const key of COEFF_KEYS) {
      if (Math.abs(row[key] - base[key]) > 1e-6) {
        rowDiff[key] = row[key];
        rowHasDiff = true;
      }
    }
    if (rowHasDiff) {
      diff[sector] = rowDiff;
      hasAny = true;
    }
  }
  return hasAny ? diff : undefined;
}

function applyMatrixDiff(diff: MatrixDiff): SensitivityMatrix {
  const matrix = cloneSensitivityMatrix(DEFAULT_SENSITIVITY_MATRIX);
  for (const sector of SECTORS) {
    const rowDiff = diff[sector];
    if (!rowDiff) continue;
    for (const key of COEFF_KEYS) {
      const val = rowDiff[key];
      if (typeof val === "number" && Number.isFinite(val)) {
        matrix[sector][key] = val;
      }
    }
  }
  return matrix;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  const base64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(b64url: string): Uint8Array | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(b64url)) return null;
  const padded = b64url
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(b64url.length / 4) * 4, "=");
  try {
    if (typeof atob === "function") {
      const binary = atob(padded);
      const out = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        out[i] = binary.charCodeAt(i);
      }
      return out;
    }
    return new Uint8Array(Buffer.from(padded, "base64"));
  } catch {
    return null;
  }
}

export function encodeShareState(state: SharedState): string | null {
  try {
    const matrixDiff = state.customMatrix
      ? computeMatrixDiff(state.customMatrix)
      : undefined;
    const validated = sharePayloadSchema.safeParse({
      holdings: state.holdings.map((h) => ({
        id: h.id,
        name: h.name,
        sector: h.sector,
        valueINR: Math.round(h.valueINR),
        ...(h.isSynthetic ? { isSynthetic: true } : {}),
      })),
      factors: state.factors,
      scenarioLabel: state.scenarioLabel,
      ...(matrixDiff ? { matrixDiff } : {}),
    });
    if (!validated.success) return null;

    const json = JSON.stringify(validated.data);
    const bytes = new TextEncoder().encode(json);
    const encoded = bytesToBase64Url(bytes);
    if (encoded.length > MAX_SHARE_PAYLOAD_CHARS) return null;
    return encoded;
  } catch {
    return null;
  }
}

export function decodeShareState(encoded: string): SharedState | null {
  if (!encoded || encoded.length > MAX_SHARE_PAYLOAD_CHARS) return null;
  try {
    const bytes = base64UrlToBytes(encoded);
    if (!bytes) return null;
    const json = new TextDecoder().decode(bytes);
    const raw: unknown = JSON.parse(json);
    const validated = sharePayloadSchema.safeParse(raw);
    if (!validated.success) return null;
    return {
      holdings: validated.data.holdings,
      factors: validated.data.factors,
      scenarioLabel: validated.data.scenarioLabel,
      ...(validated.data.matrixDiff
        ? { customMatrix: applyMatrixDiff(validated.data.matrixDiff) }
        : {}),
    };
  } catch {
    return null;
  }
}
