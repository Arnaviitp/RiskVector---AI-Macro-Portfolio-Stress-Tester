"use client";

import { Flame } from "lucide-react";
import { PRESET_SCENARIOS, factorsMatch } from "@/lib/scenarios";
import type { MacroShockFactors, PresetScenario } from "@/lib/types";

interface ScenarioControlsProps {
  activeFactors: MacroShockFactors;
  onSelectPreset: (preset: PresetScenario) => void;
}

export function ScenarioControls({
  activeFactors,
  onSelectPreset,
}: ScenarioControlsProps) {
  return (
    <section
      aria-labelledby="preset-scenarios-heading"
      className="no-print rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Flame className="h-4 w-4 text-warn" aria-hidden="true" />
          <h2
            id="preset-scenarios-heading"
            className="text-sm font-semibold text-white"
          >
            Quick Scenario Presets
          </h2>
        </div>
        <span className="text-[10px] uppercase tracking-wider text-slate-500">
          Hypothetical Inputs
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PRESET_SCENARIOS.map((preset) => {
          const isActive = factorsMatch(activeFactors, preset.factors);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              aria-pressed={isActive}
              aria-label={`Apply preset scenario: ${preset.name} (${preset.shortTag})`}
              title={preset.description}
              className={`group rounded-lg border px-3 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isActive
                  ? "border-ai bg-ai/10 text-white"
                  : "border-borderSubtle bg-bg/70 text-slate-300 hover:border-slate-500 hover:bg-panelAlt hover:text-white"
              } ${preset.id === "red-sea-hormuz" ? "sm:col-span-2" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold leading-snug">
                  {preset.name}
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    isActive
                      ? "bg-ai/20 text-ai"
                      : "bg-panel text-slate-400 group-hover:text-slate-300"
                  }`}
                >
                  {preset.shortTag}
                </span>
              </div>
              {preset.subtitle && (
                <p className="mt-1 text-[10px] text-amber-300/85">
                  {preset.subtitle}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
