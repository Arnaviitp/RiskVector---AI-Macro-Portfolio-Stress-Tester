"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 text-slate-200">
      <div className="w-full max-w-md rounded-xl border border-drawdown/40 bg-panel p-6 text-center shadow-xl">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-drawdown/40 bg-drawdown/10 text-drawdown">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-semibold text-white">
          Something went wrong
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          An unexpected error interrupted RiskVector. Your saved portfolio data
          remains safe in your browser.
        </p>
        {error.digest && (
          <p className="mt-2 font-mono text-[10px] text-slate-500">
            Ref: {error.digest}
          </p>
        )}
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-ai/50 bg-ai/15 px-4 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-ai/25"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reload Workspace
        </button>
      </div>
    </div>
  );
}
