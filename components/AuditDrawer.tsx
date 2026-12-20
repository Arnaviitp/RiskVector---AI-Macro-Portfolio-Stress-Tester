"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, RotateCcw, X } from "lucide-react";
import { DISCLAIMER_TEXT } from "@/lib/scenarios";
import {
  DEFAULT_SENSITIVITY_MATRIX,
  STRESS_CYCLE_MATRIX,
} from "@/lib/stressEngine";
import { useDialogFocus } from "@/lib/useDialogFocus";
import {
  MATRIX_COEFFICIENT_BOUNDS,
  MATRIX_VERSION,
  SECTORS,
  type Sector,
  type SectorSensitivity,
  type SensitivityMatrix,
} from "@/lib/types";

interface AuditDrawerProps {
  open: boolean;
  matrix: SensitivityMatrix;
  matrixModified: boolean;
  onUpdateCoefficient: (
    sector: Sector,
    key: keyof SectorSensitivity,
    value: number
  ) => void;
  onApplyMatrixPreset: (preset: SensitivityMatrix) => void;
  onResetMatrix: () => void;
  onClose: () => void;
}

const COEFF_COLUMNS: Array<{
  key: keyof SectorSensitivity;
  label: string;
  unit: string;
}> = [
  { key: "crudePer10Pct", label: "Crude", unit: "per +10%" },
  { key: "ratePer50Bps", label: "Rate", unit: "per +50 bps" },
  { key: "inrPer1Pct", label: "INR", unit: "per +1% weak" },
  { key: "globalPer10PctDrop", label: "Global", unit: "per -10% drop" },
];

export function AuditDrawer({
  open,
  matrix,
  matrixModified,
  onUpdateCoefficient,
  onApplyMatrixPreset,
  onResetMatrix,
  onClose,
}: AuditDrawerProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [cellError, setCellError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Clear stale unsaved drafts whenever drawer closes
  useEffect(() => {
    if (!open) {
      setDrafts({});
      setCellError(null);
    }
  }, [open]);

  useDialogFocus(open, panelRef, onClose);

  if (!open) return null;

  const handleCellChange = (
    sector: Sector,
    key: keyof SectorSensitivity,
    raw: string
  ) => {
    const id = `${sector}:${key}`;
    setDrafts((prev) => ({ ...prev, [id]: raw }));
    setCellError(null);

    if (raw.trim() === "" || raw === "-" || raw === "." || raw === "-.") {
      return;
    }

    const num = Number(raw);
    if (!Number.isFinite(num)) {
      setCellError(`${sector} ${key}: enter a finite number.`);
      return;
    }
    if (
      num < MATRIX_COEFFICIENT_BOUNDS.min ||
      num > MATRIX_COEFFICIENT_BOUNDS.max
    ) {
      setCellError(
        `Coefficients must be between ${MATRIX_COEFFICIENT_BOUNDS.min} and +${MATRIX_COEFFICIENT_BOUNDS.max}.`
      );
      return;
    }
    onUpdateCoefficient(sector, key, num);
  };

  const handleCellBlur = (sector: Sector, key: keyof SectorSensitivity) => {
    const id = `${sector}:${key}`;
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setCellError(null);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-drawer-title"
    >
      <button
        type="button"
        aria-label="Close drawer backdrop"
        className="flex-1 cursor-default"
        onClick={onClose}
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        className="flex h-full w-full max-w-3xl flex-col border-l border-borderSubtle bg-bg shadow-2xl outline-none"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 border-b border-borderSubtle bg-panel px-5 py-4">
          <div>
            <h2
              id="audit-drawer-title"
              className="text-base font-semibold text-white"
            >
              Audit Math &amp; Sector Sensitivity Matrix
            </h2>
            <p className="text-xs text-slate-400">
              {MATRIX_VERSION} · Inspect the deterministic formula and edit
              coefficients
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Audit Math & Matrix drawer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-borderSubtle bg-bg text-slate-400 transition hover:border-slate-500 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:h-8 sm:w-8"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2.5 text-xs text-amber-200">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-warn"
              aria-hidden="true"
            />
            <span>{DISCLAIMER_TEXT}</span>
          </div>

          <div className="rounded-xl border border-borderSubtle bg-panel p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ai">
              1. Exact Deterministic Formula
            </h3>
            <pre className="overflow-x-auto rounded-lg border border-borderSubtle bg-bg p-3 font-mono text-xs leading-relaxed text-slate-200">
{`rawPct =
  (factors.crudePct / 10) * sensitivity.crudePer10Pct
  + (factors.rateBps / 50) * sensitivity.ratePer50Bps
  + factors.inrWeaknessPct * sensitivity.inrPer1Pct
  - (factors.globalEquityShockPct / 10) * sensitivity.globalPer10PctDrop

clampedPct = max(-45, min(45, rawPct))
changeINR  = Math.round(holding.valueINR * (clampedPct / 100))
afterINR   = holding.valueINR + changeINR
totalChangeINR = sum(breakdown.changeINR)  // exact ₹0 variance`}
            </pre>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Note on sign convention: The fourth term is subtracted because{" "}
              <code className="rounded bg-bg px-1 py-0.5 font-mono text-slate-200">
                globalPer10PctDrop
              </code>{" "}
              defines each sector&apos;s move when global equities{" "}
              <strong>fall by 10%</strong>. For example, at{" "}
              <code className="font-mono text-slate-200">-10.00%</code> global
              equities, Gold (+3.0) rises +3.00% and IT (-9.5) drops -9.50%.
            </p>
          </div>

          <div className="rounded-xl border border-borderSubtle bg-panel p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ai">
              2. Macro Factor Units &amp; Sign Conventions
            </h3>
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-borderSubtle bg-bg/70 p-2.5">
                <p className="font-semibold text-white">crudePct [-40%, +60%]</p>
                <p className="text-[11px] text-slate-400">
                  Brent crude % move. Positive = oil spike.
                </p>
              </div>
              <div className="rounded-lg border border-borderSubtle bg-bg/70 p-2.5">
                <p className="font-semibold text-white">
                  rateBps [-150, +200 bps]
                </p>
                <p className="text-[11px] text-slate-400">
                  RBI repo rate move. Positive = rate hike.
                </p>
              </div>
              <div className="rounded-lg border border-borderSubtle bg-bg/70 p-2.5">
                <p className="font-semibold text-white">
                  inrWeaknessPct [-5%, +12%]
                </p>
                <p className="text-[11px] text-slate-400">
                  USD/INR move. Positive = weaker Rupee.
                </p>
              </div>
              <div className="rounded-lg border border-borderSubtle bg-bg/70 p-2.5">
                <p className="font-semibold text-white">
                  globalEquityShockPct [-30%, +15%]
                </p>
                <p className="text-[11px] text-slate-400">
                  Global equities. Negative = sell-off; positive = rally.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-borderSubtle bg-panel p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ai">
                  3. Sector Sensitivity Matrix (Editable)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Bounded to [{MATRIX_COEFFICIENT_BOUNDS.min}, +
                  {MATRIX_COEFFICIENT_BOUNDS.max}]. Edits persist locally and
                  travel in Share Links as compact diffs.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDrafts({});
                    setCellError(null);
                    onApplyMatrixPreset(STRESS_CYCLE_MATRIX);
                  }}
                  title="Illustrative higher-beta stress-cycle assumptions (educational only, not live regression)"
                  className="inline-flex min-h-[38px] items-center rounded-md border border-warn/40 bg-warn/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 transition hover:bg-warn/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[32px]"
                >
                  Stress-Cycle Preset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrafts({});
                    setCellError(null);
                    onResetMatrix();
                  }}
                  disabled={!matrixModified}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-borderSubtle bg-bg px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-warn/60 hover:text-warn focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-40 sm:min-h-[32px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Defaults
                </button>
              </div>
            </div>

            {cellError && (
              <p
                role="alert"
                className="mb-2 rounded border border-drawdown/40 bg-drawdown/10 px-2.5 py-1.5 text-xs text-rose-200"
              >
                {cellError}
              </p>
            )}

            <div className="overflow-x-auto rounded-lg border border-borderSubtle">
              <table className="w-full min-w-[540px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-borderSubtle bg-bg/90 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-3 py-2 text-left">Sector</th>
                    {COEFF_COLUMNS.map((col) => (
                      <th key={col.key} className="px-2 py-2 text-right">
                        <div>{col.label}</div>
                        <div className="font-normal normal-case text-slate-500">
                          {col.unit}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderSubtle/70">
                  {SECTORS.map((sector) => (
                    <tr key={sector} className="bg-panel">
                      <td className="px-3 py-2 font-medium text-slate-200">
                        {sector}
                      </td>
                      {COEFF_COLUMNS.map((col) => {
                        const id = `${sector}:${col.key}`;
                        const currentVal = matrix[sector][col.key];
                        const defaultVal =
                          DEFAULT_SENSITIVITY_MATRIX[sector][col.key];
                        const modified = Math.abs(currentVal - defaultVal) > 1e-6;
                        return (
                          <td key={col.key} className="px-2 py-1.5 text-right">
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`${sector} ${col.label} sensitivity`}
                              value={drafts[id] ?? String(currentVal)}
                              onChange={(e) =>
                                handleCellChange(
                                  sector,
                                  col.key,
                                  e.target.value
                                )
                              }
                              onBlur={() => handleCellBlur(sector, col.key)}
                              className={`min-h-[38px] w-20 rounded border px-2 py-1 text-right font-mono text-xs tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[30px] ${
                                modified
                                  ? "border-warn/60 bg-warn/10 text-amber-200 focus:border-warn"
                                  : "border-borderSubtle bg-bg text-slate-200 focus:border-ai"
                              }`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
