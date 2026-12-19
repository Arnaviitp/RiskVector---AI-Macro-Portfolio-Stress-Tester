"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Wand2,
} from "lucide-react";
import { parseScenarioFallback } from "@/lib/fallback";
import type { ParseScenarioResponse } from "@/lib/types";

interface ScenarioParserProps {
  onParsed: (result: ParseScenarioResponse) => void;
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

export function ScenarioParser({ onParsed }: ScenarioParserProps) {
  const [prompt, setPrompt] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastParsed, setLastParsed] = useState<ParseScenarioResponse | null>(
    null
  );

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
          setPrompt((prev) =>
            prev.trim().length > 0 ? `${prev.trim()} ${transcript}` : transcript
          );
        }
      };
      rec.onerror = (event) => {
        const code = event.error;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setMicError(
            "Microphone permission was denied. Allow mic access or type your scenario."
          );
        } else if (code === "no-speech") {
          setMicError("No speech detected. Try speaking closer to the microphone.");
        } else {
          setMicError(`Voice recognition error (${code}).`);
        }
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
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
    setError(null);
    const trimmed = prompt.trim();
    if (trimmed.length < 3) {
      setError("Enter a short scenario (at least 3 characters).");
      return;
    }

    setIsParsing(true);
    try {
      const res = await fetch("/api/parse-scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(errBody?.error ?? `Request failed (${res.status}).`);
      }

      const data = (await res.json()) as ParseScenarioResponse;
      setLastParsed(data);
      onParsed(data);
    } catch {
      // Graceful offline fallback if network/API unreachable
      const fallback = parseScenarioFallback(trimmed);
      fallback.fallbackReason =
        "Network unavailable; used local offline keyword parser.";
      setLastParsed(fallback);
      onParsed(fallback);
    } finally {
      setIsParsing(false);
    }
  };

  return (
    <section
      aria-labelledby="nl-parser-heading"
      className="no-print rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Wand2 className="h-4 w-4 text-ai" aria-hidden="true" />
          <h2
            id="nl-parser-heading"
            className="text-sm font-semibold text-white"
          >
            Natural-Language Scenario
          </h2>
        </div>

        {speechSupported && (
          <div className="flex items-center gap-1">
            <select
              value={speechLang}
              onChange={(e) =>
                setSpeechLang(e.target.value as "en-IN" | "hi-IN")
              }
              aria-label="Voice recognition language"
              className="rounded border border-borderSubtle bg-bg px-1.5 py-0.5 text-[10px] text-slate-300 focus:border-ai focus:outline-none"
            >
              <option value="en-IN">en-IN</option>
              <option value="hi-IN">hi-IN</option>
            </select>
            <button
              type="button"
              onClick={toggleVoice}
              aria-label={listening ? "Stop voice input" : "Start voice input"}
              className={`inline-flex h-6 w-6 items-center justify-center rounded border transition ${
                listening
                  ? "border-drawdown bg-drawdown/20 text-drawdown"
                  : "border-borderSubtle bg-bg text-slate-300 hover:border-ai/60 hover:text-ai"
              }`}
              title={listening ? "Listening… click to stop" : "Dictate scenario"}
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

      <form onSubmit={handleSubmit} className="space-y-2">
        <textarea
          rows={2}
          maxLength={500}
          aria-label="Describe a hypothetical macro or geopolitical scenario"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Type an event, e.g. Crude jumps 30% and geopolitical tensions escalate."
          className="w-full resize-none rounded-lg border border-borderSubtle bg-bg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-ai focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        />

        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-slate-500">
            Updates sliders only; click{" "}
            <span className="text-slate-300">Analyze with AI</span> afterwards.
          </span>
          <button
            type="submit"
            disabled={isParsing}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-borderSubtle bg-panelAlt px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:border-ai/60 hover:text-white disabled:opacity-50"
          >
            {isParsing && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-ai" aria-hidden="true" />
            )}
            <span>Parse Scenario</span>
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="mt-2 flex items-center gap-1.5 text-[11px] text-drawdown">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      {micError && (
        <p role="alert" className="mt-2 flex items-center gap-1.5 text-[11px] text-warn">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {micError}
        </p>
      )}

      {lastParsed && (
        <div className="mt-2.5 rounded-lg border border-borderSubtle bg-bg/70 p-2.5 text-[11px] leading-relaxed text-slate-300">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="font-semibold text-white">
              Parsed: {lastParsed.scenarioLabel}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                lastParsed.source === "gemini"
                  ? "bg-ai/15 text-ai"
                  : "bg-warn/15 text-warn"
              }`}
            >
              {lastParsed.source === "gemini" ? "Gemini" : "Keyword Fallback"}
            </span>
          </div>
          <p className="text-slate-400">{lastParsed.assumptionsSummary}</p>
        </div>
      )}
    </section>
  );
}
