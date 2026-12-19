export function formatINR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
}

export function formatSignedINR(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  if (safe === 0) return formatINR(0);
  const absFormatted = formatINR(Math.abs(safe));
  return safe > 0 ? `+${absFormatted}` : `-${absFormatted}`;
}

export function formatCompactINR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? "-" : "";
  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(2)}Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(2)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
  }
  return formatINR(safe);
}

export function formatPct(value: number, decimals = 1, signed = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  const fixed = Math.abs(safe).toFixed(decimals);
  if (safe === 0 || Number(fixed) === 0) {
    return `${(0).toFixed(decimals)}%`;
  }
  if (signed) {
    return safe > 0 ? `+${fixed}%` : `-${fixed}%`;
  }
  return safe < 0 ? `-${fixed}%` : `${fixed}%`;
}

export function formatBps(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  if (safe === 0) return "0 bps";
  return safe > 0 ? `+${safe} bps` : `${safe} bps`;
}
