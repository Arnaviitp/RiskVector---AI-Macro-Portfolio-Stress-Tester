"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  CSV_TEMPLATE,
  exportPortfolioToCsv,
  importPortfolioFromCsv,
} from "@/lib/csv";
import { formatINR } from "@/lib/format";
import { SECTORS, type Holding, type Sector } from "@/lib/types";

interface PortfolioBuilderProps {
  holdings: Holding[];
  onChangeHoldings: (next: Holding[]) => void;
  onResetSample: () => void;
  onValidationChange?: (hasErrors: boolean) => void;
}

export function PortfolioBuilder({
  holdings,
  onChangeHoldings,
  onResetSample,
  onValidationChange,
}: PortfolioBuilderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newName, setNewName] = useState("");
  const [newSector, setNewSector] = useState<Sector>("IT");
  const [newValue, setNewValue] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [csvFeedback, setCsvFeedback] = useState<{
    type: "error" | "success" | "warning";
    message: string;
  } | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  // Track raw string drafts per holding so invalid typing doesn't silently overwrite valid state
  const [valueDrafts, setValueDrafts] = useState<Record<string, string>>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  const updateRowErrors = (next: Record<string, string>) => {
    setRowErrors(next);
    onValidationChange?.(Object.keys(next).length > 0);
  };

  const totalINR = holdings.reduce((sum, h) => sum + h.valueINR, 0);

  const handleAddHolding = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = newName.trim();
    if (!trimmedName) {
      setFormError("Enter a holding name (e.g. Infosys, Nifty Bees).");
      return;
    }
    if (holdings.length >= 40) {
      setFormError("Maximum 40 holdings supported.");
      return;
    }

    const cleanedVal = newValue.replace(/[₹,\s]/g, "");
    const parsed = Number(cleanedVal);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError("Enter a positive Rupee value greater than ₹0.");
      return;
    }
    const rounded = Math.round(parsed);
    if (rounded <= 0) {
      setFormError("Holding value must be at least ₹1.");
      return;
    }

    const id = `holding-${Date.now().toString(36)}-${holdings.length + 1}`;
    onChangeHoldings([
      ...holdings,
      {
        id,
        name: trimmedName.slice(0, 100),
        sector: newSector,
        valueINR: rounded,
      },
    ]);
    setNewName("");
    setNewValue("");
    setCsvFeedback(null);
  };

  const handleNameChange = (id: string, value: string) => {
    const trimmed = value.slice(0, 100);
    onChangeHoldings(
      holdings.map((h) => (h.id === id ? { ...h, name: trimmed } : h))
    );
  };

  const handleSectorChange = (id: string, sector: Sector) => {
    onChangeHoldings(
      holdings.map((h) => (h.id === id ? { ...h, sector } : h))
    );
  };

  const handleValueDraftChange = (id: string, raw: string) => {
    setValueDrafts((prev) => ({ ...prev, [id]: raw }));
    const cleaned = raw.replace(/[₹,\s]/g, "");
    if (!cleaned) {
      updateRowErrors({ ...rowErrors, [id]: "Required (> ₹0)" });
      return;
    }
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num <= 0) {
      updateRowErrors({ ...rowErrors, [id]: "Must be > ₹0" });
      return;
    }
    const rounded = Math.round(num);
    if (rounded <= 0) {
      updateRowErrors({ ...rowErrors, [id]: "Min ₹1" });
      return;
    }
    if (rowErrors[id]) {
      const next = { ...rowErrors };
      delete next[id];
      updateRowErrors(next);
    }
    onChangeHoldings(
      holdings.map((h) => (h.id === id ? { ...h, valueINR: rounded } : h))
    );
  };

  const handleValueBlur = (id: string) => {
    setValueDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (rowErrors[id]) {
      const next = { ...rowErrors };
      delete next[id];
      updateRowErrors(next);
    }
  };

  const handleRemove = (id: string) => {
    onChangeHoldings(holdings.filter((h) => h.id !== id));
    handleValueBlur(id);
  };

  const handleDownloadTemplate = () => {
    setCsvFeedback(null);
    const blob = new Blob([CSV_TEMPLATE], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "riskvector-template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setCsvFeedback({
      type: "success",
      message: "Downloaded CSV template (Name, Sector, ValueINR).",
    });
  };

  const handleExportCsv = () => {
    setCsvFeedback(null);
    if (holdings.length === 0) {
      setCsvFeedback({
        type: "error",
        message: "Nothing to export — add at least one holding first.",
      });
      return;
    }
    const csv = exportPortfolioToCsv(holdings);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "riskvector-portfolio.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setCsvFeedback({
      type: "success",
      message: `Exported ${holdings.length} holdings (formula-safe CSV).`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setCsvFeedback(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 1024 * 1024) {
      setCsvFeedback({
        type: "error",
        message: "CSV file is too large (max 1 MB).",
      });
      return;
    }

    try {
      const text = await file.text();
      const result = importPortfolioFromCsv(text);
      if (!result.ok) {
        setCsvFeedback({ type: "error", message: result.error });
        return;
      }
      setValueDrafts({});
      setRowErrors({});
      onChangeHoldings(result.holdings);
      setCsvFeedback({
        type: result.warnings.length > 0 ? "warning" : "success",
        message:
          result.warnings.length > 0
            ? `Imported ${result.holdings.length} holdings. ${result.warnings.join(" ")}`
            : `Imported ${result.holdings.length} holdings from CSV.`,
      });
    } catch {
      setCsvFeedback({
        type: "error",
        message: "Could not read the selected CSV file.",
      });
    }
  };

  return (
    <section
      aria-labelledby="portfolio-builder-heading"
      className="no-print rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="portfolio-builder-heading"
            className="text-sm font-semibold text-white"
          >
            Portfolio Builder
          </h2>
          <p className="text-xs text-slate-400">
            Total Capital:{" "}
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {formatINR(totalINR)}
            </span>{" "}
            ({holdings.length} {holdings.length === 1 ? "holding" : "holdings"})
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1 rounded-md border border-borderSubtle bg-panelAlt px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            title="Download sample CSV template"
          >
            <FileSpreadsheet className="h-3 w-3" aria-hidden="true" />
            Template
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleImportFile}
            aria-label="Import portfolio CSV"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md border border-borderSubtle bg-panelAlt px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            title="Import CSV (Name, Sector, ValueINR)"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            Import
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 rounded-md border border-borderSubtle bg-panelAlt px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            title="Export formula-safe CSV"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            Export
          </button>
          {!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="inline-flex items-center gap-1 rounded-md border border-borderSubtle bg-panelAlt px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-warn/60 hover:text-warn"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset Sample (₹10L)
            </button>
          ) : (
            <div className="inline-flex items-center gap-1 rounded-md border border-warn/50 bg-warn/10 px-2 py-1 text-[11px]">
              <span className="text-warn">Replace?</span>
              <button
                type="button"
                onClick={() => {
                  setValueDrafts({});
                  setRowErrors({});
                  setCsvFeedback(null);
                  setConfirmingReset(false);
                  onResetSample();
                }}
                className="rounded bg-warn px-1.5 py-0.5 font-semibold text-bg hover:bg-amber-400"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="rounded px-1.5 py-0.5 text-slate-300 hover:text-white"
              >
                No
              </button>
            </div>
          )}
        </div>
      </div>

      {csvFeedback && (
        <div
          role="status"
          className={`mb-3 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs ${
            csvFeedback.type === "error"
              ? "border-drawdown/40 bg-drawdown/10 text-rose-200"
              : csvFeedback.type === "warning"
                ? "border-warn/40 bg-warn/10 text-amber-200"
                : "border-cushion/40 bg-cushion/10 text-emerald-200"
          }`}
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{csvFeedback.message}</span>
        </div>
      )}

      {/* Editable Holdings List */}
      {holdings.length === 0 ? (
        <div className="mb-3 rounded-lg border border-dashed border-borderSubtle bg-bg/60 px-3 py-6 text-center text-xs text-slate-400">
          Your portfolio is empty. Add a holding below, import a CSV, or click{" "}
          <span className="text-slate-200">Reset Sample (₹10L)</span>.
        </div>
      ) : (
        <div className="mb-3 space-y-2">
          <div className="hidden grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.85fr)_32px] gap-2 px-1 text-[10px] font-medium uppercase tracking-wider text-slate-500 sm:grid">
            <span>Holding</span>
            <span>Sector</span>
            <span className="text-right">Value (₹)</span>
            <span />
          </div>
          {holdings.map((h, rowIndex) => {
            const draft = valueDrafts[h.id];
            const err = rowErrors[h.id];
            return (
              <div
                key={h.id}
                className="rounded-lg border border-borderSubtle bg-bg/70 p-2 sm:border-transparent sm:bg-transparent sm:p-0"
              >
                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.85fr)_32px]">
                  <div className="relative min-w-0">
                    <input
                      type="text"
                      value={h.name}
                      aria-label={`Holding name row ${rowIndex + 1}`}
                      onChange={(e) => handleNameChange(h.id, e.target.value)}
                      className={`w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-ai focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        h.isSynthetic ? "pr-16" : ""
                      }`}
                    />
                    {h.isSynthetic && (
                      <span
                        className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 rounded bg-ai/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-ai"
                        title="Created from an approved hedge simulation"
                      >
                        Sim
                      </span>
                    )}
                  </div>

                  <select
                    value={h.sector}
                    aria-label={`Sector for ${h.name}`}
                    onChange={(e) =>
                      handleSectorChange(h.id, e.target.value as Sector)
                    }
                    className="w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2 py-1.5 text-xs text-slate-200 focus:border-ai focus:outline-none"
                  >
                    {SECTORS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>

                  <div className="relative min-w-0">
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Rupee value for ${h.name}`}
                      value={draft ?? String(h.valueINR)}
                      onChange={(e) =>
                        handleValueDraftChange(h.id, e.target.value)
                      }
                      onBlur={() => handleValueBlur(h.id)}
                      className={`w-full min-w-0 rounded-md border bg-bg px-2.5 py-1.5 text-right font-mono text-xs text-slate-100 tabular-nums focus:outline-none ${
                        err
                          ? "border-drawdown focus:border-drawdown"
                          : "border-borderSubtle focus:border-ai"
                      }`}
                    />
                    {err && (
                      <p className="mt-0.5 text-right text-[10px] text-drawdown">
                        {err}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemove(h.id)}
                    aria-label={`Remove ${h.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center justify-self-end rounded-md border border-transparent text-slate-500 transition hover:border-drawdown/40 hover:bg-drawdown/10 hover:text-drawdown"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Holding Form */}
      <form
        onSubmit={handleAddHolding}
        className="border-t border-borderSubtle pt-3"
      >
        <p className="mb-2 text-[11px] font-medium text-slate-400">
          Add Holding (NSE/BSE Equity, ETF, or Mutual Fund)
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <input
            type="text"
            placeholder="Holding name (e.g. Infosys)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={100}
            className="w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-ai focus:outline-none sm:col-span-3"
          />
          <select
            value={newSector}
            onChange={(e) => setNewSector(e.target.value as Sector)}
            aria-label="New holding sector"
            className="w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2 py-1.5 text-xs text-slate-200 focus:border-ai focus:outline-none"
          >
            {SECTORS.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>
          <input
            type="text"
            inputMode="numeric"
            placeholder="₹ Value"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            className="w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2.5 py-1.5 text-right font-mono text-xs text-slate-100 placeholder-slate-500 tabular-nums focus:border-ai focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center justify-center gap-1 rounded-md border border-ai/50 bg-ai/10 px-3 py-1.5 text-xs font-medium text-ai transition hover:bg-ai/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-ai"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </div>
        {formError && (
          <p role="alert" className="mt-1.5 text-[11px] text-drawdown">
            {formError}
          </p>
        )}
      </form>
    </section>
  );
}
