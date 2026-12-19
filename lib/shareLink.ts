import type { Holding, MacroShockFactors } from "./types";
import { MAX_SHARE_PAYLOAD_CHARS, sharePayloadSchema } from "./validation";

export interface SharedState {
  holdings: Holding[];
  factors: MacroShockFactors;
  scenarioLabel: string;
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
    return validated.data;
  } catch {
    return null;
  }
}
