/* CAMS + KFintech consolidated account statement (detailed): every purchase and redemption of the funds held directly in
   folios, with its date, units and NAV. One Portfolio uses it for the purchase dates of those funds; units and values still
   come from the CDSL/NSDL statement. */
import type { ISODate, Portfolio } from "@/types/portfolio";
import { iso, MON, fmtDate, TODAY } from "@/lib/dates";
import { noteImport } from "@/lib/core/abroad";
import { indHoldings, mfKey } from "@/lib/core/india";

export interface CamsTx {
  d: ISODate;
  desc: string;
  amt: number | null;
  /** units in (+) or out (-) */
  q: number;
  nav: number;
  bal: number;
}
export interface CamsScheme {
  folio: string;
  isin: string;
  name: string;
  open: number;
  close: number | null;
  tx: CamsTx[];
}
export interface CamsResult {
  from: ISODate | null;
  to: ISODate | null;
  schemes: CamsScheme[];
  /** a few transaction-like lines that could not be read, with every digit masked (for the error message only) */
  odd: string[];
}

const DATE = /(\d{2})-([A-Za-z]{3})-(\d{4})/;
const toIso = (s: string): ISODate | null => {
  const m = s.match(DATE);
  return m && MON[m[2].toLowerCase()] != null ? iso(+m[3], MON[m[2].toLowerCase()], +m[1]) : null;
};
/** "1,234.567", "(1,234.567)" or "-1,234.567" */
const NUM = /^\(?-?[\d,]*\d\.\d+\)?$/;
const num = (s: string) => {
  const neg = /^\(|^-/.test(s);
  const v = +s.replace(/[(),-]/g, "");
  return neg ? -v : v;
};

export function isCamsCAS(lines: string[]): boolean {
  const t = lines.slice(0, 80).join(" ") + " " + lines.join(" ").slice(0, 20000);
  return /Consolidated Account Statement/i.test(t) && /CAMS|KFin|Karvy/i.test(t) && /Folio No/i.test(t) && /Unit Balance/i.test(t);
}

export function parseCamsCAS(lines: string[]): CamsResult | null {
  if (!isCamsCAS(lines)) return null;
  const out: CamsResult = { from: null, to: null, schemes: [], odd: [] };
  const head = lines.slice(0, 40).join(" ");
  const pm = head.match(/(\d{2}-[A-Za-z]{3}-\d{4})\s*(?:To|-|to)\s*(\d{2}-[A-Za-z]{3}-\d{4})/);
  if (pm) {
    out.from = toIso(pm[1]);
    out.to = toIso(pm[2]);
  }
  let folio = "",
    cur: CamsScheme | null = null,
    pendingName = "",
    pendingIsin = "";
  const start = () => {
    cur = { folio, isin: pendingIsin, name: pendingName, open: 0, close: null, tx: [] };
    out.schemes.push(cur);
    pendingIsin = pendingName = "";
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) continue;
    let m = line.match(/Folio No\s*:?\s*([0-9A-Z][0-9A-Z /]*?)(?=\s+(?:KYC|PAN|$)|$)/i);
    if (m) {
      folio = m[1].replace(/\s+/g, "");
      continue;
    }
    m = line.match(/ISIN\s*:?\s*(IN[EF][A-Z0-9]{9})/);
    if (m) {
      pendingIsin = m[1];
      pendingName = line
        .slice(0, line.search(/[-\s]*ISIN/))
        .replace(/^[A-Z0-9]{2,8}\s*-\s*/, "")
        .replace(/\s*-\s*$/, "")
        .trim();
      // a scheme without an "Opening Unit Balance" line still starts here
      start();
      continue;
    }
    m = line.match(/Opening Unit Balance\s*:?\s*(\(?-?[\d,]+\.\d+\)?)/i);
    if (m) {
      if (!cur || (cur as CamsScheme).tx.length || (cur as CamsScheme).close != null) start();
      (cur as unknown as CamsScheme).open = num(m[1]);
      continue;
    }
    m = line.match(/Closing Unit Balance\s*:?\s*(\(?-?[\d,]+\.\d+\)?)/i);
    if (m) {
      if (cur) (cur as CamsScheme).close = num(m[1]);
      continue;
    }
    const dm = line.match(/^(\d{2}-[A-Za-z]{3}-\d{4})\s+(.*)$/);
    if (!dm || !cur) continue;
    const d = toIso(dm[1]);
    if (!d) continue;
    const toks = dm[2].split(" ");
    const nums: string[] = [];
    while (toks.length && NUM.test(toks[toks.length - 1])) nums.unshift(toks.pop()!);
    const desc = toks.join(" ");
    if (nums.length < 3) {
      // stamp duty, STT, nominee registration and other lines that don't move units
      if (nums.length === 0 && !/\*\*\*/.test(desc) && out.odd.length < 3 && /\d/.test(dm[2])) out.odd.push(line.replace(/\d/g, "9"));
      continue;
    }
    const bal = num(nums[nums.length - 1]),
      nav = Math.abs(num(nums[nums.length - 2])),
      units = num(nums[nums.length - 3]),
      amt = nums.length >= 4 ? num(nums[nums.length - 4]) : null;
    const sc = cur as CamsScheme;
    const prev = sc.tx.length ? sc.tx[sc.tx.length - 1].bal : sc.open;
    // the unit balance column says which way the units moved, whatever the brackets
    let q = bal - prev;
    if (Math.abs(Math.abs(q) - Math.abs(units)) > 0.02)
      q = /redem|switch.?out|withdraw|transfer.?out|sell/i.test(desc) ? -Math.abs(units) : units;
    if (Math.abs(q) < 1e-6) continue;
    sc.tx.push({ d, desc, amt, q, nav, bal });
  }
  out.schemes = out.schemes.filter((s) => s.isin || s.tx.length || s.close);
  return out.schemes.length ? out : null;
}

/** the purchases still held at the end of the statement, oldest first (redemptions take the oldest units first) */
export function camsLots(s: CamsScheme): { lots: { d: ISODate; q: number; p: number | null }[]; before: number } {
  const q: { d: ISODate | null; q: number; p: number | null }[] = s.open > 1e-6 ? [{ d: null, q: s.open, p: null }] : [];
  for (const t of s.tx) {
    if (t.q > 0) {
      const p = t.amt != null && t.amt > 0 && Math.abs(t.amt / t.q - t.nav) / t.nav < 0.05 ? t.amt / t.q : t.nav;
      q.push({ d: t.d, q: t.q, p: /bonus/i.test(t.desc) ? 0 : p });
    } else {
      let need = -t.q;
      while (need > 1e-6 && q.length) {
        const l = q[0],
          take = Math.min(l.q, need);
        l.q -= take;
        need -= take;
        if (l.q <= 1e-6) q.shift();
      }
    }
  }
  const before = q.filter((l) => !l.d).reduce((a, l) => a + l.q, 0);
  return { lots: q.filter((l): l is { d: ISODate; q: number; p: number | null } => !!l.d && l.q > 1e-6), before };
}

const digits = (s: unknown) => String(s || "").replace(/\D/g, "");

export function applyCams(state: Portfolio, r: CamsResult, fname: string): string[] {
  const I = state.india;
  if (!I) return ["Upload your CDSL or NSDL consolidated statement (CAS) first; the CAMS statement adds purchase dates to it"];
  I.mfLots = I.mfLots || {};
  const H = indHoldings(I).filter((h) => h.type === "mf");
  const ch: string[] = [];
  let n = 0,
    early = 0;
  for (const s of r.schemes) {
    const { lots, before } = camsLots(s);
    if (!lots.length && !before) continue;
    const f = digits(s.folio);
    const byIsin = H.filter((h) => s.isin && h.isin === s.isin);
    const h =
      byIsin.find((x) => f && digits(x.folio) === f) ||
      (byIsin.length === 1 ? byIsin[0] : null) ||
      H.find((x) => f && digits(x.folio) === f && mfKey(x.name) === mfKey(s.name)) ||
      null;
    if (!h) continue; // a fund you no longer hold, or one already covered by another account
    const key = String(h.folio || mfKey(h.name));
    I.mfLots[key] = lots;
    n++;
    const got = lots.reduce((a, l) => a + l.q, 0);
    if (before > 0.01) early++;
    ch.push(
      `${h.name}: ${lots.length} purchase${lots.length === 1 ? "" : "s"} with dates · ${got.toFixed(3)} of ${h.units.toFixed(3)} units${
        before > 0.01 ? ` (${before.toFixed(3)} units were bought before ${r.from ? fmtDate(r.from) : "this statement starts"})` : ""
      }`,
    );
  }
  if (!n) {
    return [
      r.schemes.length
        ? `Read ${r.schemes.length} fund${r.schemes.length === 1 ? "" : "s"}, but none match a fund folio in your CDSL/NSDL statement`
        : "No fund transactions found in this statement",
    ];
  }
  noteImport(state, { kind: "cams", period: r.to || TODAY(), count: n, file: fname });
  if (early)
    ch.push(
      `This statement starts on ${r.from ? fmtDate(r.from) : "a later date"}. For the older purchases, request it again on camsonline.com with an earlier From date.`,
    );
  return ch;
}
