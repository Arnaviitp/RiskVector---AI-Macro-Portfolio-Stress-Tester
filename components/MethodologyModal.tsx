"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Database, Lock, Trash2, X } from "lucide-react";
import { DISCLAIMER_TEXT } from "@/lib/scenarios";
import { MATRIX_VERSION } from "@/lib/types";

interface MethodologyModalProps {
  open: boolean;
  onClose: () => void;
  onClearLocalData: () => void;
}

export function MethodologyModal({
  open,
  onClose,
  onClearLocalData,
}: MethodologyModalProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-modal-title"
    >
      <button
        type="button"
        aria-label="Close methodology modal backdrop"
        className="fixed inset-0 cursor-default"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-borderSubtle bg-bg shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-borderSubtle bg-panel px-5 py-4">
          <div>
            <h2
              id="methodology-modal-title"
              className="text-base font-semibold text-white"
            >
              Methodology, Data &amp; Privacy
            </h2>
            <p className="font-mono text-[11px] text-ai">{MATRIX_VERSION}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Methodology, Data & Privacy dialog"
            className="rounded-lg border border-borderSubtle bg-bg p-1.5 text-slate-400 transition hover:border-slate-500 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-5 text-xs leading-relaxed text-slate-300">
          <div className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2.5 text-amber-200">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-warn"
              aria-hidden="true"
            />
            <span>{DISCLAIMER_TEXT}</span>
          </div>

          <section className="rounded-xl border border-borderSubtle bg-panel p-4">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ai">
              Linear Factor Model &amp; Limitations
            </h3>
            <p className="mb-2">
              Each holding&apos;s percentage shock is computed deterministically
              using a four-factor linear sensitivity formula clamped to{" "}
              <code className="rounded bg-bg px-1 py-0.5 font-mono text-slate-100">
                [-45.00%, +45.00%]
              </code>
              . Portfolio totals sum already-rounded Rupee impacts directly to
              maintain exact ₹0 reconciliation variance.
            </p>
            <ul className="list-disc space-y-1 pl-4 text-slate-400">
              <li>
                No convexity, options Greeks, F&amp;O leverage, margin calls, or
                dividend/tax effects are modeled.
              </li>
              <li>
                Default betas ({MATRIX_VERSION}) are static, illustrative
                research assumptions — not live NSE/BSE feeds or empirically
                calibrated regressions.
              </li>
              <li>
                Real-world sector correlations shift sharply during liquidity
                crises, policy surprises, and geopolitical escalations.
              </li>
            </ul>
          </section>

          <section className="rounded-xl border border-borderSubtle bg-panel p-4">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ai">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <h3>AI API Data Disclosure</h3>
            </div>
            <p className="text-slate-300">
              No personal identity data or API keys are ever exposed in the
              browser. When you click{" "}
              <strong className="text-white">Analyze with AI</strong>, only
              aggregated sector weights, computed Rupee totals, factor
              contributions, and shock assumptions are sent server-side to
              Gemini (with <code className="font-mono text-slate-100">store: false</code>
              ); raw holding names stay local and are not sent to Gemini.
              Natural-language scenario text is sent only when you click{" "}
              <strong className="text-white">Parse Scenario</strong>.
            </p>
          </section>

          <section className="rounded-xl border border-borderSubtle bg-panel p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ai">
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <h3>Local Browser Storage</h3>
            </div>
            <p className="mb-3 text-slate-400">
              Your portfolio holdings, custom sensitivity matrix overrides, and
              recent analysis snapshots auto-save strictly in this browser&apos;s{" "}
              <code className="font-mono text-slate-200">localStorage</code>{" "}
              (there is no server database or user account).
            </p>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-drawdown/40 bg-drawdown/10 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-drawdown/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Local Data
              </button>
            ) : (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-drawdown/50 bg-drawdown/10 px-3 py-1.5">
                <span className="text-rose-200">
                  Clear saved holdings, matrix, and history?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearLocalData();
                    setConfirmClear(false);
                    onClose();
                  }}
                  className="rounded bg-drawdown px-2 py-0.5 font-semibold text-white hover:bg-rose-500"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded px-2 py-0.5 text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
