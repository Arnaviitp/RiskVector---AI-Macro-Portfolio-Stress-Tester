"use client";

import {
  AlertTriangle,
  Cpu,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { AIStatusState } from "@/lib/types";

interface AIStatusMeta {
  label: string;
  className: string;
  title: string;
}

export const AI_STATUS_META: Record<AIStatusState, AIStatusMeta> = {
  ai_ready_preview: {
    label: "AI Ready · Preview Shown",
    className: "border-ai/40 bg-ai/10 text-ai",
    title:
      "Gemini is configured. Showing deterministic baseline preview until you click Analyze with AI.",
  },
  ai_loading: {
    label: "Analyzing with Gemini…",
    className: "border-ai/50 bg-ai/15 text-cyan-200",
    title: "Requesting structured risk diagnostics from Gemini.",
  },
  ai_live_fresh: {
    label: "Live Gemini AI · Fresh",
    className: "border-cushion/45 bg-cushion/10 text-cushion",
    title:
      "Diagnostic commentary returned from Gemini and matches your current portfolio and macro sliders.",
  },
  ai_live_stale: {
    label: "AI Outdated · Re-analyze",
    className: "border-warn/50 bg-warn/10 text-warn",
    title:
      "Portfolio holdings, macro factors, or matrix coefficients changed since the last Gemini run.",
  },
  offline_fallback: {
    label: "Offline Fallback",
    className: "border-warn/40 bg-warn/10 text-warn",
    title:
      "Running deterministic rule-based diagnostics (API key missing, timeout, rate limit, or error).",
  },
};

export function AIStatusBadge({
  status,
  className = "",
}: {
  status: AIStatusState;
  className?: string;
}) {
  const meta = AI_STATUS_META[status];

  const renderIcon = () => {
    switch (status) {
      case "ai_ready_preview":
        return <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case "ai_loading":
        return (
          <Loader2
            className="h-3.5 w-3.5 shrink-0 animate-spin"
            aria-hidden="true"
          />
        );
      case "ai_live_fresh":
        return <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case "ai_live_stale":
        return (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        );
      case "offline_fallback":
        return (
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        );
    }
  };

  return (
    <span
      role="status"
      aria-label={`AI status: ${meta.label}`}
      title={meta.title}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${meta.className} ${className}`}
    >
      {renderIcon()}
      <span>{meta.label}</span>
    </span>
  );
}
