/* Fixed content: the four categories and their colours, return assumptions, navigation, checklist and copy used across screens. */
import type { IndType, PlanPrefs } from "@/types/portfolio";

export type CatId = "funds" | "stocks" | "bonds" | "abroad";

export interface Category {
  id: CatId;
  name: string;
  short: string;
  /** the category colour for tabs, chart lines, dots and coloured text (readable on white) */
  hex: string;
  /** the light tone: 3D shapes, fills and gradient highlights */
  hex2: string;
  /** a faint tint (colour with alpha) for backgrounds behind the category */
  wash: string;
  types?: IndType[];
  /** yearly return assumptions: cautious, likely, strong */
  rates: [number, number, number];
  route: string;
  what: string;
}

export const CATEGORIES: Record<CatId, Category> = {
  funds: {
    id: "funds",
    name: "Mutual funds",
    short: "Funds",
    hex: "#8b6cf6",
    hex2: "#c9bcff",
    wash: "#8b6cf624",
    types: ["mf"],
    rates: [0.08, 0.11, 0.14],
    route: "/funds",
    what: "equity, hybrid and debt funds, SIPs",
  },
  stocks: {
    id: "stocks",
    name: "Stocks",
    short: "Stocks",
    hex: "#0ea5e9",
    hex2: "#a5dcf6",
    wash: "#0ea5e91f",
    types: ["stock", "etf", "invit"],
    rates: [0.07, 0.12, 0.16],
    route: "/stocks",
    what: "shares, ETFs and InvITs",
  },
  bonds: {
    id: "bonds",
    name: "Bonds",
    short: "Bonds",
    hex: "#f59e0b",
    hex2: "#fcd58a",
    wash: "#f59e0b1f",
    types: ["bond"],
    rates: [0.065, 0.08, 0.095],
    route: "/bonds",
    what: "bonds and NCDs",
  },
  abroad: {
    id: "abroad",
    name: "Abroad",
    short: "Abroad",
    hex: "#e9468f",
    hex2: "#f6b3d1",
    wash: "#e9468f1f",
    rates: [0.07, 0.11, 0.14],
    route: "/abroad",
    what: "US, Japan and London funds",
  },
};
export const CAT_ORDER: CatId[] = ["funds", "stocks", "bonds", "abroad"];
export const RATE_NAMES = ["Cautious", "Likely", "Strong"] as const;
export const GOAL_COLOR = "#00b386";
export const GOAL_LITE = "#c4f25a";

/** one place inside a section, shown as a tab at the top of the section */
export interface NavTab {
  href: string;
  label: string;
  /** the name on phones, where all tabs share one row */
  short?: string;
  /** a few words under the tab name on wide screens */
  note: string;
  color?: string;
  /** an Icon name */
  icon?: string;
}
/** the five sections of the app; each owns the pages whose paths start with one of its tabs (or its own href) */
export interface NavGroup {
  id: "home" | "holdings" | "insights" | "plan" | "future";
  href: string;
  label: string;
  icon: string;
  tabs: NavTab[];
  /** other paths that belong here without a tab of their own */
  also?: string[];
}
export const NAV_GROUPS: NavGroup[] = [
  { id: "home", href: "/", label: "Home", icon: "home", tabs: [] },
  {
    id: "holdings",
    href: "/funds",
    label: "Holdings",
    icon: "pie",
    tabs: [
      { href: "/funds", label: "Mutual funds", short: "Funds", note: "Groww & folios", color: CATEGORIES.funds.hex, icon: "pie" },
      { href: "/stocks", label: "Stocks", note: "Groww · Zerodha · INDmoney", color: CATEGORIES.stocks.hex, icon: "trend" },
      { href: "/bonds", label: "Bonds", note: "Wint & IndiaBonds", color: CATEGORIES.bonds.hex, icon: "layers" },
      { href: "/abroad", label: "US stocks", short: "US", note: "INDmoney", color: CATEGORIES.abroad.hex, icon: "world" },
    ],
  },
  {
    id: "insights",
    href: "/health",
    label: "Insights",
    icon: "pulse",
    tabs: [
      { href: "/health", label: "Health check", short: "Health", note: "Score and to-do list", icon: "pulse" },
      { href: "/tax", label: "Tax", note: "Gains and long-term dates", icon: "receipt" },
      { href: "/ask", label: "Ask", note: "Quick answers", icon: "chat" },
    ],
  },
  {
    id: "plan",
    href: "/plan",
    label: "Plan",
    icon: "calendar",
    tabs: [
      { href: "/plan", label: "US & global", short: "US & global", note: "Buy, sell, rebalance", icon: "world" },
      { href: "/checklist", label: "Checklist", note: "Jobs through the year", icon: "list" },
    ],
  },
  { id: "future", href: "/future", label: "Future", icon: "sparkles", tabs: [], also: ["/goals"] },
];
const norm = (p: string) => (p.replace(/\/+$/, "") || "/").replace(/^\/one-portfolio(?=\/|$)/, "") || "/";
/** the section a path belongs to (the upload page belongs to none) */
export function groupOf(path: string): NavGroup | null {
  const p = norm(path);
  if (p === "/") return NAV_GROUPS[0];
  return (
    NAV_GROUPS.find(
      (g) => g.id !== "home" && [g.href, ...g.tabs.map((t) => t.href), ...(g.also || [])].some((h) => p === h || p.startsWith(h + "/")),
    ) || null
  );
}
/** the tab of its section a path is on */
export function tabOf(path: string): NavTab | null {
  const p = norm(path),
    g = groupOf(p);
  return g?.tabs.find((t) => p === t.href || p.startsWith(t.href + "/")) || null;
}

/** goal amounts and extra monthly amounts offered as chips (no typing) */
export const GOAL_AMOUNTS = [1e6, 2.5e6, 5e6, 1e7, 2e7, 5e7];
export const EXTRA_MONTHLY = [0, 5000, 10000, 25000, 50000];
export const PROJECTION_YEARS = [5, 10, 15, 20];

export const IND_CLASS_COLOR: Record<string, string> = {
  Equity: "#8b6cf6",
  Hybrid: "#e9468f",
  Debt: "#0ea5e9",
  "Gold & silver": "#f59e0b",
  International: "#fb7185",
  Other: "#94a3b8",
};
export const BUCKET_COLOR: Record<string, string> = {
  "US core": "#60a5fa",
  "US tech": "#2dd4bf",
  Japan: "#f472b6",
  Copper: "#fb923c",
  Satellite: "#facc15",
  Emerging: "#a78bfa",
};
export const TYPE_NAME: Record<string, string> = { stock: "Share", mf: "Mutual fund", etf: "ETF", bond: "Bond / NCD", invit: "InvIT" };

export const BUY_WHY: Record<string, string> = {
  "LSE~CSPX": "The 500 biggest US companies. The core of the sleeve: 0.07% a year and dividends reinvested.",
  "LSE~CNDX": "The 100 biggest Nasdaq companies, mostly tech. Your single US stocks already add tech, so it gets less.",
  "LSE~IJPA": "About 1,000 Japanese companies. Different economy, different currency: the heart of the backup.",
  "LSE~CPPR": "Pure-play copper miners: grids, EVs and data centres need copper. Volatile, so capped at 10%.",
  "LSE~COPX":
    "Copper miners: grids, EVs and data centres need copper. Volatile, so capped at 10%. Whole shares only: 1 share in a month when copper is below target and the price isn't near its 1-year high.",
  TSM: "Taiwan Semiconductor. Paused while it is over 10% of the sleeve.",
};

export const UPLOAD_KIND: Record<string, string> = {
  cas: "CDSL / NSDL CAS (India)",
  "gr-stocks": "Groww stocks holdings",
  "zd-hold": "Zerodha holdings",
  "gr-mf": "Groww mutual fund holdings",
  "gr-st-orders": "Groww stock order history",
  "gr-mf-orders": "Groww MF order history",
  wint: "Wint Wealth master report (bonds)",
  report: "Holdings Report",
  statement: "Account Statement",
  transactions: "Trades / Transactions Report",
  screenshot: "Order screenshot",
  "bond-shot": "Bond screenshot (India)",
  "hold-shot": "Holdings screenshot (India)",
  "ib-bonds": "IndiaBonds transaction statement",
  "ib-cf": "IndiaBonds interest / cashflow report",
  "zd-div": "Zerodha dividend report",
  divs: "Dividends (India)",
  "mf-lots": "Fund purchases (e.g. ELSS statement)",
  cams: "CAMS + KFintech statement",
  "1042s": "Form 1042-S",
};

export const CHECKLIST = [
  { m: 0, id: "jan-import", text: "Upload December's statement and a fresh holdings report" },
  { m: 0, id: "jan-rebal", text: "Rebalance check: look at the monthly plan's targets" },
  { m: 2, id: "mar-harvest", text: "Before 31 Mar: sell anything below cost that you'd book as a loss this year" },
  { m: 2, id: "mar-ltcg", text: "Before 31 Mar: book up to ₹1.25 lakh of Indian long-term gains tax-free" },
  { m: 3, id: "apr-1042", text: "Download Form 1042-S (US tax withheld on dividends) and upload it" },
  { m: 5, id: "jun-pnl", text: "Download INDmoney's tax P&L for the last financial year and upload it" },
  { m: 6, id: "jul-67", text: "File Form 67 (foreign tax credit) before your return" },
  { m: 6, id: "jul-itr", text: "By 31 Jul: file ITR-2 with Schedule FA (Jan–Dec holdings), FSI, TR and CG" },
  { m: 6, id: "jul-rebal", text: "Rebalance check: look at the monthly plan's targets" },
  { m: 11, id: "dec-exit", text: "Before 31 Dec: finish any planned exits so next year's Schedule FA is shorter" },
];

export const ASK_PRESETS = [
  "Will I reach my goal, and what should I change?",
  "What exactly should I buy this month, and why?",
  "Should I sell any holding now?",
  "When is my next tax-saving sell date, and what will I save?",
  "What should I upload next?",
];

export const RANKS: [number, string][] = [
  [0, "Rookie"],
  [3, "Saver"],
  [6, "Investor"],
  [12, "Compounder"],
  [24, "Long-term legend"],
];

/* ---------- the Health screen's plan ---------- */
export const PLAN_DEFAULT: PlanPrefs = { mix: "balanced", div: 5000, monthly: 0, stocks: -1 };
/** your own limits for a portfolio you can keep track of */
export const PLAN_RULES = {
  maxFunds: 12,
  maxStocks: 60,
  minQty: 20,
  /** above this, 20 shares is too much in one stock */ maxPosition: 30000,
};
export const PLAN_MONTHLY = [5000, 10000, 20000, 30000, 50000, 100000];
export const PLAN_DIV = [2000, 5000, 10000, 25000];
export const PLAN_SPLIT = [0.3, 0.5, 0.7];
