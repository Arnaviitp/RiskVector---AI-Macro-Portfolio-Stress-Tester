import { roundHalfAway } from "./format";
import { isSector } from "./stressEngine";
import type { Holding, Sector, StressResult } from "./types";

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

export const CSV_TEMPLATE = [
  "Name,Sector,ValueINR",
  "TCS,IT,300000",
  "HDFC Bank,Banking,300000",
  "Asian Paints,Paints,200000",
  "Tata Motors,Auto,100000",
  "Nippon GoldBees,Gold,100000",
].join("\n");

/**
 * Neutralizes spreadsheet formula injection in exported CSV cells.
 */
export function sanitizeCsvCell(value: string): string {
  const neutralized = FORMULA_PREFIX_REGEX.test(value) ? `'${value}` : value;
  if (
    neutralized.includes(",") ||
    neutralized.includes('"') ||
    neutralized.includes("\n") ||
    neutralized.includes("\r")
  ) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Exports full holding-level stress-test audit report (formula-safe).
 */
export function exportAuditReportToCsv(result: StressResult): string {
  const metaRows = [
    `Scenario,${sanitizeCsvCell(result.scenarioLabel)}`,
    `CrudePct,${result.factors.crudePct}`,
    `RateBps,${result.factors.rateBps}`,
    `INRWeaknessPct,${result.factors.inrWeaknessPct}`,
    `GlobalEquityShockPct,${result.factors.globalEquityShockPct}`,
    "",
  ];
  const header =
    "Holding,Sector,BeforeINR,WeightPct,ShockPct,CrudeContribPct,RateContribPct,INRContribPct,GlobalContribPct,ImpactINR,AfterINR,Clamped";
  const fmt2 = (v: number) => roundHalfAway(v, 2).toFixed(2);
  const rows = result.breakdown.map((r) =>
    [
      sanitizeCsvCell(r.name),
      sanitizeCsvCell(r.sector),
      String(r.valueINR),
      fmt2(r.weightPct),
      fmt2(r.clampedPctChange),
      fmt2(r.contributions.crudePct),
      fmt2(r.contributions.ratePct),
      fmt2(r.contributions.inrPct),
      fmt2(r.contributions.globalPct),
      String(r.changeINR),
      String(r.afterINR),
      r.wasClamped ? "YES" : "NO",
    ].join(",")
  );
  const totalRow = [
    "TOTAL PORTFOLIO",
    "All",
    String(result.totalPortfolioINR),
    "100.00",
    fmt2(result.netImpactPct),
    "",
    "",
    "",
    "",
    String(result.totalChangeINR),
    String(result.postShockPortfolioINR),
    "",
  ].join(",");

  return [...metaRows, header, ...rows, totalRow].join("\n");
}

/**
 * Strips leading formula-neutralization apostrophe when importing CSV data
 * and refuses dangerous leading characters inside names.
 */
function cleanImportedText(raw: string): string {
  let text = raw.trim();
  if (text.startsWith("'") && FORMULA_PREFIX_REGEX.test(text.slice(1))) {
    text = text.slice(1);
  }
  // Remove control characters
  text = text.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  return text;
}

export function exportPortfolioToCsv(holdings: readonly Holding[]): string {
  const header = "Name,Sector,ValueINR";
  const rows = holdings.map((h) => {
    const safeName = sanitizeCsvCell(h.name);
    const safeSector = sanitizeCsvCell(h.sector);
    const safeValue = String(Math.round(h.valueINR));
    return `${safeName},${safeSector},${safeValue}`;
  });
  return [header, ...rows].join("\n");
}

/**
 * RFC 4180 minimal CSV line parser supporting quoted fields and escaped quotes.
 */
function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

export interface CsvImportResult {
  ok: true;
  holdings: Holding[];
  warnings: string[];
}

export interface CsvImportError {
  ok: false;
  error: string;
}

export function importPortfolioFromCsv(
  csvText: string
): CsvImportResult | CsvImportError {
  const trimmed = csvText.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    return { ok: false, error: "CSV file is empty." };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { ok: false, error: "No rows found in CSV." };
  }

  // Detect header row
  const firstCells = parseCsvLine(lines[0]!).map((c) => c.trim().toLowerCase());
  const looksLikeHeader =
    firstCells.includes("name") ||
    firstCells.includes("holding") ||
    firstCells.includes("sector") ||
    firstCells.includes("valueinr") ||
    firstCells.includes("value");

  const startIndex = looksLikeHeader ? 1 : 0;
  if (startIndex >= lines.length) {
    return {
      ok: false,
      error: "CSV contains a header row but no holding rows.",
    };
  }

  const warnings: string[] = [];
  const parsedHoldings: Holding[] = [];
  const existingRows = lines.length - startIndex;

  if (existingRows > 40) {
    return {
      ok: false,
      error: `CSV contains ${existingRows} rows; maximum 40 holdings are supported.`,
    };
  }

  const nowTag = Date.now().toString(36);
  for (let i = startIndex; i < lines.length; i += 1) {
    const rowNumber = i + 1;
    const cells = parseCsvLine(lines[i]!);
    if (cells.length < 3) {
      return {
        ok: false,
        error: `Row ${rowNumber}: expected 3 columns (Name, Sector, ValueINR).`,
      };
    }

    const name = cleanImportedText(cells[0] ?? "");
    const sectorRaw = cleanImportedText(cells[1] ?? "");
    const valueRaw = (cells[2] ?? "").replace(/[₹,\s]/g, "").trim();

    if (!name) {
      return {
        ok: false,
        error: `Row ${rowNumber}: holding name cannot be empty.`,
      };
    }

    if (FORMULA_PREFIX_REGEX.test(name)) {
      warnings.push(
        `Row ${rowNumber}: leading formula character in "${name}" was sanitized.`
      );
    }

    // Reject explicit formula expressions in the numeric column
    if (/^[=@]/.test((cells[2] ?? "").trim())) {
      return {
        ok: false,
        error: `Row ${rowNumber}: formula expressions are not allowed in ValueINR.`,
      };
    }

    if (!isSector(sectorRaw)) {
      return {
        ok: false,
        error: `Row ${rowNumber}: unknown sector "${sectorRaw}".`,
      };
    }

    const num = Number(valueRaw);
    if (!Number.isFinite(num) || num <= 0) {
      return {
        ok: false,
        error: `Row ${rowNumber}: ValueINR ("${cells[2]}") must be a positive number.`,
      };
    }

    const rounded = Math.round(num);
    if (rounded <= 0) {
      return {
        ok: false,
        error: `Row ${rowNumber}: ValueINR must be at least ₹1.`,
      };
    }

    const safeName = name
      .replace(FORMULA_PREFIX_REGEX, "")
      .trim()
      .slice(0, 100);
    if (!safeName) {
      return {
        ok: false,
        error: `Row ${rowNumber}: holding name is empty after sanitization.`,
      };
    }

    parsedHoldings.push({
      id: `csv-${nowTag}-${i}`,
      name: safeName,
      sector: sectorRaw as Sector,
      valueINR: rounded,
    });
  }

  return {
    ok: true,
    holdings: parsedHoldings,
    warnings,
  };
}
