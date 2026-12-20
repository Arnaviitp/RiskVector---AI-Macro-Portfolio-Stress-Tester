import type { Holding, Sector } from "./types";

export interface IndianAssetSuggestion {
  name: string;
  symbol: string;
  sector: Sector;
  kind: "Equity" | "ETF" | "Mutual Fund";
  note?: string;
}

/**
 * Local autocomplete dictionary of popular Indian NSE/BSE equities, ETFs,
 * and mutual funds mapped to RiskVector's 10 macro sensitivity sectors.
 * No live prices or exchange feeds are implied.
 */
export const INDIAN_ASSETS: readonly IndianAssetSuggestion[] = [
  // IT
  { name: "TCS", symbol: "TCS", sector: "IT", kind: "Equity" },
  { name: "Infosys", symbol: "INFY", sector: "IT", kind: "Equity" },
  { name: "Wipro", symbol: "WIPRO", sector: "IT", kind: "Equity" },
  { name: "HCLTech", symbol: "HCLTECH", sector: "IT", kind: "Equity" },
  { name: "Tech Mahindra", symbol: "TECHM", sector: "IT", kind: "Equity" },
  { name: "LTIMindtree", symbol: "LTIM", sector: "IT", kind: "Equity" },
  { name: "Persistent Systems", symbol: "PERSISTENT", sector: "IT", kind: "Equity" },
  { name: "Coforge", symbol: "COFORGE", sector: "IT", kind: "Equity" },
  { name: "Nippon IT ETF", symbol: "ITBEES", sector: "IT", kind: "ETF" },

  // Banking
  { name: "HDFC Bank", symbol: "HDFCBANK", sector: "Banking", kind: "Equity" },
  { name: "ICICI Bank", symbol: "ICICIBANK", sector: "Banking", kind: "Equity" },
  { name: "SBI", symbol: "SBIN", sector: "Banking", kind: "Equity" },
  { name: "Kotak Mahindra Bank", symbol: "KOTAKBANK", sector: "Banking", kind: "Equity" },
  { name: "Axis Bank", symbol: "AXISBANK", sector: "Banking", kind: "Equity" },
  { name: "IndusInd Bank", symbol: "INDUSINDBK", sector: "Banking", kind: "Equity" },
  { name: "Bank of Baroda", symbol: "BANKBARODA", sector: "Banking", kind: "Equity" },
  { name: "Bajaj Finance", symbol: "BAJFINANCE", sector: "Banking", kind: "Equity" },
  { name: "Bajaj Finserv", symbol: "BAJAJFINSV", sector: "Banking", kind: "Equity" },
  { name: "Nippon BankBees", symbol: "BANKBEES", sector: "Banking", kind: "ETF" },
  {
    name: "Nippon NiftyBees",
    symbol: "NIFTYBEES",
    sector: "Banking",
    kind: "ETF",
    note: "Broad-market index ETF — mapped to Banking as a liquid proxy; override as needed.",
  },
  {
    name: "Nippon JuniorBees",
    symbol: "JUNIORBEES",
    sector: "Banking",
    kind: "ETF",
    note: "Broad-market Nifty Next 50 ETF — mapped to Banking as a proxy; override as needed.",
  },
  {
    name: "Parag Parikh Flexi Cap",
    symbol: "PPFAS",
    sector: "Banking",
    kind: "Mutual Fund",
    note: "Diversified flexi-cap fund — mapped to Banking as a proxy; override as needed.",
  },
  {
    name: "HDFC Mid-Cap Opportunities",
    symbol: "HDFCMIDCAP",
    sector: "Banking",
    kind: "Mutual Fund",
    note: "Diversified mid-cap fund — mapped to Banking as a proxy; override as needed.",
  },
  {
    name: "L&T",
    symbol: "LT",
    sector: "Banking",
    kind: "Equity",
    note: "Industrials/Infra conglomerate — mapped to Banking as a cyclical proxy; override as needed.",
  },

  // Auto
  { name: "Tata Motors", symbol: "TATAMOTORS", sector: "Auto", kind: "Equity" },
  { name: "Maruti Suzuki", symbol: "MARUTI", sector: "Auto", kind: "Equity" },
  { name: "M&M", symbol: "M&M", sector: "Auto", kind: "Equity" },
  { name: "Bajaj Auto", symbol: "BAJAJ-AUTO", sector: "Auto", kind: "Equity" },
  { name: "Eicher Motors", symbol: "EICHERMOT", sector: "Auto", kind: "Equity" },
  { name: "Hero MotoCorp", symbol: "HEROMOTOCO", sector: "Auto", kind: "Equity" },
  { name: "TVS Motor", symbol: "TVSMOTOR", sector: "Auto", kind: "Equity" },
  { name: "AutoBees ETF", symbol: "AUTOBEES", sector: "Auto", kind: "ETF" },

  // Paints
  { name: "Asian Paints", symbol: "ASIANPAINT", sector: "Paints", kind: "Equity" },
  { name: "Berger Paints", symbol: "BERGEPAINT", sector: "Paints", kind: "Equity" },
  { name: "Kansai Nerolac", symbol: "KANSAINER", sector: "Paints", kind: "Equity" },
  { name: "Indigo Paints", symbol: "INDIGOPNTS", sector: "Paints", kind: "Equity" },
  { name: "Pidilite Industries", symbol: "PIDILITIND", sector: "Paints", kind: "Equity" },

  // Upstream Energy
  { name: "ONGC", symbol: "ONGC", sector: "Upstream Energy", kind: "Equity" },
  { name: "Oil India", symbol: "OIL", sector: "Upstream Energy", kind: "Equity" },
  {
    name: "Reliance",
    symbol: "RELIANCE",
    sector: "Upstream Energy",
    kind: "Equity",
    note: "Conglomerate (O2C, Jio, Retail, E&P) — mapped to Upstream Energy as a proxy; override as needed.",
  },
  { name: "Vedanta", symbol: "VEDL", sector: "Upstream Energy", kind: "Equity" },
  { name: "GAIL", symbol: "GAIL", sector: "Upstream Energy", kind: "Equity" },
  { name: "Coal India", symbol: "COALINDIA", sector: "Upstream Energy", kind: "Equity" },

  // Downstream Energy
  { name: "BPCL", symbol: "BPCL", sector: "Downstream Energy", kind: "Equity" },
  { name: "IOC", symbol: "IOC", sector: "Downstream Energy", kind: "Equity" },
  { name: "HPCL", symbol: "HINDPETRO", sector: "Downstream Energy", kind: "Equity" },
  { name: "MRPL", symbol: "MRPL", sector: "Downstream Energy", kind: "Equity" },
  { name: "Chennai Petroleum", symbol: "CHENNPETRO", sector: "Downstream Energy", kind: "Equity" },
  { name: "Petronet LNG", symbol: "PETRONET", sector: "Downstream Energy", kind: "Equity" },

  // Pharma
  { name: "Sun Pharma", symbol: "SUNPHARMA", sector: "Pharma", kind: "Equity" },
  { name: "Cipla", symbol: "CIPLA", sector: "Pharma", kind: "Equity" },
  { name: "Dr. Reddy's", symbol: "DRREDDY", sector: "Pharma", kind: "Equity" },
  { name: "Divi's Labs", symbol: "DIVISLAB", sector: "Pharma", kind: "Equity" },
  { name: "Lupin", symbol: "LUPIN", sector: "Pharma", kind: "Equity" },
  { name: "Apollo Hospitals", symbol: "APOLLOHOSP", sector: "Pharma", kind: "Equity" },
  { name: "Nippon PharmaBees", symbol: "PHARMABEES", sector: "Pharma", kind: "ETF" },

  // FMCG
  { name: "ITC", symbol: "ITC", sector: "FMCG", kind: "Equity" },
  { name: "HUL", symbol: "HINDUNILVR", sector: "FMCG", kind: "Equity" },
  { name: "Nestle India", symbol: "NESTLEIND", sector: "FMCG", kind: "Equity" },
  { name: "Britannia", symbol: "BRITANNIA", sector: "FMCG", kind: "Equity" },
  { name: "Dabur", symbol: "DABUR", sector: "FMCG", kind: "Equity" },
  { name: "Marico", symbol: "MARICO", sector: "FMCG", kind: "Equity" },
  { name: "Tata Consumer", symbol: "TATACONSUM", sector: "FMCG", kind: "Equity" },
  {
    name: "Titan",
    symbol: "TITAN",
    sector: "FMCG",
    kind: "Equity",
    note: "Discretionary jewellery/watches retail — mapped to FMCG as a consumer proxy.",
  },

  // Gold
  { name: "Nippon GoldBees", symbol: "GOLDBEES", sector: "Gold", kind: "ETF" },
  { name: "HDFC Gold ETF", symbol: "HDFCGOLD", sector: "Gold", kind: "ETF" },
  { name: "SBI Gold ETF", symbol: "SETFGOLD", sector: "Gold", kind: "ETF" },
  { name: "Kotak Gold ETF", symbol: "GOLD1", sector: "Gold", kind: "ETF" },
  { name: "Sovereign Gold Bond", symbol: "SGB", sector: "Gold", kind: "ETF" },

  // Debt
  { name: "Nippon LiquidBees", symbol: "LIQUIDBEES", sector: "Debt", kind: "ETF" },
  { name: "Bharat Bond ETF 2030", symbol: "EBBETF0430", sector: "Debt", kind: "ETF" },
  { name: "ICICI Prudential Liquid Fund", symbol: "ICICILIQ", sector: "Debt", kind: "Mutual Fund" },
  { name: "HDFC Short Term Debt Fund", symbol: "HDFCSHRT", sector: "Debt", kind: "Mutual Fund" },
  { name: "SBI Magnum Gilt Fund", symbol: "SBIGILT", sector: "Debt", kind: "Mutual Fund" },
] as const;

export function searchIndianAssets(
  query: string,
  limit = 6
): IndianAssetSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts: IndianAssetSuggestion[] = [];
  const contains: IndianAssetSuggestion[] = [];

  for (const asset of INDIAN_ASSETS) {
    const nameL = asset.name.toLowerCase();
    const symL = asset.symbol.toLowerCase();
    if (nameL.startsWith(q) || symL.startsWith(q)) {
      starts.push(asset);
    } else if (nameL.includes(q) || symL.includes(q)) {
      contains.push(asset);
    }
  }
  return [...starts, ...contains].slice(0, limit);
}

export function lookupIndianAsset(
  query: string
): IndianAssetSuggestion | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  return INDIAN_ASSETS.find(
    (a) => a.name.toLowerCase() === q || a.symbol.toLowerCase() === q
  );
}

export interface StarterPortfolioPreset {
  id: string;
  label: string;
  holdings: Holding[];
}

export const STARTER_PORTFOLIOS: readonly StarterPortfolioPreset[] = [
  {
    id: "balanced",
    label: "Balanced ₹10L",
    holdings: [
      { id: "holding-tcs", name: "TCS", sector: "IT", valueINR: 300000 },
      {
        id: "holding-hdfc-bank",
        name: "HDFC Bank",
        sector: "Banking",
        valueINR: 300000,
      },
      {
        id: "holding-asian-paints",
        name: "Asian Paints",
        sector: "Paints",
        valueINR: 200000,
      },
      {
        id: "holding-tata-motors",
        name: "Tata Motors",
        sector: "Auto",
        valueINR: 100000,
      },
      {
        id: "holding-nippon-goldbees",
        name: "Nippon GoldBees",
        sector: "Gold",
        valueINR: 100000,
      },
    ],
  },
  {
    id: "it-heavy",
    label: "IT-Heavy ₹10L",
    holdings: [
      { id: "it-tcs", name: "TCS", sector: "IT", valueINR: 300000 },
      { id: "it-infy", name: "Infosys", sector: "IT", valueINR: 250000 },
      { id: "it-hcl", name: "HCLTech", sector: "IT", valueINR: 150000 },
      {
        id: "it-hdfcbank",
        name: "HDFC Bank",
        sector: "Banking",
        valueINR: 200000,
      },
      {
        id: "it-goldbees",
        name: "Nippon GoldBees",
        sector: "Gold",
        valueINR: 100000,
      },
    ],
  },
  {
    id: "defensive-gold",
    label: "Defensive & Gold ₹10L",
    holdings: [
      { id: "def-itc", name: "ITC", sector: "FMCG", valueINR: 250000 },
      {
        id: "def-sunpharma",
        name: "Sun Pharma",
        sector: "Pharma",
        valueINR: 250000,
      },
      {
        id: "def-goldbees",
        name: "Nippon GoldBees",
        sector: "Gold",
        valueINR: 250000,
      },
      {
        id: "def-liquidbees",
        name: "Nippon LiquidBees",
        sector: "Debt",
        valueINR: 250000,
      },
    ],
  },
] as const;
