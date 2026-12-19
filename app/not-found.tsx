import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 text-slate-200">
      <div className="w-full max-w-md rounded-xl border border-borderSubtle bg-panel p-6 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-ai">
          404
        </p>
        <h1 className="mt-2 text-lg font-semibold text-white">
          Page not found
        </h1>
        <p className="mt-2 text-xs text-slate-400">
          The route you requested does not exist in RiskVector.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-borderSubtle bg-panelAlt px-4 py-2 text-xs font-medium text-slate-100 transition hover:border-ai/60 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Stress-Tester
        </Link>
      </div>
    </div>
  );
}
