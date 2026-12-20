"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Calculator,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import {
  buildFallbackInsight,
  computeHeuristicRiskScore,
  parseScenarioFallback,
  scoreToRiskLevel,
} from "@/lib/fallback";
import { formatPct, formatSignedINR } from "@/lib/format";
import {
  DEFAULT_FACTORS,
  DEFAULT_PORTFOLIO,
  PRESET_SCENARIOS,
  findMatchingPreset,
} from "@/lib/scenarios";
import { decodeShareState, encodeShareState } from "@/lib/shareLink";
import {
  clearAllPersistedData,
  loadPersistedHoldings,
  loadPersistedMatrix,
  loadRunHistory,
  loadViewMode,
  loadWelcomeDismissed,
  savePersistedHoldings,
  savePersistedMatrix,
  saveRunHistory,
  saveViewMode,
  saveWelcomeDismissed,
  type SavedRunSnapshot,
  type ViewMode,
} from "@/lib/storage";
import {
  DEFAULT_SENSITIVITY_MATRIX,
  cloneSensitivityMatrix,
  runStressTest,
  simulateHedge,
} from "@/lib/stressEngine";
import {
  MATRIX_VERSION,
  SECTORS,
  type AIInsight,
  type AIStatusState,
  type HedgeIdea,
  type HedgeSimulationSuccess,
  type Holding,
  type InsightSource,
  type MacroShockFactors,
  type ParseScenarioResponse,
  type PresetScenario,
  type Sector,
  type SectorSensitivity,
  type SensitivityMatrix,
  type StressTestResponse,
} from "@/lib/types";
import { AIDiagnosis } from "./AIDiagnosis";
import { AuditDrawer } from "./AuditDrawer";
import { AuditTable } from "./AuditTable";
import { ErrorBoundary } from "./ErrorBoundary";
import { FactorBreakdownCard } from "./FactorBreakdownCard";
import { Header } from "./Header";
import { HedgeComparison } from "./HedgeComparison";
import { HeroVerdict } from "./HeroVerdict";
import { ImpactChart } from "./ImpactChart";
import { KPISection } from "./KPISection";
import { MethodologyModal } from "./MethodologyModal";
import { PortfolioBuilder } from "./PortfolioBuilder";
import { RunHistory } from "./RunHistory";
import { ScenarioComparison } from "./ScenarioComparison";
import { ScenarioStudio } from "./ScenarioStudio";
import { SectorAllocationChart } from "./SectorAllocationChart";

interface RiskVectorAppProps {
  initialAiConfigured: boolean;
  initialAiModel: string | null;
}

type SimpleTab = "overview" | "compare" | "audit";

const INITIAL_PRESET = PRESET_SCENARIOS[0]!;

function isMatrixEqual(a: SensitivityMatrix, b: SensitivityMatrix): boolean {
  for (const sector of SECTORS) {
    const ra = a[sector];
    const rb = b[sector];
    if (
      Math.abs(ra.crudePer10Pct - rb.crudePer10Pct) > 1e-6 ||
      Math.abs(ra.ratePer50Bps - rb.ratePer50Bps) > 1e-6 ||
      Math.abs(ra.inrPer1Pct - rb.inrPer1Pct) > 1e-6 ||
      Math.abs(ra.globalPer10PctDrop - rb.globalPer10PctDrop) > 1e-6
    ) {
      return false;
    }
  }
  return true;
}

function buildInputSignature(
  holdings: readonly Holding[],
  factors: MacroShockFactors,
  scenarioLabel: string,
  matrix: SensitivityMatrix
): string {
  return JSON.stringify({
    holdings: holdings.map((h) => [h.id, h.name, h.sector, h.valueINR]),
    factors: [
      factors.crudePct,
      factors.rateBps,
      factors.inrWeaknessPct,
      factors.globalEquityShockPct,
    ],
    scenarioLabel,
    matrix,
  });
}

export function RiskVectorApp({
  initialAiConfigured,
  initialAiModel,
}: RiskVectorAppProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("simple");
  const [simpleTab, setSimpleTab] = useState<SimpleTab>("overview");
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);

  const [holdings, setHoldings] = useState<Holding[]>(() =>
    DEFAULT_PORTFOLIO.map((h) => ({ ...h }))
  );
  const [factors, setFactors] = useState<MacroShockFactors>({
    ...INITIAL_PRESET.factors,
  });
  const [scenarioLabel, setScenarioLabel] = useState<string>(
    INITIAL_PRESET.label
  );
  const [matrix, setMatrix] = useState<SensitivityMatrix>(() =>
    cloneSensitivityMatrix(DEFAULT_SENSITIVITY_MATRIX)
  );
  const [runHistory, setRunHistory] = useState<SavedRunSnapshot[]>([]);
  const [lastParsed, setLastParsed] = useState<ParseScenarioResponse | null>(
    null
  );

  const [auditOpen, setAuditOpen] = useState(false);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [hasPortfolioErrors, setHasPortfolioErrors] = useState(false);
  const [customEventText, setCustomEventText] = useState("");
  const [customTextError, setCustomTextError] = useState<string | null>(null);
  const [liveStatusMsg, setLiveStatusMsg] = useState("");
  const [shareCopied, setShareCopied] = useState(false);
  const [showStickyRibbon, setShowStickyRibbon] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(86);

  const hydratedRef = useRef(false);
  const resultSentinelRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  // Measure sticky header height dynamically so desktop ribbon never overlaps
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const updateHeight = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 0) setHeaderHeight(h);
    };
    updateHeight();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode]);

  // Client-only hydration: ?s= share link > localStorage, default Simple View
  useEffect(() => {
    setViewMode(loadViewMode());
    setWelcomeDismissed(loadWelcomeDismissed());

    const params = new URLSearchParams(window.location.search);
    const sharedParam = params.get("s");
    let loadedFromShare = false;

    if (sharedParam) {
      const decoded = decodeShareState(sharedParam);
      if (decoded) {
        setHoldings(decoded.holdings);
        setFactors(decoded.factors);
        setScenarioLabel(decoded.scenarioLabel);
        if (decoded.customMatrix) {
          setMatrix(decoded.customMatrix);
        }
        loadedFromShare = true;
        setLiveStatusMsg(
          `Loaded shared scenario "${decoded.scenarioLabel}" with ${decoded.holdings.length} holdings${decoded.customMatrix ? " and custom beta matrix" : ""}.`
        );
      }
    }

    if (!loadedFromShare) {
      const savedHoldings = loadPersistedHoldings();
      if (savedHoldings && savedHoldings.length > 0) {
        setHoldings(savedHoldings);
      }
    }

    const savedMatrix = loadPersistedMatrix();
    if (savedMatrix && !loadedFromShare) setMatrix(savedMatrix);

    const savedRuns = loadRunHistory();
    if (savedRuns.length > 0) setRunHistory(savedRuns);

    hydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    savePersistedHoldings(holdings);
  }, [holdings]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    const modified = !isMatrixEqual(matrix, DEFAULT_SENSITIVITY_MATRIX);
    savePersistedMatrix(modified ? matrix : null);
  }, [matrix]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveRunHistory(runHistory);
  }, [runHistory]);

  // Sticky summary ribbon when main hero/KPI strip scrolls out of view
  useEffect(() => {
    const el = resultSentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => setShowStickyRibbon(!entry?.isIntersecting),
      { threshold: 0.05, rootMargin: "-76px 0px 0px 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [viewMode]);

  const initialMath = useMemo(
    () =>
      runStressTest(
        DEFAULT_PORTFOLIO,
        INITIAL_PRESET.factors,
        INITIAL_PRESET.label,
        DEFAULT_SENSITIVITY_MATRIX
      ),
    []
  );
  const initialInsight = useMemo(
    () => buildFallbackInsight(initialMath),
    [initialMath]
  );
  const initialSignature = useMemo(
    () =>
      buildInputSignature(
        DEFAULT_PORTFOLIO,
        INITIAL_PRESET.factors,
        INITIAL_PRESET.label,
        DEFAULT_SENSITIVITY_MATRIX
      ),
    []
  );

  const liveMath = useMemo(
    () => runStressTest(holdings, factors, scenarioLabel, matrix),
    [holdings, factors, scenarioLabel, matrix]
  );
  const liveInputSignature = useMemo(
    () => buildInputSignature(holdings, factors, scenarioLabel, matrix),
    [holdings, factors, scenarioLabel, matrix]
  );

  const [analysisInsight, setAnalysisInsight] =
    useState<AIInsight>(initialInsight);
  const [analysisSource, setAnalysisSource] =
    useState<InsightSource>("fallback");
  const [analysisModel, setAnalysisModel] = useState<string | null>(
    initialAiModel
  );
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [hasRunAnalysis, setHasRunAnalysis] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(
    initialAiConfigured
      ? "Showing instant deterministic preview. Click Run AI Check for Gemini commentary."
      : "GEMINI_API_KEY is not configured; using deterministic rule-based diagnostics."
  );
  const [analyzedSignature, setAnalyzedSignature] =
    useState<string>(initialSignature);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [simulation, setSimulation] =
    useState<HedgeSimulationSuccess | null>(null);
  const [activeHedgeKey, setActiveHedgeKey] = useState<string | null>(null);
  const [simulationError, setSimulationError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  const matrixModified = useMemo(
    () => !isMatrixEqual(matrix, DEFAULT_SENSITIVITY_MATRIX),
    [matrix]
  );
  const isStale = analyzedSignature !== liveInputSignature;
  const activeSectors = useMemo(
    () => new Set<Sector>(holdings.map((h) => h.sector)),
    [holdings]
  );

  const aiStatus: AIStatusState = useMemo(() => {
    if (isAnalyzing) return "ai_loading";
    if (!initialAiConfigured) return "offline_fallback";
    if (!hasRunAnalysis) return "ai_ready_preview";
    if (analysisSource === "gemini") {
      return isStale ? "ai_live_stale" : "ai_live_fresh";
    }
    return "offline_fallback";
  }, [initialAiConfigured, isAnalyzing, hasRunAnalysis, analysisSource, isStale]);

  // Single deterministic heuristic risk score everywhere
  const displayedRiskScore = useMemo(
    () => computeHeuristicRiskScore(liveMath),
    [liveMath]
  );
  const displayedRiskLevel = useMemo(
    () => scoreToRiskLevel(displayedRiskScore),
    [displayedRiskScore]
  );

  const clearSimulation = () => {
    setSimulation(null);
    setActiveHedgeKey(null);
    setSimulationError(null);
  };

  const handleChangeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    saveViewMode(mode);
  };

  const handleDismissWelcome = () => {
    setWelcomeDismissed(true);
    saveWelcomeDismissed();
  };

  const handleChangeHoldings = (next: Holding[]) => {
    setHoldings(next);
    clearSimulation();
  };

  const handleResetSample = () => {
    setHoldings(DEFAULT_PORTFOLIO.map((h) => ({ ...h })));
    clearSimulation();
  };

  const handleSelectPreset = (
    preset: PresetScenario,
    jumpToOverview = false
  ) => {
    setFactors({ ...preset.factors });
    setScenarioLabel(preset.label);
    setLastParsed(null);
    clearSimulation();
    if (jumpToOverview && viewMode === "simple") {
      setSimpleTab("overview");
    }
  };

  const handleChangeFactor = (key: keyof MacroShockFactors, value: number) => {
    setFactors((prev) => {
      const next = { ...prev, [key]: value };
      const matched = findMatchingPreset(next);
      setScenarioLabel(matched ? matched.label : "Custom Scenario");
      return next;
    });
    setLastParsed(null);
    clearSimulation();
  };

  const handleResetFactors = () => {
    setFactors({ ...DEFAULT_FACTORS });
    setScenarioLabel("Baseline (No Shock)");
    setLastParsed(null);
    clearSimulation();
  };

  const handleUpdateCoefficient = (
    sector: Sector,
    key: keyof SectorSensitivity,
    value: number
  ) => {
    setMatrix((prev) => {
      const next = cloneSensitivityMatrix(prev);
      next[sector][key] = value;
      return next;
    });
    clearSimulation();
  };

  const handleResetMatrix = () => {
    setMatrix(cloneSensitivityMatrix(DEFAULT_SENSITIVITY_MATRIX));
    clearSimulation();
  };

  const handleApplyMatrixPreset = (preset: SensitivityMatrix) => {
    setMatrix(cloneSensitivityMatrix(preset));
    clearSimulation();
  };

  const handleClearLocalData = () => {
    clearAllPersistedData();
    setHoldings(DEFAULT_PORTFOLIO.map((h) => ({ ...h })));
    setFactors({ ...INITIAL_PRESET.factors });
    setScenarioLabel(INITIAL_PRESET.label);
    setMatrix(cloneSensitivityMatrix(DEFAULT_SENSITIVITY_MATRIX));
    setRunHistory([]);
    setLastParsed(null);
    setCustomEventText("");
    setCustomTextError(null);
    setViewMode("simple");
    setSimpleTab("overview");
    setWelcomeDismissed(false);
    setAnalysisInsight(initialInsight);
    setAnalysisSource("fallback");
    setHasRunAnalysis(false);
    setAnalyzedAt(null);
    setAnalyzedSignature(initialSignature);
    clearSimulation();
    if (window.location.search) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    setLiveStatusMsg("Cleared local browser data and restored sample portfolio.");
  };

  const handleShareLink = async () => {
    const encoded = encodeShareState({
      holdings,
      factors,
      scenarioLabel,
      ...(matrixModified ? { customMatrix: matrix } : {}),
    });
    if (!encoded) {
      setAnalysisError(
        "Portfolio is too large or empty to encode into a shareable URL."
      );
      return;
    }
    const url = `${window.location.origin}${window.location.pathname}?s=${encoded}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setLiveStatusMsg(
        matrixModified
          ? "Copied shareable scenario link including custom sensitivity matrix."
          : "Copied shareable scenario link to clipboard."
      );
      setTimeout(() => setShareCopied(false), 2200);
    } catch {
      window.history.replaceState({}, "", `?s=${encoded}`);
      setShareCopied(true);
      setLiveStatusMsg("Updated browser URL with shareable scenario link.");
      setTimeout(() => setShareCopied(false), 2200);
    }
  };

  const recordRunSnapshot = (
    res: StressTestResponse["mathResult"],
    score: number,
    level: AIInsight["riskLevel"],
    source: InsightSource
  ) => {
    const snap: SavedRunSnapshot = {
      id: `run-${Date.now().toString(36)}`,
      timestampIso: new Date().toISOString(),
      scenarioLabel: res.scenarioLabel,
      factors: { ...res.factors },
      totalPortfolioINR: res.totalPortfolioINR,
      totalChangeINR: res.totalChangeINR,
      drawdownPct: res.drawdownPct,
      riskScore: score,
      riskLevel: level,
      source,
    };
    setRunHistory((prev) => {
      const deduped = prev.filter(
        (r) =>
          !(
            r.scenarioLabel === snap.scenarioLabel &&
            r.totalChangeINR === snap.totalChangeINR &&
            r.totalPortfolioINR === snap.totalPortfolioINR
          )
      );
      return [snap, ...deduped].slice(0, 8);
    });
  };

  const handleLoadRun = (run: SavedRunSnapshot) => {
    setFactors({ ...run.factors });
    setScenarioLabel(run.scenarioLabel);
    clearSimulation();
  };

  /**
   * Unified one-click AI Check:
   * - If custom event text is provided, translates it via /api/parse-scenario first
   *   (gracefully falling back to keyword parser), updates factors, then calls /api/stress-test.
   * - If empty, analyzes the currently active preset/sliders directly.
   */
  const handleRunAICheck = async (eventTextOverride?: string) => {
    if (holdings.length === 0 || hasPortfolioErrors) return;

    const effectiveText = (
      eventTextOverride !== undefined ? eventTextOverride : customEventText
    ).trim();

    if (effectiveText.length > 0 && effectiveText.length < 3) {
      setCustomTextError(
        "Enter at least 3 characters or clear the box to analyze the active preset."
      );
      return;
    }

    setCustomTextError(null);
    const seq = ++requestSeqRef.current;
    setIsAnalyzing(true);
    setAnalysisError(null);
    clearSimulation();

    let targetFactors = factors;
    let targetLabel = scenarioLabel;

    try {
      if (effectiveText.length >= 3) {
        setBusyLabel("Translating event…");
        let parsed: ParseScenarioResponse;
        try {
          const pRes = await fetch("/api/parse-scenario", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: effectiveText }),
          });
          if (!pRes.ok) {
            throw new Error(`Parser returned status ${pRes.status}.`);
          }
          parsed = (await pRes.json()) as ParseScenarioResponse;
        } catch {
          parsed = parseScenarioFallback(effectiveText);
          parsed.fallbackReason =
            "Network unavailable; used local offline keyword parser.";
        }

        if (seq !== requestSeqRef.current) return;
        targetFactors = parsed.factors;
        targetLabel = parsed.scenarioLabel;
        setFactors({ ...parsed.factors });
        setScenarioLabel(parsed.scenarioLabel);
        setLastParsed(parsed);
      }

      setBusyLabel("Analyzing portfolio…");
      const targetSignature = buildInputSignature(
        holdings,
        targetFactors,
        targetLabel,
        matrix
      );

      const res = await fetch("/api/stress-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          holdings,
          factors: targetFactors,
          scenarioLabel: targetLabel,
          ...(matrixModified ? { customMatrix: matrix } : {}),
        }),
      });

      if (seq !== requestSeqRef.current) return;

      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          errBody?.error ?? `Server returned status ${res.status}.`
        );
      }

      const data = (await res.json()) as StressTestResponse;
      const detScore = computeHeuristicRiskScore(data.mathResult);
      const detLevel = scoreToRiskLevel(detScore);

      setAnalysisInsight(data.aiInsight);
      setAnalysisSource(data.source);
      setAnalysisModel(data.model ?? initialAiModel);
      setAnalyzedAt(data.analyzedAt ?? new Date().toISOString());
      setHasRunAnalysis(true);
      setFallbackReason(data.fallbackReason ?? null);
      setAnalyzedSignature(targetSignature);
      recordRunSnapshot(data.mathResult, detScore, detLevel, data.source);
      if (viewMode === "simple") {
        setSimpleTab("overview");
      }
      setLiveStatusMsg(
        `AI check completed via ${data.source === "gemini" ? "Gemini" : "Offline Mode"}. Net impact ${formatSignedINR(data.mathResult.totalChangeINR)}.`
      );
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      const targetMath = runStressTest(
        holdings,
        targetFactors,
        targetLabel,
        matrix
      );
      const fallback = buildFallbackInsight(targetMath);
      const targetSig = buildInputSignature(
        holdings,
        targetFactors,
        targetLabel,
        matrix
      );
      setAnalysisInsight(fallback);
      setAnalysisSource("fallback");
      setAnalyzedAt(new Date().toISOString());
      setHasRunAnalysis(true);
      setFallbackReason(
        err instanceof Error
          ? `${err.message} Switched to offline rule-based fallback.`
          : "Network error; switched to offline rule-based fallback."
      );
      setAnalyzedSignature(targetSig);
      recordRunSnapshot(
        targetMath,
        fallback.riskScore,
        fallback.riskLevel,
        "fallback"
      );
      setAnalysisError(
        "Server API could not be reached — displaying verified offline diagnostics."
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setIsAnalyzing(false);
        setBusyLabel(null);
      }
    }
  };

  const handleSimulateHedge = (hedge: HedgeIdea, key: string) => {
    setSimulationError(null);
    const outcome = simulateHedge(
      holdings,
      hedge,
      factors,
      scenarioLabel,
      matrix
    );
    if (!outcome.ok) {
      setSimulation(null);
      setActiveHedgeKey(null);
      setSimulationError(outcome.reason);
      return;
    }
    setSimulation(outcome);
    setActiveHedgeKey(key);
  };

  const handleKeepHedgeChanges = () => {
    if (!simulation) return;
    setHoldings(simulation.hedgedHoldings.map((h) => ({ ...h })));
    setSimulation(null);
    setActiveHedgeKey(null);
    setSimulationError(null);
    setLiveStatusMsg(
      "Applied simulated fix to portfolio. Click Run AI Check to refresh diagnostics."
    );
  };

  const isSimple = viewMode === "simple";

  return (
    <div className="min-h-screen bg-bg text-slate-200">
      <div className="sr-only" aria-live="polite">
        {liveStatusMsg}
      </div>

      <Header
        ref={headerRef}
        viewMode={viewMode}
        onChangeViewMode={handleChangeViewMode}
        aiStatus={aiStatus}
        matrixModified={matrixModified}
        shareCopied={shareCopied}
        onShareLink={handleShareLink}
        onOpenAudit={() => setAuditOpen(true)}
        onOpenMethodology={() => setMethodologyOpen(true)}
      />

      {/* Sticky Compact Summary Ribbon — docked under header on desktop, bottom bar on mobile */}
      {showStickyRibbon && (
        <div
          role="region"
          aria-label="Compact scenario summary"
          style={
            {
              "--rv-header-h": `${Math.ceil(headerHeight)}px`,
            } as React.CSSProperties
          }
          className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-borderSubtle bg-panel/95 backdrop-blur-sm lg:sticky lg:inset-x-auto lg:bottom-auto lg:top-[var(--rv-header-h)] lg:border-b lg:border-t-0"
        >
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2 text-xs sm:px-6">
            <div className="flex min-w-0 items-center gap-x-3 gap-y-0.5">
              <span className="max-w-[130px] truncate font-semibold text-white sm:max-w-[220px]">
                {scenarioLabel}
              </span>
              <span
                className={`shrink-0 font-mono font-semibold tabular-nums ${
                  liveMath.totalChangeINR < 0
                    ? "text-drawdown"
                    : liveMath.totalChangeINR > 0
                      ? "text-cushion"
                      : "text-slate-200"
                }`}
              >
                {formatSignedINR(liveMath.totalChangeINR)}
              </span>
              <span className="hidden font-mono text-slate-300 tabular-nums sm:inline">
                DD {formatPct(liveMath.drawdownPct, 2, false)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleRunAICheck()}
              disabled={isAnalyzing || holdings.length === 0 || hasPortfolioErrors}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-md border border-ai/60 bg-ai/15 px-3 py-1 text-[11px] font-semibold text-cyan-100 transition hover:bg-ai/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-50 sm:min-h-[34px]"
            >
              {isAnalyzing ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3 w-3 text-ai" aria-hidden="true" />
              )}
              <span>{isStale ? "Re-run AI Check" : "Run AI Check"}</span>
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {/* Dismissible First-Time Welcome Strip */}
        {!welcomeDismissed && (
          <div className="no-print mb-4 flex items-center justify-between gap-3 rounded-xl border border-ai/25 bg-ai/5 px-4 py-2.5 text-xs text-slate-200">
            <p>
              Start with our ₹10L sample or type your own Indian stocks below —
              Rupee math updates live on your device.
            </p>
            <button
              type="button"
              onClick={handleDismissWelcome}
              aria-label="Dismiss welcome message"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-panel hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:h-8 sm:w-8"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Print-only Scenario Assumptions Header */}
        <div className="mb-4 hidden rounded-lg border border-slate-300 p-3 text-xs print:block">
          <p className="font-semibold">
            Scenario: {scenarioLabel} ({MATRIX_VERSION})
          </p>
          <p>
            Crude {formatPct(factors.crudePct, 2, true)} · RBI Repo{" "}
            {factors.rateBps >= 0 ? `+${factors.rateBps}` : factors.rateBps} bps
            · USD/INR {formatPct(factors.inrWeaknessPct, 2, true)} · Global
            Equities {formatPct(factors.globalEquityShockPct, 2, true)}
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[410px_1fr] xl:grid-cols-[440px_1fr]">
          {/* LEFT COLUMN — Step 1 & Step 2 */}
          <div className="no-print space-y-4">
            <PortfolioBuilder
              holdings={holdings}
              stepLabel={isSimple ? "1. Your Portfolio" : "Portfolio Builder"}
              onChangeHoldings={handleChangeHoldings}
              onResetSample={handleResetSample}
              onValidationChange={setHasPortfolioErrors}
            />

            {hasPortfolioErrors && (
              <p
                role="alert"
                className="flex items-center gap-1.5 rounded-lg border border-drawdown/40 bg-drawdown/10 px-3 py-2 text-xs text-rose-200"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                Fix invalid holding value(s) above before running AI check.
              </p>
            )}

            <ScenarioStudio
              stepLabel={
                isSimple ? "2. Pick a What-If Crisis" : "Scenario & Macro Shocks"
              }
              factors={factors}
              scenarioLabel={scenarioLabel}
              customText={customEventText}
              customTextError={customTextError}
              defaultSlidersOpen={!isSimple}
              isBusy={isAnalyzing}
              busyLabel={busyLabel}
              isStale={isStale}
              canAnalyze={holdings.length > 0 && !hasPortfolioErrors}
              lastParsed={lastParsed}
              onChangeCustomText={(text) => {
                setCustomEventText(text);
                if (customTextError) setCustomTextError(null);
              }}
              onSelectPreset={(p) => {
                setCustomTextError(null);
                handleSelectPreset(p, false);
              }}
              onChangeFactor={handleChangeFactor}
              onResetFactors={handleResetFactors}
              onRunAICheck={handleRunAICheck}
            />

            <RunHistory
              runs={runHistory}
              onLoadRun={handleLoadRun}
              onClearHistory={() => setRunHistory([])}
            />
          </div>

          {/* RIGHT COLUMN — Results */}
          <div className="min-w-0 space-y-4">
            {analysisError && (
              <div
                role="alert"
                className="no-print flex items-center gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-amber-200"
              >
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-warn"
                  aria-hidden="true"
                />
                <span>{analysisError}</span>
              </div>
            )}

            {isSimple ? (
              <>
                <div ref={resultSentinelRef}>
                  <HeroVerdict
                    result={liveMath}
                    riskScore={displayedRiskScore}
                    riskLevel={displayedRiskLevel}
                  />
                </div>

                {/* 3 Clean Horizontal Tabs */}
                <div
                  role="tablist"
                  aria-label="Result sections"
                  className="no-print relative z-10 grid grid-cols-3 gap-1 rounded-xl border border-borderSubtle bg-panel p-1"
                >
                  {(
                    [
                      {
                        id: "overview",
                        short: "Overview",
                        label: "Overview & Fixes",
                      },
                      {
                        id: "compare",
                        short: "Compare (5)",
                        label: "Compare All 5 Crises",
                      },
                      {
                        id: "audit",
                        short: "Audit",
                        label: "Full Audit & Sectors",
                      },
                    ] as const
                  ).map((tab) => {
                    const active = simpleTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSimpleTab(tab.id)}
                        className={`min-h-[42px] whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:px-3 ${
                          active
                            ? "bg-ai/20 text-white"
                            : "text-slate-400 hover:bg-panelAlt hover:text-slate-200"
                        }`}
                      >
                        <span className="sm:hidden">{tab.short}</span>
                        <span className="hidden sm:inline">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Tab Content */}
                <div className="space-y-4 print:hidden">
                  {simpleTab === "overview" && (
                    <>
                      {simulation && (
                        <HedgeComparison
                          simulation={simulation}
                          onKeepChanges={handleKeepHedgeChanges}
                          onDiscard={clearSimulation}
                        />
                      )}
                      {simulationError && (
                        <div
                          role="alert"
                          className="flex items-center gap-2 rounded-lg border border-drawdown/40 bg-drawdown/10 px-3 py-2 text-xs text-rose-200"
                        >
                          <AlertCircle
                            className="h-4 w-4 shrink-0 text-drawdown"
                            aria-hidden="true"
                          />
                          <span>{simulationError}</span>
                        </div>
                      )}
                      <ErrorBoundary label="Factor Risk Attribution">
                        <FactorBreakdownCard result={liveMath} />
                      </ErrorBoundary>
                      <ErrorBoundary label="Per-Holding Impact Chart">
                        <ImpactChart breakdown={liveMath.breakdown} />
                      </ErrorBoundary>
                      <ErrorBoundary label="AI Risk Diagnosis">
                        <AIDiagnosis
                          insight={analysisInsight}
                          aiStatus={aiStatus}
                          model={analysisModel}
                          analyzedAt={analyzedAt}
                          fallbackReason={fallbackReason}
                          isStale={isStale}
                          isAnalyzing={isAnalyzing}
                          totalPortfolioINR={liveMath.totalPortfolioINR}
                          sectorImpacts={liveMath.sectorImpacts}
                          activeSectors={activeSectors}
                          activeHedgeKey={activeHedgeKey}
                          hedgeButtonLabel="Preview This Fix"
                          onSimulateHedge={handleSimulateHedge}
                          onReanalyze={() => handleRunAICheck("")}
                        />
                      </ErrorBoundary>
                    </>
                  )}

                  {simpleTab === "compare" && (
                    <ErrorBoundary label="Scenario Comparison Matrix">
                      <ScenarioComparison
                        holdings={holdings}
                        matrix={matrix}
                        activeFactors={factors}
                        onSelectPreset={(p) => handleSelectPreset(p, true)}
                      />
                    </ErrorBoundary>
                  )}

                  {simpleTab === "audit" && (
                    <>
                      <ErrorBoundary label="Sector Allocation Chart">
                        <SectorAllocationChart
                          sectorImpacts={liveMath.sectorImpacts}
                          largestSectors={liveMath.largestSectors}
                          largestSectorLabel={liveMath.largestSectorLabel}
                          largestSectorWeightPct={
                            liveMath.largestSectorWeightPct
                          }
                          topTwoWeightPct={liveMath.topTwoWeightPct}
                          hhi={liveMath.hhi}
                          hhiLevel={liveMath.hhiLevel}
                        />
                      </ErrorBoundary>
                      <ErrorBoundary label="Holding Audit Table">
                        <AuditTable
                          result={liveMath}
                          insight={analysisInsight}
                          source={analysisSource}
                        />
                      </ErrorBoundary>
                    </>
                  )}
                </div>

                {/* Always include full Audit + Diagnosis in @media print even from Simple View */}
                <div className="hidden space-y-4 print:block">
                  <KPISection
                    result={liveMath}
                    riskScore={displayedRiskScore}
                    riskLevel={displayedRiskLevel}
                    isStale={isStale}
                  />
                  <FactorBreakdownCard result={liveMath} />
                  <SectorAllocationChart
                    sectorImpacts={liveMath.sectorImpacts}
                    largestSectors={liveMath.largestSectors}
                    largestSectorLabel={liveMath.largestSectorLabel}
                    largestSectorWeightPct={liveMath.largestSectorWeightPct}
                    topTwoWeightPct={liveMath.topTwoWeightPct}
                    hhi={liveMath.hhi}
                    hhiLevel={liveMath.hhiLevel}
                  />
                  <AuditTable
                    result={liveMath}
                    insight={analysisInsight}
                    source={analysisSource}
                  />
                  <AIDiagnosis
                    insight={analysisInsight}
                    aiStatus={aiStatus}
                    model={analysisModel}
                    analyzedAt={analyzedAt}
                    fallbackReason={fallbackReason}
                    isStale={isStale}
                    isAnalyzing={isAnalyzing}
                    totalPortfolioINR={liveMath.totalPortfolioINR}
                    sectorImpacts={liveMath.sectorImpacts}
                    activeSectors={activeSectors}
                    activeHedgeKey={activeHedgeKey}
                    onSimulateHedge={handleSimulateHedge}
                    onReanalyze={() => handleRunAICheck("")}
                  />
                </div>
              </>
            ) : (
              /* PRO / AUDIT VIEW — Full Quant Cockpit */
              <>
                <div ref={resultSentinelRef}>
                  <KPISection
                    result={liveMath}
                    riskScore={displayedRiskScore}
                    riskLevel={displayedRiskLevel}
                    isStale={isStale}
                  />
                </div>

                {simulation && (
                  <HedgeComparison
                    simulation={simulation}
                    onKeepChanges={handleKeepHedgeChanges}
                    onDiscard={clearSimulation}
                  />
                )}

                {simulationError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-drawdown/40 bg-drawdown/10 px-3 py-2 text-xs text-rose-200"
                  >
                    <AlertCircle
                      className="h-4 w-4 shrink-0 text-drawdown"
                      aria-hidden="true"
                    />
                    <span>{simulationError}</span>
                  </div>
                )}

                <ErrorBoundary label="Factor Risk Attribution">
                  <FactorBreakdownCard result={liveMath} />
                </ErrorBoundary>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  <ErrorBoundary label="Per-Holding Impact Chart">
                    <ImpactChart breakdown={liveMath.breakdown} />
                  </ErrorBoundary>
                  <ErrorBoundary label="Sector Allocation Chart">
                    <SectorAllocationChart
                      sectorImpacts={liveMath.sectorImpacts}
                      largestSectors={liveMath.largestSectors}
                      largestSectorLabel={liveMath.largestSectorLabel}
                      largestSectorWeightPct={liveMath.largestSectorWeightPct}
                      topTwoWeightPct={liveMath.topTwoWeightPct}
                      hhi={liveMath.hhi}
                      hhiLevel={liveMath.hhiLevel}
                    />
                  </ErrorBoundary>
                </div>

                <ErrorBoundary label="Holding Audit Table">
                  <AuditTable
                    result={liveMath}
                    insight={analysisInsight}
                    source={analysisSource}
                  />
                </ErrorBoundary>

                <ErrorBoundary label="Scenario Comparison Matrix">
                  <ScenarioComparison
                    holdings={holdings}
                    matrix={matrix}
                    activeFactors={factors}
                    onSelectPreset={(p) => handleSelectPreset(p, false)}
                  />
                </ErrorBoundary>

                <ErrorBoundary label="AI Risk Diagnosis">
                  <AIDiagnosis
                    insight={analysisInsight}
                    aiStatus={aiStatus}
                    model={analysisModel}
                    analyzedAt={analyzedAt}
                    fallbackReason={fallbackReason}
                    isStale={isStale}
                    isAnalyzing={isAnalyzing}
                    totalPortfolioINR={liveMath.totalPortfolioINR}
                    sectorImpacts={liveMath.sectorImpacts}
                    activeSectors={activeSectors}
                    activeHedgeKey={activeHedgeKey}
                    hedgeButtonLabel="Simulate This Hedge"
                    onSimulateHedge={handleSimulateHedge}
                    onReanalyze={() => handleRunAICheck("")}
                  />
                </ErrorBoundary>
              </>
            )}
          </div>
        </div>
      </main>

      <footer className="mt-8 border-t border-borderSubtle bg-panel/40 pb-20 lg:pb-0">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 py-4 text-center text-[11px] text-slate-500 sm:flex-row sm:px-6 sm:text-left">
          <p>
            <strong className="font-semibold text-slate-300">
              RISKVECTOR — Educational
            </strong>{" "}
            · No live NSE/BSE feeds or personalized investment advice.{" "}
            <span className="font-mono text-[10px] text-slate-600">
              {MATRIX_VERSION}
            </span>
          </p>
          <div className="no-print flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setAuditOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1 text-[11px] font-medium text-slate-300 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[34px]"
            >
              <Calculator className="h-3.5 w-3.5 text-ai" aria-hidden="true" />
              Audit Math &amp; Matrix
            </button>
            <button
              type="button"
              onClick={() => setMethodologyOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1 text-[11px] font-medium text-ai transition hover:text-cyan-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[34px]"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Methodology, Data &amp; Privacy
            </button>
          </div>
        </div>
      </footer>

      <AuditDrawer
        open={auditOpen}
        matrix={matrix}
        matrixModified={matrixModified}
        onUpdateCoefficient={handleUpdateCoefficient}
        onApplyMatrixPreset={handleApplyMatrixPreset}
        onResetMatrix={handleResetMatrix}
        onClose={() => setAuditOpen(false)}
      />

      <MethodologyModal
        open={methodologyOpen}
        onClose={() => setMethodologyOpen(false)}
        onClearLocalData={handleClearLocalData}
      />
    </div>
  );
}
