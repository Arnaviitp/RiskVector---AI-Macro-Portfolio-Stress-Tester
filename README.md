# RiskVector — AI Macro Portfolio Stress-Tester

> **Hypothetical Scenario Assumptions — Educational Only, Not Live Forecasts or Investment Advice.**

**RiskVector** is a research-oriented, institutional-style macroeconomic and geopolitical portfolio stress-testing prototype built for Indian retail and HNI investors holding NSE/BSE cash equities, ETFs, and mutual funds denominated in Indian Rupees (`₹`).

It enforces strict separation between **Layer 1 (deterministic quantitative arithmetic)** and **Layer 2 (server-side AI reasoning with strict schema validation and deterministic offline fallbacks)**.

---

## Architecture

- **Layer 1 — Deterministic Quantitative Engine (`lib/stressEngine.ts`)**
  - Pure TypeScript with zero network or Gemini dependencies.
  - Shared single source of truth across both instant browser previews and authoritative server-side API recalculations.
  - Reconciles holding-level rounded Rupee impacts to exact portfolio totals (`sum(breakdown.changeINR) === totalChangeINR`).
- **Rule-Based Fallback Diagnostics (`lib/fallback.ts`)**
  - Produces the exact same `AIInsight` schema used by Gemini from actual computed Rupee metrics, concentration weights, worst/best holdings, and macro shock factors.
  - Includes a deterministic heuristic risk score (1–100) and a multi-keyword natural-language scenario fallback parser.
- **Layer 2 — Server APIs (`app/api/`)**
  - `POST /api/stress-test`: Zod-validates holdings, factors, and optional custom sensitivity matrices; recalculates everything server-side; optionally requests structured JSON commentary from Gemini (`@google/genai` Interactions API) with an 8-second timeout and strict Zod validation; always falls back cleanly to deterministic diagnostics on any failure.
  - `POST /api/parse-scenario`: Translates plain-English hypothetical events into bounded macro shock factors via Gemini or the deterministic keyword fallback.
  - `GET /api/health`: Reports whether a server-side `GEMINI_API_KEY` is configured (without exposing secrets).

> **Model note:** The original specification referenced `gemini-2.5-flash`, which now returns HTTP 404 (`no longer available to new users`). RiskVector defaults to `gemini-3.5-flash-lite` on `@google/genai@3.12.0` (`ai.interactions.create` with `store: false`, flat JSON schema, Zod validation, `MAX_TOKENS` guard, and 8s `AbortController` timeout), with `gemini-3.1-flash-lite` as a fast secondary model. Override the primary model string via `GEMINI_MODEL`.

---

## Quantitative Assumptions & Formula

Every holding uses one documented calculation function (`calculateHoldingShock` in `lib/stressEngine.ts`):

```ts
rawPct =
  (factors.crudePct / 10) * sensitivity.crudePer10Pct +
  (factors.rateBps / 50) * sensitivity.ratePer50Bps +
  factors.inrWeaknessPct * sensitivity.inrPer1Pct -
  (factors.globalEquityShockPct / 10) * sensitivity.globalPer10PctDrop;

clampedPct = Math.max(-45, Math.min(45, rawPct));
changeINR  = Math.round(holding.valueINR * (clampedPct / 100));
afterINR   = holding.valueINR + changeINR;
totalChangeINR = breakdown.reduce((sum, item) => sum + item.changeINR, 0);
```

### Macro Shock Factors

| Factor | Meaning | Range | Default |
|---|---|---:|---:|
| `crudePct` | Brent crude move (`+` = oil spike) | `-40%` to `+60%` | `0%` |
| `rateBps` | RBI repo rate move (`+` = rate hike) | `-150` to `+200 bps` | `0 bps` |
| `inrWeaknessPct` | USD/INR move (`+` = weaker INR) | `-5%` to `+12%` | `0%` |
| `globalEquityShockPct` | Global equities (`-` = sell-off, `+` = rally) | `-30%` to `+15%` | `0%` |

### Default Hypothetical Sensitivity Matrix

| Sector | Crude +10% | Rate +50 bps | INR weaker +1% | Global equities -10% |
|---|---:|---:|---:|---:|
| IT | -0.2% | -1.8% | +1.6% | -9.5% |
| Banking | -1.5% | -1.5% | -0.5% | -7.0% |
| Auto | -2.8% | -3.2% | -0.8% | -8.0% |
| Paints | -3.8% | -2.2% | -1.1% | -6.0% |
| Upstream Energy | +3.5% | -0.5% | +0.4% | -6.0% |
| Downstream Energy | -3.2% | -1.5% | -1.2% | -5.0% |
| Pharma | -0.3% | -0.8% | +1.2% | -3.5% |
| FMCG | -0.8% | -1.0% | -0.2% | -3.0% |
| Gold | +1.2% | -0.5% | +1.1% | +3.0% |
| Debt | -0.5% | -1.8% | -0.2% | +1.0% |

**Sign convention:** `globalPer10PctDrop` is the assumed percentage response to a **-10% global equity decline** (so the fourth term is subtracted). At `-10%`, Gold moves `+3.0%` and IT moves `-9.5%`. At `+10%`, both reverse direction.

All coefficients are hypothetical educational assumptions, **not** empirically calibrated forecasts or live market betas.

---

## Hedge Simulation Methodology

- `suggestedShiftPct` (5%–20%) is a percentage of the **current value of the source sector**, not the total portfolio.
- Simulation clones the portfolio (never mutates active holdings), reduces source-sector holdings proportionally with integer remainder reconciliation, and allocates the exact transferred Rupee amount to the destination sector (creating a clearly labelled `Simulated <Sector> Allocation` if absent).
- Total portfolio value is preserved **to the exact Rupee**.
- Applying a hedge requires explicitly clicking **Keep Changes**, which immediately updates holdings and marks previous AI diagnostics as **Analysis Outdated**.

---

## Project Structure

```text
app/
├── api/
│   ├── health/route.ts
│   ├── parse-scenario/route.ts
│   └── stress-test/route.ts
├── globals.css
├── layout.tsx
└── page.tsx
components/
├── AIDiagnosis.tsx
├── AIStatusBadge.tsx
├── AuditDrawer.tsx
├── AuditTable.tsx
├── ErrorBoundary.tsx
├── FactorBreakdownCard.tsx
├── Header.tsx
├── HedgeCard.tsx
├── HedgeComparison.tsx
├── HelpTooltip.tsx
├── HeroVerdict.tsx
├── ImpactChart.tsx
├── KPISection.tsx
├── MethodologyModal.tsx
├── PortfolioBuilder.tsx
├── RiskVectorApp.tsx
├── RunHistory.tsx
├── ScenarioComparison.tsx
├── ScenarioStudio.tsx
└── SectorAllocationChart.tsx
lib/
├── ai.ts
├── csv.ts
├── fallback.ts
├── format.ts
├── indianAssets.ts
├── rateLimit.ts
├── scenarios.ts
├── shareLink.ts
├── storage.ts
├── stressEngine.ts
├── types.ts
├── useDialogFocus.ts
└── validation.ts
.github/workflows/ci.yml
scripts/
└── verifyEngine.ts
.env.example
README.md
```

---

## Setup & Running Locally

Requires **Node.js 22+ LTS** (Node.js **24 LTS** or **26 LTS** recommended).

1. Install dependencies:
   ```bash
   npm install
   ```
2. *(Optional)* Copy `.env.example` to `.env.local` and add a server-side Gemini API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   ```
   Leave it blank to run cleanly in **Offline Fallback** mode.
3. *(Optional)* For multi-instance distributed rate limiting on Vercel/serverless deployments, set:
   ```env
   UPSTASH_REDIS_REST_URL=https://...
   UPSTASH_REDIS_REST_TOKEN=...
   ```
   Without those env vars, routes cleanly use the process-local sliding-window limiter in `lib/rateLimit.ts`.
4. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

### Stack & Upgrade Note

- **Next.js**: Currently pinned on `15.5.31` (latest stable major is `16.5.3`). Kept on Next.js 15 intentionally for zero-risk stability because Next.js 16 includes breaking ESLint / `next lint` and bundler-default changes.
- **Gemini Model**: `process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite"` via `@google/genai@3.12.0` Interactions API (`store: false`, flat JSON schema, Zod validation in TypeScript, `MAX_TOKENS` guard, 8s `AbortController` timeout).

### Verification Commands

```bash
npx tsx scripts/verifyEngine.ts
npx tsc --noEmit
npm run build
```

---

## Known Limitations

- All macro sensitivities, preset shocks, and risk scores (`1–100`) are hypothetical educational heuristics rather than statistically calibrated probabilities or live market feeds.
- Portfolio holdings, custom sensitivity matrix overrides, and recent run snapshots persist in browser `localStorage` only (no server database or user accounts).
- API routes include an in-memory per-IP sliding-window rate limiter (`lib/rateLimit.ts`) and payload byte limits (100 KB for `/api/stress-test`, 8 KB for `/api/parse-scenario`). Note that in-memory rate limiting is single-instance only and does **not** provide distributed rate limiting across multiple server instances.
- Voice dictation relies on the browser Web Speech API (`en-IN` / `hi-IN`) and is hidden when unsupported.
- CSV imports support up to 100 holdings and reject formula expressions in numeric fields; exported portfolio and audit CSVs neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`).
- Use the **PDF** button in the Audit Table to print/save a dark-theme report via your browser's print dialog.
