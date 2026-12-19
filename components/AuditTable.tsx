"use client";

import { Fragment, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileJson,
  Printer,
} from "lucide-react";
import { exportAuditReportToCsv } from "@/lib/csv";
import { formatINR, formatPct, formatSignedINR } from "@/lib/format";
import type { AIInsight, InsightSource, StressResult } from "@/lib/types";

interface AuditTableProps {
  result: StressResult;
  insight?: AIInsight;
  source?: InsightSource;
}

export function AuditTable({ result, insight, source }: AuditTableProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const sumBefore = result.breakdown.reduce((s, r) => s + r.valueINR, 0);
  const sumImpact = result.breakdown.reduce((s, r) => s + r.changeINR, 0);
  const sumAfter = result.breakdown.reduce((s, r) => s + r.afterINR, 0);
  const varianceINR = result.totalChangeINR - sumImpact;
  const reconciled =
    varianceINR === 0 &&
    sumBefore === result.totalPortfolioINR &&
    sumAfter === result.postShockPortfolioINR &&
    result.totalChangeINR === result.cushionINR - result.grossLossINR;

  const toggleRow = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportAuditCsv = () => {
    if (result.breakdown.length === 0) return;
    const csv = exportAuditReportToCsv(result);
    triggerDownload(
      "riskvector-audit-report.csv",
      csv,
      "text/csv;charset=utf-8;"
    );
  };

  const handleExportJson = () => {
    if (result.breakdown.length === 0) return;
    const payload = {
      disclaimer:
        "Hypothetical Scenario Assumptions — Educational Only, Not Live Forecasts or Investment Advice.",
      exportedAt: new Date().toISOString(),
      source: source ?? "fallback",
      mathResult: result,
      aiInsight: insight ?? null,
    };
    triggerDownload(
      "riskvector-report.json",
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8;"
    );
  };

  return (
    <section
      aria-labelledby="audit-table-heading"
      className="rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="audit-table-heading"
            className="text-sm font-semibold text-white"
          >
            Holding-Level Audit Table
          </h2>
          <p className="text-xs text-slate-400">
            Click any holding row to inspect its exact 4-factor contribution
            breakdown
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {result.breakdown.length > 0 && (
            <span
              aria-label={`Reconciliation variance: ${formatSignedINR(varianceINR)}`}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums ${
                reconciled
                  ? "border-cushion/40 bg-cushion/10 text-cushion"
                  : "border-drawdown/40 bg-drawdown/10 text-drawdown"
              }`}
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {reconciled
                ? "Exact ₹0 Variance"
                : `Variance: ${formatSignedINR(varianceINR)}`}
            </span>
          )}

          {result.breakdown.length > 0 && (
            <div className="no-print flex items-center gap-1">
              <button
                type="button"
                onClick={handleExportAuditCsv}
                className="inline-flex items-center gap-1 rounded-md border border-borderSubtle bg-panelAlt px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-ai/50 hover:text-white"
                title="Download full holding & factor audit CSV (formula-safe)"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                Audit CSV
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1 rounded-md border border-borderSubtle bg-panelAlt px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-ai/50 hover:text-white"
                title="Download structured JSON report"
              >
                <FileJson className="h-3 w-3" aria-hidden="true" />
                JSON
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-md border border-borderSubtle bg-panelAlt px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-ai/50 hover:text-white"
                title="Print or save PDF report"
              >
                <Printer className="h-3 w-3" aria-hidden="true" />
                PDF
              </button>
            </div>
          )}
        </div>
      </div>

      {result.breakdown.length === 0 ? (
        <div className="rounded-lg border border-dashed border-borderSubtle px-4 py-8 text-center text-xs text-slate-500">
          No holdings to audit.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borderSubtle">
          <table className="w-full min-w-[620px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-borderSubtle bg-bg/90 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-3 py-2.5">Holding</th>
                <th className="px-3 py-2.5">Sector</th>
                <th className="px-3 py-2.5 text-right">Before</th>
                <th className="px-3 py-2.5 text-right">Shock %</th>
                <th className="px-3 py-2.5 text-right">Impact</th>
                <th className="px-3 py-2.5 text-right">After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderSubtle/70 bg-panel">
              {result.breakdown.map((row) => {
                const isNeg = row.changeINR < 0;
                const isPos = row.changeINR > 0;
                const isExpanded = expandedIds.has(row.id);
                return (
                  <Fragment key={row.id}>
                    <tr
                      onClick={() => toggleRow(row.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleRow(row.id);
                        }
                      }}
                      tabIndex={0}
                      aria-expanded={isExpanded}
                      className="cursor-pointer transition hover:bg-panelAlt/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ai"
                    >
                      <td className="px-3 py-2 font-medium text-slate-100">
                        <span className="inline-flex items-center gap-1.5">
                          {isExpanded ? (
                            <ChevronDown
                              className="h-3.5 w-3.5 text-ai"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="h-3.5 w-3.5 text-slate-500"
                              aria-hidden="true"
                            />
                          )}
                          <span>{row.name}</span>
                        </span>
                        {row.isSynthetic && (
                          <span className="ml-1.5 rounded bg-ai/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-ai">
                            Sim
                          </span>
                        )}
                        {row.wasClamped && (
                          <span
                            className="ml-1.5 rounded bg-warn/15 px-1 py-0.5 text-[9px] font-semibold text-warn"
                            title={`Raw move ${formatPct(row.rawPctChange, 1, true)} clamped to ±45%`}
                          >
                            Cap
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-slate-400">{row.sector}</td>
                      <td className="px-3 py-2 text-right font-mono text-slate-200 tabular-nums">
                        {formatINR(row.valueINR)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-mono tabular-nums ${
                          isNeg
                            ? "text-drawdown"
                            : isPos
                              ? "text-cushion"
                              : "text-slate-400"
                        }`}
                      >
                        {formatPct(row.clampedPctChange, 2, true)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-mono font-semibold tabular-nums ${
                          isNeg
                            ? "text-drawdown"
                            : isPos
                              ? "text-cushion"
                              : "text-slate-400"
                        }`}
                      >
                        {formatSignedINR(row.changeINR)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-100 tabular-nums">
                        {formatINR(row.afterINR)}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-bg/80">
                        <td colSpan={6} className="px-6 py-2.5">
                          <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-5">
                            <div className="rounded border border-borderSubtle bg-panel px-2.5 py-1.5">
                              <span className="block text-[9px] uppercase tracking-wider text-slate-500">
                                Crude Impact
                              </span>
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  row.contributions.crudePct < 0
                                    ? "text-drawdown"
                                    : row.contributions.crudePct > 0
                                      ? "text-cushion"
                                      : "text-slate-300"
                                }`}
                              >
                                {formatPct(row.contributions.crudePct, 2, true)}
                              </span>
                            </div>
                            <div className="rounded border border-borderSubtle bg-panel px-2.5 py-1.5">
                              <span className="block text-[9px] uppercase tracking-wider text-slate-500">
                                Rate Impact
                              </span>
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  row.contributions.ratePct < 0
                                    ? "text-drawdown"
                                    : row.contributions.ratePct > 0
                                      ? "text-cushion"
                                      : "text-slate-300"
                                }`}
                              >
                                {formatPct(row.contributions.ratePct, 2, true)}
                              </span>
                            </div>
                            <div className="rounded border border-borderSubtle bg-panel px-2.5 py-1.5">
                              <span className="block text-[9px] uppercase tracking-wider text-slate-500">
                                USD/INR Impact
                              </span>
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  row.contributions.inrPct < 0
                                    ? "text-drawdown"
                                    : row.contributions.inrPct > 0
                                      ? "text-cushion"
                                      : "text-slate-300"
                                }`}
                              >
                                {formatPct(row.contributions.inrPct, 2, true)}
                              </span>
                            </div>
                            <div className="rounded border border-borderSubtle bg-panel px-2.5 py-1.5">
                              <span className="block text-[9px] uppercase tracking-wider text-slate-500">
                                Global Equity
                              </span>
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  row.contributions.globalPct < 0
                                    ? "text-drawdown"
                                    : row.contributions.globalPct > 0
                                      ? "text-cushion"
                                      : "text-slate-300"
                                }`}
                              >
                                {formatPct(row.contributions.globalPct, 2, true)}
                              </span>
                            </div>
                            <div className="col-span-2 rounded border border-ai/30 bg-ai/5 px-2.5 py-1.5 sm:col-span-1">
                              <span className="block text-[9px] uppercase tracking-wider text-ai">
                                Sum (Raw)
                              </span>
                              <span className="font-mono font-semibold text-white tabular-nums">
                                {formatPct(row.rawPctChange, 2, true)}
                                {row.wasClamped ? " → cap" : ""}
                              </span>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-700 bg-bg/90 font-semibold text-white">
                <td className="px-3 py-2.5" colSpan={2}>
                  Total Portfolio
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                  {formatINR(result.totalPortfolioINR)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono tabular-nums ${
                    result.totalChangeINR < 0
                      ? "text-drawdown"
                      : result.totalChangeINR > 0
                        ? "text-cushion"
                        : "text-slate-300"
                  }`}
                >
                  {formatPct(result.netImpactPct, 2, true)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono tabular-nums ${
                    result.totalChangeINR < 0
                      ? "text-drawdown"
                      : result.totalChangeINR > 0
                        ? "text-cushion"
                        : "text-slate-300"
                  }`}
                >
                  {formatSignedINR(result.totalChangeINR)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                  {formatINR(result.postShockPortfolioINR)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
