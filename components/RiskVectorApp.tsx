"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import {
  buildFallbackInsight,
  computeHeuristicRiskScore,
  scoreToRiskLevel,
} from "@/lib/fallback";
import {
  DEFAULT_FACTORS,
  DEFAULT_PORTFOLIO,
  PRESET_SCENARIOS,
  findMatchingPreset,
} from "@/lib/scenarios";
import {
  loadPersistedHoldings,
  loadPersistedMatrix,
  loadRunHistory,
  savePersistedHoldings,
  savePersistedMatrix,
  saveRunHistory,
  type SavedRunSnapshot,
} from "@/lib/storage";
import {
  DEFAULT_SENSITIVITY_MATRIX,
  cloneSensitivityMatrix,
  runStressTest,
  simulateHedge,
} from "@/lib/stressEngine";
import {
  SECTORS,
  type AIInsight,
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
import { Header } from "./Header";
import { HedgeComparison } from "./HedgeComparison";
import { ImpactChart } from "./ImpactChart";
import { KPISection } from "./KPISection";
import { MacroSliders } from "./MacroSliders";
import { PortfolioBuilder } from "./PortfolioBuilder";
import { RunHistory } from "./RunHistory";
import { ScenarioComparison } from "./ScenarioComparison";
import { ScenarioControls } from "./ScenarioControls";
import { ScenarioParser } from "./ScenarioParser";
import { SectorAllocationChart } from "./SectorAllocationChart";

interface RiskVectorAppProps {
  initialAiConfigured: boolean;
  initialAiModel: string | null;
}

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
  const [auditOpen, setAuditOpen] = useState(false);
  const [hasPortfolioErrors, setHasPortfolioErrors] = useState(false);
  const [liveStatusMsg, setLiveStatusMsg] = useState("");
  const hydratedRef = useRef(false);

  // Client-only validated hydration from localStorage (zero SSR mismatch)
  useEffect(() => {
    const savedHoldings = loadPersistedHoldings();
    if (savedHoldings && savedHoldings.length > 0) {
      setHoldings(savedHoldings);
    }
    const savedMatrix = loadPersistedMatrix();
    if (savedMatrix) {
      setMatrix(savedMatrix);
    }
    const savedRuns = loadRunHistory();
    if (savedRuns.length > 0) {
      setRunHistory(savedRuns);
    }
    hydratedRef.current = true;
  }, []);

  // Persist holdings after initial hydration
  useEffect(() => {
    if (!hydratedRef.current) return;
    savePersistedHoldings(holdings);
  }, [holdings]);

  // Persist custom sensitivity matrix after initial hydration
  useEffect(() => {
    if (!hydratedRef.current) return;
    const modified = !isMatrixEqual(matrix, DEFAULT_SENSITIVITY_MATRIX);
    savePersistedMatrix(modified ? matrix : null);
  }, [matrix]);

  // Persist run history after initial hydration
  useEffect(() => {
    if (!hydratedRef.current) return;
    saveRunHistory(runHistory);
  }, [runHistory]);

  // Initial SSR-safe deterministic baseline & rule-based diagnostic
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

  // Live deterministic calculation on every edit (< 1ms typically)
  const liveMath = useMemo(
    () => runStressTest(holdings, factors, scenarioLabel, matrix),
    [holdings, factors, scenarioLabel, matrix]
  );

  const liveInputSignature = useMemo(
    () => buildInputSignature(holdings, factors, scenarioLabel, matrix),
    [holdings, factors, scenarioLabel, matrix]
  );

  // Last completed analysis (server Gemini or deterministic fallback)
  const [analysisInsight, setAnalysisInsight] =
    useState<AIInsight>(initialInsight);
  const [analysisSource, setAnalysisSource] =
    useState<InsightSource>("fallback");
  const [analysisModel, setAnalysisModel] = useState<string | null>(
    initialAiModel
  );
  const [fallbackReason, setFallbackReason] = useState<string | null>(
    initialAiConfigured
      ? "Showing deterministic baseline preview. Click Analyze with AI to query Gemini."
      : "GEMINI_API_KEY is not configured; using deterministic rule-based diagnostics."
  );
  const [analyzedSignature, setAnalyzedSignature] =
    useState<string>(initialSignature);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Track active header mode
  const [headerAiMode, setHeaderAiMode] = useState<InsightSource>(
    initialAiConfigured ? "gemini" : "fallback"
  );

  // Hedge simulation state (strictly separate from live holdings until explicitly approved)
  const [simulation, setSimulation] =
    useState<HedgeSimulationSuccess | null>(null);
  const [activeHedgeKey, setActiveHedgeKey] = useState<string | null>(null);
  const [simulationError, setSimulationError] = useState<string | null>(null);

  // Track latest request ID to avoid race conditions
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

  // Always show fresh deterministic heuristic score when stale so KPI stays truthful,
  // while noting clearly that the AI diagnostic is outdated.
  const displayedRiskScore = isStale
    ? computeHeuristicRiskScore(liveMath)
    : analysisInsight.riskScore;
  const displayedRiskLevel = isStale
    ? scoreToRiskLevel(displayedRiskScore)
    : analysisInsight.riskLevel;

  const clearSimulation = () => {
    setSimulation(null);
    setActiveHedgeKey(null);
    setSimulationError(null);
  };

  const handleChangeHoldings = (next: Holding[]) => {
    setHoldings(next);
    clearSimulation();
  };

  const handleResetSample = () => {
    setHoldings(DEFAULT_PORTFOLIO.map((h) => ({ ...h })));
    clearSimulation();
  };

  const handleSelectPreset = (preset: PresetScenario) => {
    setFactors({ ...preset.factors });
    setScenarioLabel(preset.label);
    clearSimulation();
  };

  const handleChangeFactor = (key: keyof MacroShockFactors, value: number) => {
    setFactors((prev) => {
      const next = { ...prev, [key]: value };
      const matched = findMatchingPreset(next);
      setScenarioLabel(matched ? matched.label : "Custom Macro Scenario");
      return next;
    });
    clearSimulation();
  };

  const handleResetFactors = () => {
    setFactors({ ...DEFAULT_FACTORS });
    setScenarioLabel("Baseline (No Shock)");
    clearSimulation();
  };

  const handleParsedScenario = (parsed: ParseScenarioResponse) => {
    setFactors({ ...parsed.factors });
    setScenarioLabel(parsed.scenarioLabel);
    clearSimulation();
    setLiveStatusMsg(
      `Parsed scenario "${parsed.scenarioLabel}". Click Analyze with AI to refresh diagnostics.`
    );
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

  const recordRunSnapshot = (
    res: StressTestResponse["mathResult"],
    insight: AIInsight,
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
      riskScore: insight.riskScore,
      riskLevel: insight.riskLevel,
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

  const handleAnalyze = async () => {
    if (holdings.length === 0 || hasPortfolioErrors) return;

    const seq = ++requestSeqRef.current;
    const targetSignature = liveInputSignature;
    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const payload = {
        holdings,
        factors,
        scenarioLabel,
        ...(matrixModified ? { customMatrix: matrix } : {}),
      };

      const res = await fetch("/api/stress-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
      setAnalysisInsight(data.aiInsight);
      setAnalysisSource(data.source);
      setAnalysisModel(data.model ?? initialAiModel);
      setFallbackReason(data.fallbackReason ?? null);
      setAnalyzedSignature(targetSignature);
      setHeaderAiMode(data.source);
      recordRunSnapshot(data.mathResult, data.aiInsight, data.source);
      setLiveStatusMsg(
        `Analysis completed via ${data.source === "gemini" ? "Gemini AI" : "rule-based fallback"}. Risk score ${data.aiInsight.riskScore} (${data.aiInsight.riskLevel}).`
      );
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      // Graceful client-side offline fallback so app stays completely usable
      const fallback = buildFallbackInsight(liveMath);
      setAnalysisInsight(fallback);
      setAnalysisSource("fallback");
      setHeaderAiMode("fallback");
      setFallbackReason(
        err instanceof Error
          ? `${err.message} Switched to local deterministic fallback.`
          : "Network error; switched to local deterministic fallback."
      );
      setAnalyzedSignature(targetSignature);
      recordRunSnapshot(liveMath, fallback, "fallback");
      setAnalysisError(
        "Server API could not be reached — displaying verified offline rule-based diagnostics."
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setIsAnalyzing(false);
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
    // Apply cloned holdings explicitly, preserve exact capital, mark analysis stale
    setHoldings(simulation.hedgedHoldings.map((h) => ({ ...h })));
    setSimulation(null);
    setActiveHedgeKey(null);
    setSimulationError(null);
    setLiveStatusMsg(
      "Simulated hedge applied to portfolio. Click Analyze with AI to refresh diagnostics."
    );
  };

  return (
    <div className="min-h-screen bg-bg text-slate-200">
      <div className="sr-only" aria-live="polite">
        {liveStatusMsg}
      </div>

      <Header
        aiMode={headerAiMode}
        aiModel={analysisModel}
        matrixModified={matrixModified}
        onOpenAudit={() => setAuditOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[400px_1fr] xl:grid-cols-[430px_1fr]">
          {/* LEFT PANEL — Portfolio & Scenario Controls */}
          <div className="space-y-4">
            <PortfolioBuilder
              holdings={holdings}
              onChangeHoldings={handleChangeHoldings}
              onResetSample={handleResetSample}
              onValidationChange={setHasPortfolioErrors}
            />

            <ScenarioControls
              activeFactors={factors}
              onSelectPreset={handleSelectPreset}
            />

            <MacroSliders
              factors={factors}
              scenarioLabel={scenarioLabel}
              onChangeFactor={handleChangeFactor}
              onResetFactors={handleResetFactors}
              onAnalyze={handleAnalyze}
              isAnalyzing={isAnalyzing}
              isStale={isStale}
              canAnalyze={holdings.length > 0 && !hasPortfolioErrors}
            />

            {hasPortfolioErrors && (
              <p
                role="alert"
                className="flex items-center gap-1.5 rounded-lg border border-drawdown/40 bg-drawdown/10 px-3 py-2 text-xs text-rose-200"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Fix invalid holding value(s) above before running AI analysis.
              </p>
            )}

            <ScenarioParser onParsed={handleParsedScenario} />

            <RunHistory
              runs={runHistory}
              onLoadRun={handleLoadRun}
              onClearHistory={() => setRunHistory([])}
            />
          </div>

          {/* RIGHT PANEL — Results & Decision Support */}
          <div className="min-w-0 space-y-4">
            {analysisError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-amber-200"
              >
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-warn"
                  aria-hidden="true"
                />
                <span>{analysisError}</span>
              </div>
            )}

            <KPISection
              result={liveMath}
              riskScore={displayedRiskScore}
              riskLevel={displayedRiskLevel}
              isStale={isStale}
            />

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

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <ErrorBoundary label="Per-Holding Impact Chart">
                <ImpactChart breakdown={liveMath.breakdown} />
              </ErrorBoundary>
              <ErrorBoundary label="Sector Allocation Chart">
                <SectorAllocationChart
                  sectorImpacts={liveMath.sectorImpacts}
                  largestSector={liveMath.largestSector}
                  largestSectorWeightPct={liveMath.largestSectorWeightPct}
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
                onSelectPreset={handleSelectPreset}
              />
            </ErrorBoundary>

            <ErrorBoundary label="AI Risk Diagnosis">
              <AIDiagnosis
                insight={analysisInsight}
                source={analysisSource}
                model={analysisModel}
                fallbackReason={fallbackReason}
                isStale={isStale}
                isAnalyzing={isAnalyzing}
                activeSectors={activeSectors}
                activeHedgeKey={activeHedgeKey}
                onSimulateHedge={handleSimulateHedge}
                onReanalyze={handleAnalyze}
              />
            </ErrorBoundary>
          </div>
        </div>
      </main>

      <footer className="mt-8 border-t border-borderSubtle bg-panel/40">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 py-4 text-center text-[11px] text-slate-500 sm:flex-row sm:px-6 sm:text-left">
          <p>
            <strong className="font-semibold text-slate-300">RiskVector</strong>{" "}
            — Research &amp; Educational Prototype. No live NSE/BSE market feeds
            or personalized investment advice.
          </p>
          <p className="font-mono text-[10px] text-slate-600">
            Deterministic engine single source of truth · Exact ₹1
            reconciliation · Local auto-save
          </p>
        </div>
      </footer>

      <AuditDrawer
        open={auditOpen}
        matrix={matrix}
        matrixModified={matrixModified}
        onUpdateCoefficient={handleUpdateCoefficient}
        onResetMatrix={handleResetMatrix}
        onClose={() => setAuditOpen(false)}
      />
    </div>
  );
}
