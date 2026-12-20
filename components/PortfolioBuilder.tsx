"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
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
import {
  STARTER_PORTFOLIOS,
  lookupIndianAsset,
  searchIndianAssets,
  type IndianAssetSuggestion,
} from "@/lib/indianAssets";
import { SECTORS, type Holding, type Sector } from "@/lib/types";

interface PortfolioBuilderProps {
  holdings: Holding[];
  stepLabel?: string;
  onChangeHoldings: (next: Holding[]) => void;
  onResetSample: () => void;
  onValidationChange?: (hasErrors: boolean) => void;
}

export function PortfolioBuilder({
  holdings,
  stepLabel,
  onChangeHoldings,
  onResetSample,
  onValidationChange,
}: PortfolioBuilderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [newName, setNewName] = useState("");
  const [newSector, setNewSector] = useState<Sector>("IT");
  const [newValue, setNewValue] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [sectorAutoFilled, setSectorAutoFilled] = useState<Sector | null>(null);
  const [sectorManuallySet, setSectorManuallySet] = useState(false);
  const [selectedNote, setSelectedNote] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [csvFeedback, setCsvFeedback] = useState<{
    type: "error" | "success" | "warning";
    message: string;
  } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const [valueDrafts, setValueDrafts] = useState<Record<string, string>>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  const suggestions = useMemo(() => searchIndianAssets(newName, 6), [newName]);
  const totalINR = holdings.reduce((sum, h) => sum + h.valueINR, 0);

  // Close dropdown menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmingReset(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setConfirmingReset(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const updateRowErrors = (next: Record<string, string>) => {
    setRowErrors(next);
    onValidationChange?.(Object.keys(next).length > 0);
  };

  const handleSelectSuggestion = (asset: IndianAssetSuggestion) => {
    setNewName(asset.name);
    setNewSector(asset.sector);
    setSectorAutoFilled(asset.sector);
    setSectorManuallySet(false);
    setSelectedNote(asset.note ?? null);
    setShowSuggestions(false);
    setFormError(null);
  };

  const handleNewNameChange = (val: string) => {
    setNewName(val);
    setShowSuggestions(true);
    const exact = lookupIndianAsset(val);
    if (exact && !sectorManuallySet) {
      setNewSector(exact.sector);
      setSectorAutoFilled(exact.sector);
      setSelectedNote(exact.note ?? null);
    } else if (!exact) {
      setSectorAutoFilled(null);
      setSelectedNote(null);
    }
  };

  const handleAddHolding = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = newName.trim();
    if (!trimmedName) {
      setFormError("Type an Indian stock, ETF, or fund name.");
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

    const matched = lookupIndianAsset(trimmedName);
    const finalSector = sectorManuallySet
      ? newSector
      : matched
        ? matched.sector
        : newSector;
    const id = `holding-${Date.now().toString(36)}-${holdings.length + 1}`;
    onChangeHoldings([
      ...holdings,
      {
        id,
        name: trimmedName.slice(0, 100),
        sector: finalSector,
        valueINR: rounded,
      },
    ]);
    setNewName("");
    setNewValue("");
    setSectorAutoFilled(null);
    setSectorManuallySet(false);
    setSelectedNote(null);
    setShowSuggestions(false);
    setCsvFeedback(null);
  };

  const handleApplyStarter = (starterHoldings: Holding[]) => {
    setValueDrafts({});
    updateRowErrors({});
    setCsvFeedback(null);
    onChangeHoldings(starterHoldings.map((h) => ({ ...h })));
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
    setMenuOpen(false);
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
    setMenuOpen(false);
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
    setMenuOpen(false);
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
      updateRowErrors({});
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
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2
            id="portfolio-builder-heading"
            className="text-sm font-semibold text-white"
          >
            {stepLabel ?? "Portfolio Builder"}
          </h2>
          <p className="text-xs text-slate-400">
            Total:{" "}
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {formatINR(totalINR)}
            </span>{" "}
            ({holdings.length} {holdings.length === 1 ? "holding" : "holdings"})
          </p>
        </div>

        {/* Clean Import / More dropdown menu */}
        <div ref={menuRef} className="relative">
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
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setConfirmingReset(false);
            }}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-borderSubtle bg-panelAlt px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[36px]"
          >
            <span>Import / More</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 z-30 mt-1.5 w-48 rounded-lg border border-borderSubtle bg-bg p-1 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[38px] w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-200 transition hover:bg-panelAlt"
              >
                <Upload className="h-3.5 w-3.5 text-ai" aria-hidden="true" />
                Import CSV
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={handleExportCsv}
                className="flex min-h-[38px] w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-200 transition hover:bg-panelAlt"
              >
                <Download className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Export CSV
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={handleDownloadTemplate}
                className="flex min-h-[38px] w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-200 transition hover:bg-panelAlt"
              >
                <FileSpreadsheet
                  className="h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                Download Template
              </button>
              <div className="my-1 border-t border-borderSubtle" />
              {!confirmingReset ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setConfirmingReset(true)}
                  className="flex min-h-[38px] w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-warn transition hover:bg-warn/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Sample (₹10L)
                </button>
              ) : (
                <div className="flex items-center justify-between gap-1 rounded-md bg-warn/10 px-2.5 py-2 text-[11px]">
                  <span className="text-warn">Reset?</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setValueDrafts({});
                        updateRowErrors({});
                        setCsvFeedback(null);
                        setConfirmingReset(false);
                        setMenuOpen(false);
                        onResetSample();
                      }}
                      className="rounded bg-warn px-2 py-0.5 font-semibold text-bg hover:bg-amber-400"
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
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3 One-click Starter Portfolio Chips */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {STARTER_PORTFOLIOS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleApplyStarter(preset.holdings)}
            className="min-h-[40px] rounded-full border border-borderSubtle bg-bg/70 px-3 py-1 text-[11px] font-medium text-slate-300 transition hover:border-ai/60 hover:bg-ai/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[32px]"
          >
            {preset.label}
          </button>
        ))}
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
          Your portfolio is empty. Pick a starter chip above or type an Indian
          stock below.
        </div>
      ) : (
        <div className="mb-3 space-y-2">
          <div className="hidden grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.85fr)_36px] gap-2 px-1 text-[10px] font-medium uppercase tracking-wider text-slate-500 sm:grid">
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
                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.85fr)_36px]">
                  <div className="relative min-w-0">
                    <input
                      type="text"
                      value={h.name}
                      aria-label={`Holding name row ${rowIndex + 1}`}
                      onChange={(e) => handleNameChange(h.id, e.target.value)}
                      className={`min-h-[40px] w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-ai focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[34px] ${
                        h.isSynthetic ? "pr-12" : ""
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
                    className="min-h-[40px] w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2 py-1.5 text-xs text-slate-200 focus:border-ai focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[34px]"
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
                      className={`min-h-[40px] w-full min-w-0 rounded-md border bg-bg px-2.5 py-1.5 text-right font-mono text-xs text-slate-100 tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[34px] ${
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
                    className="inline-flex h-10 w-10 items-center justify-center justify-self-end rounded-md border border-transparent text-slate-500 transition hover:border-drawdown/40 hover:bg-drawdown/10 hover:text-drawdown focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:h-8 sm:w-8"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Holding Form with Indian Asset Autocomplete */}
      <form
        onSubmit={handleAddHolding}
        className="border-t border-borderSubtle pt-3"
      >
        <p className="mb-2 text-[11px] font-medium text-slate-400">
          Add stock, ETF, or mutual fund (auto-detects sector)
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <div className="relative sm:col-span-3">
            <input
              type="text"
              placeholder="Type e.g. Reliance, ONGC, BPCL, GoldBees, Parag Parikh…"
              aria-label="Search or enter holding name"
              value={newName}
              onChange={(e) => handleNewNameChange(e.target.value)}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
              maxLength={100}
              className="min-h-[40px] w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-ai focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            />
            {showSuggestions && suggestions.length > 0 && (
              <ul
                role="listbox"
                aria-label="Indian asset suggestions"
                className="absolute left-0 right-0 z-20 mt-1 max-h-56 overflow-y-auto rounded-lg border border-borderSubtle bg-bg p-1 shadow-xl"
              >
                {suggestions.map((asset) => (
                  <li key={asset.symbol}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectSuggestion(asset)}
                      className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition hover:bg-panelAlt"
                    >
                      <span className="min-w-0 truncate">
                        <strong className="font-medium text-white">
                          {asset.name}
                        </strong>{" "}
                        <span className="font-mono text-[10px] text-slate-500">
                          {asset.symbol} · {asset.kind}
                          {asset.note ? " · Proxy" : ""}
                        </span>
                      </span>
                      <span className="shrink-0 rounded border border-ai/30 bg-ai/10 px-1.5 py-0.5 text-[10px] text-cyan-200">
                        {asset.sector}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <select
            value={newSector}
            onChange={(e) => {
              setNewSector(e.target.value as Sector);
              setSectorAutoFilled(null);
              setSectorManuallySet(true);
              setSelectedNote(null);
            }}
            aria-label="New holding sector"
            className="min-h-[40px] w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2 py-1.5 text-xs text-slate-200 focus:border-ai focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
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
            aria-label="New holding value in Rupees"
            placeholder="₹ Value"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            className="min-h-[40px] w-full min-w-0 rounded-md border border-borderSubtle bg-bg px-2.5 py-1.5 text-right font-mono text-xs text-slate-100 placeholder-slate-500 tabular-nums focus:border-ai focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          />

          <button
            type="submit"
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1 rounded-md border border-ai/50 bg-ai/10 px-3.5 py-1.5 text-xs font-medium text-ai transition hover:bg-ai/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </div>

        {sectorAutoFilled && !sectorManuallySet && (
          <p className="mt-1.5 text-[10px] text-cyan-300">
            Auto-mapped to <strong>{sectorAutoFilled}</strong>
            {selectedNote ? ` — ${selectedNote}` : " (override anytime in dropdown)."}
          </p>
        )}
        {sectorManuallySet && newName.trim().length > 0 && (
          <p className="mt-1.5 text-[10px] text-slate-400">
            Custom sector override: <strong className="text-slate-200">{newSector}</strong>
          </p>
        )}

        {formError && (
          <p role="alert" className="mt-1.5 text-[11px] text-drawdown">
            {formError}
          </p>
        )}
      </form>
    </section>
  );
}
