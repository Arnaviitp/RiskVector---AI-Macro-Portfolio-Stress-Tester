/**
 * Decimal-safe round-half-away-from-zero helper to avoid IEEE-754 float drift
 * such as (-7.45).toFixed(1) === "-7.4" or (1.005).toFixed(2) === "1.00".
 */
export function roundHalfAway(value: number, decimals = 0): number {
  if (!Number.isFinite(value)) return 0;
  const d = Math.max(0, Math.min(10, Math.trunc(decimals)));
  const factor = 10 ** d;
  const absScaled = Math.abs(value) * factor;
  // Bias by 1e-10 relative magnitude to overcome binary representation error (e.g. 7.45 * 10 = 74.49999999999999)
  const eps = Math.max(1e-10, Number.EPSILON * absScaled * 4);
  const roundedAbs = Math.floor(absScaled + 0.5 + eps);
  const result = (value < 0 ? -roundedAbs : roundedAbs) / factor;
  return Object.is(result, -0) ? 0 : result;
}

export function formatINR(value: number): string {
  const safe = Number.isFinite(value) ? roundHalfAway(value, 0) : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatSignedINR(value: number): string {
  const safe = Number.isFinite(value) ? roundHalfAway(value, 0) : 0;
  if (safe === 0) return "₹0";
  const absFormatted = formatINR(Math.abs(safe));
  return safe > 0 ? `+${absFormatted}` : `-${absFormatted}`;
}

export function formatCompactINR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? "-" : "";
  if (abs >= 1_00_00_000) {
    return `${sign}₹${roundHalfAway(abs / 1_00_00_000, 2).toFixed(2)}Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${roundHalfAway(abs / 1_00_000, 2).toFixed(2)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${roundHalfAway(abs / 1_000, 1).toFixed(1)}k`;
  }
  return formatINR(safe);
}

export function formatPct(
  value: number,
  decimals = 2,
  showSign = true
): string {
  const safe = Number.isFinite(value) ? roundHalfAway(value, decimals) : 0;
  const fixed = Math.abs(safe).toFixed(decimals);
  if (safe === 0) {
    return `${(0).toFixed(decimals)}%`;
  }
  if (showSign) {
    return safe > 0 ? `+${fixed}%` : `-${fixed}%`;
  }
  return safe < 0 ? `-${fixed}%` : `${fixed}%`;
}

export function formatBps(value: number): string {
  const safe = Number.isFinite(value) ? roundHalfAway(value, 0) : 0;
  if (safe === 0) return "0 bps";
  return safe > 0 ? `+${safe} bps` : `${safe} bps`;
}

export function formatHHMM(isoString: string | null): string | null {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
