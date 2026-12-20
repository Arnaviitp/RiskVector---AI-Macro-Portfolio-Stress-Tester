"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Flame,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { formatBps, formatPct } from "@/lib/format";
import { PRESET_SCENARIOS, factorsMatch } from "@/lib/scenarios";
import {
  FACTOR_BOUNDS,
  type MacroShockFactors,
  type ParseScenarioResponse,
  type PresetScenario,
} from "@/lib/types";
import { HelpTooltip } from "./HelpTooltip";

interface ScenarioStudioProps {
  stepLabel?: string;
  factors: MacroShockFactors;
  scenarioLabel: string;
  customText: string;
  customTextError: string | null;
  defaultSlidersOpen: boolean;
  isBusy: boolean;
  busyLabel: string | null;
  isStale: boolean;
  canAnalyze: boolean;
  lastParsed: ParseScenarioResponse | null;
  onChangeCustomText: (text: string) => void;
  onSelectPreset: (preset: PresetScenario) => void;
  onChangeFactor: (key: keyof MacroShockFactors, value: number) => void;
  onResetFactors: () => void;
  onRunAICheck: (customEventText: string) => Promise<void>;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

const SLIDER_META: Array<{
  key: keyof MacroShockFactors;
  label: string;
  help: string;
  formatValue: (v: number) => string;
  plainHint: (v: number) => string;
}> = [
  {
    key: "crudePct",
    label: "Crude Oil (Brent)",
    help: "Positive = oil price spike; negative = oil price drop.",
    formatValue: (v) => formatPct(v, 2, true),
    plainHint: (v) =>
      v > 0 ? "Oil spike" : v < 0 ? "Oil drop" : "Unchanged",
  },
  {
    key: "rateBps",
    label: "RBI Repo Rate",
    help: "100 bps = 1.00% interest rate change. Positive = RBI rate hike; negative = rate cut.",
    formatValue: (v) => formatBps(v),
    plainHint: (v) => {
      if (v === 0) return "No rate move";
      const pct = (Math.abs(v) / 100).toFixed(2);
      return v > 0 ? `+${pct}% rate hike` : `−${pct}% rate cut`;
    },
  },
  {
    key: "inrWeaknessPct",
    label: "USD / INR Move",
    help: "Positive = weaker Rupee vs US Dollar (helps IT/Pharma exporters, hurts importers).",
    formatValue: (v) => formatPct(v, 2, true),
    plainHint: (v) =>
      v > 0 ? "Weaker INR" : v < 0 ? "Stronger INR" : "Unchanged",
  },
  {
    key: "globalEquityShockPct",
    label: "Global Equities",
    help: "Negative = global stock market sell-off; positive = global rally.",
    formatValue: (v) => formatPct(v, 2, true),
    plainHint: (v) =>
      v < 0 ? "Sell-off" : v > 0 ? "Market rally" : "Unchanged",
  },
];

export function ScenarioStudio({
  stepLabel,
  factors,
  scenarioLabel,
  customText,
  customTextError,
  defaultSlidersOpen,
  isBusy,
  busyLabel,
  isStale,
  canAnalyze,
  lastParsed,
  onChangeCustomText,
  onSelectPreset,
  onChangeFactor,
  onResetFactors,
  onRunAICheck,
}: ScenarioStudioProps) {
  const [slidersOpen, setSlidersOpen] = useState(defaultSlidersOpen);

  useEffect(() => {
    setSlidersOpen(defaultSlidersOpen);
  }, [defaultSlidersOpen]);

  // Client-only Web Speech API detection
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechLang, setSpeechLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
      setSpeechSupported(Boolean(ctor));
    }
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleVoice = () => {
    setMicError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) {
      setSpeechSupported(false);
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = speechLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onChangeCustomText(
            customText.trim().length > 0
              ? `${customText.trim()} ${transcript}`
              : transcript
          );
        }
      };
      rec.onerror = (event) => {
        setMicError(
          event.error === "not-allowed"
            ? "Microphone permission denied. Type your event instead."
            : `Voice input error (${event.error}).`
        );
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setMicError("Could not start voice recognition in this browser.");
      setListening(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAnalyze || isBusy) return;
    await onRunAICheck(customText.trim());
  };

  return (
    <section
      aria-labelledby="scenario-studio-heading"
      className="no-print rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Flame className="h-4 w-4 text-warn" aria-hidden="true" />
          <h2
            id="scenario-studio-heading"
            className="text-sm font-semibold text-white"
          >
            {stepLabel ?? "Scenario Controls"}
          </h2>
        </div>
        <span className="text-[10px] uppercase tracking-wider text-slate-500">
          Hypothetical
        </span>
      </div>

      {/* 5 Scannable Preset Cards — ONE clean badge + ONE plain subtitle */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PRESET_SCENARIOS.map((preset) => {
          const isActive = factorsMatch(factors, preset.factors);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onChangeCustomText("");
                onSelectPreset(preset);
              }}
              aria-pressed={isActive}
              aria-label={`${preset.name}: ${preset.shortTag}. ${preset.subtitle ?? ""}`}
              title={preset.description}
              className={`min-h-[56px] rounded-lg border px-3 py-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isActive
                  ? "border-ai bg-ai/10 text-white"
                  : "border-borderSubtle bg-bg/70 text-slate-200 hover:border-slate-500 hover:bg-panelAlt"
              } ${preset.id === "red-sea-hormuz" ? "sm:col-span-2" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold leading-snug">
                  {preset.name}
                </span>
                <span
                  className={`shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    isActive
                      ? "bg-ai/20 text-ai"
                      : "bg-panel text-slate-400"
                  }`}
                >
                  {preset.shortTag}
                </span>
              </div>
              {preset.subtitle && (
                <p className="mt-1 text-[10px] leading-snug text-slate-400">
                  {preset.subtitle}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Unified One-Click Event Box + Run AI Check */}
      <form
        onSubmit={handleSubmit}
        className="mt-3 space-y-2 border-t border-borderSubtle pt-3"
      >
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="unified-event-input"
            className="text-[11px] font-medium text-slate-300"
          >
            Describe any event (optional)
          </label>
          {speechSupported && (
            <div className="flex items-center gap-1">
              <select
                value={speechLang}
                onChange={(e) =>
                  setSpeechLang(e.target.value as "en-IN" | "hi-IN")
                }
                aria-label="Voice dictation language"
                className="rounded border border-borderSubtle bg-bg px-1.5 py-0.5 text-[10px] text-slate-300 focus:border-ai focus:outline-none"
              >
                <option value="en-IN">en-IN</option>
                <option value="hi-IN">hi-IN</option>
              </select>
              <button
                type="button"
                onClick={toggleVoice}
                aria-label={listening ? "Stop voice input" : "Start voice input"}
                className={`inline-flex h-10 w-10 items-center justify-center rounded border transition sm:h-8 sm:w-8 ${
                  listening
                    ? "border-drawdown bg-drawdown/20 text-drawdown"
                    : "border-borderSubtle bg-bg text-slate-300 hover:border-ai/60 hover:text-ai"
                }`}
              >
                {listening ? (
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          )}
        </div>

        <textarea
          id="unified-event-input"
          rows={2}
          maxLength={500}
          value={customText}
          onChange={(e) => onChangeCustomText(e.target.value)}
          placeholder="Or describe any event (e.g., What if war pushes crude oil up 30%?)"
          className={`w-full resize-none rounded-lg border bg-bg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            customTextError
              ? "border-drawdown focus:border-drawdown"
              : "border-borderSubtle focus:border-ai"
          }`}
        />

        {customTextError && (
          <p role="alert" className="flex items-center gap-1.5 text-[11px] text-rose-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-drawdown" aria-hidden="true" />
            {customTextError}
          </p>
        )}

        {micError && (
          <p role="alert" className="flex items-center gap-1.5 text-[11px] text-warn">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {micError}
          </p>
        )}

        <button
          type="submit"
          disabled={isBusy || !canAnalyze}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-ai/60 bg-ai/15 px-4 py-2.5 text-sm font-semibold text-cyan-100 transition hover:bg-ai/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isBusy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-ai" aria-hidden="true" />
              <span>{busyLabel ?? "Analyzing…"}</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-ai" aria-hidden="true" />
              <span>
                {customText.trim().length > 0
                  ? "Run AI Check"
                  : isStale
                    ? "Run AI Check (Refresh)"
                    : "Run AI Check"}
              </span>
            </>
          )}
        </button>

        {lastParsed && (
          <div className="rounded-lg border border-borderSubtle bg-bg/70 p-2.5 text-[11px] leading-relaxed text-slate-300">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="font-semibold text-white">
                {lastParsed.scenarioLabel}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                  lastParsed.source === "gemini"
                    ? "bg-ai/15 text-ai"
                    : "bg-warn/15 text-warn"
                }`}
              >
                {lastParsed.source === "gemini" ? "Gemini" : "Offline"}
              </span>
            </div>
            <p className="text-slate-400">{lastParsed.assumptionsSummary}</p>
            {lastParsed.source === "fallback" && lastParsed.fallbackReason && (
              <p className="mt-1 text-[10px] text-amber-300/90">
                Reason: {lastParsed.fallbackReason}
              </p>
            )}
          </div>
        )}
      </form>

      {/* Collapsible Fine-Tune Sliders Accordion */}
      <div className="mt-3 border-t border-borderSubtle pt-3">
        <button
          type="button"
          onClick={() => setSlidersOpen((prev) => !prev)}
          aria-expanded={slidersOpen}
          className="flex min-h-[40px] w-full items-center justify-between rounded-lg border border-borderSubtle bg-bg/60 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <span>Fine-tune shock numbers (Optional)</span>
          {slidersOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
          )}
        </button>

        {slidersOpen && (
          <div className="mt-3 space-y-4">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="truncate">
                Active: <strong className="text-slate-200">{scenarioLabel}</strong>
              </span>
              <button
                type="button"
                onClick={onResetFactors}
                className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded border border-borderSubtle bg-panelAlt px-2 text-[10px] text-slate-300 transition hover:text-white"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset 0
              </button>
            </div>

            {SLIDER_META.map((meta) => {
              const bounds = FACTOR_BOUNDS[meta.key];
              const val = factors[meta.key];
              const isAdverse =
                (meta.key === "crudePct" && val > 0) ||
                (meta.key === "rateBps" && val > 0) ||
                (meta.key === "inrWeaknessPct" && val > 0) ||
                (meta.key === "globalEquityShockPct" && val < 0);

              return (
                <div key={meta.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`slider-${meta.key}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-200"
                    >
                      <span>{meta.label}</span>
                      <HelpTooltip label={meta.label} text={meta.help} />
                    </label>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        val === 0
                          ? "text-slate-400"
                          : isAdverse
                            ? "text-drawdown"
                            : "text-cushion"
                      }`}
                    >
                      {meta.formatValue(val)}{" "}
                      <span className="font-sans text-[10px] font-normal text-slate-400">
                        ({meta.plainHint(val)})
                      </span>
                    </span>
                  </div>
                  <input
                    id={`slider-${meta.key}`}
                    type="range"
                    min={bounds.min}
                    max={bounds.max}
                    step={bounds.step}
                    value={val}
                    aria-label={`${meta.label}: ${meta.formatValue(val)}`}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      if (Number.isFinite(num)) {
                        onChangeFactor(meta.key, num);
                      }
                    }}
                    className="rv-slider"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-slate-500 tabular-nums">
                    <span>{bounds.min}</span>
                    <span>+{bounds.max}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
