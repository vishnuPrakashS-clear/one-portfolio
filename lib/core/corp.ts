/* Corporate actions on Indian shares: bonus issues, splits (and consolidations) and demergers.
   They add or change shares without an order, so an order history alone leaves those shares undated. The actions come from
   NSE's corporate-actions feed (through the corp-actions function); the cost split of a demerger is not in that feed and
   comes from the company's own announcement, listed in DEMERGERS.
   Indian tax rules applied:
   - bonus shares cost ₹0 and are held from their allotment (taken as the record date);
   - after a split each share keeps its purchase date, and its price is divided by the split ratio;
   - shares received in a demerger keep the parent shares' purchase dates, and the parent's cost is divided between the two
     companies in the ratio the company announced. */
import type { ISODate, IndLot, OrderRow } from "@/types/portfolio";
import { iso, MON } from "@/lib/dates";

export interface CorpAct {
  kind: "bonus" | "split" | "demerger";
  ex: ISODate;
  rec: ISODate;
  /** bonus: new shares per share held; split: shares after per share before (below 1 for a consolidation) */
  f: number;
  /** NSE's wording, e.g. "Bonus 1:1" */
  s: string;
}
export interface CorpState {
  at: ISODate;
  /** by company (issuer key, see issuerKey) */
  by: Record<string, { sym: string | null; acts: CorpAct[] }>;
}

/** demergers with the cost split each company announced (shares of the new company per parent share, and its cost share) */
export const DEMERGERS: {
  parent: string;
  ex: ISODate;
  child: string;
  per: number;
  childCost: number;
  note: string;
}[] = [
  {
    // Tata Motors: commercial vehicles demerged into Tata Motors Ltd (TMCV); the parent became Tata Motors Passenger Vehicles
    parent: "INE155A01",
    ex: "2025-10-14",
    child: "INE1TAE01",
    per: 1,
    childCost: 0.3115,
    note: "Tata Motors filing of 12 Nov 2025: 68.85% of the cost stays with Tata Motors Passenger Vehicles, 31.15% goes to Tata Motors (CV)",
  },
];

/** the company and security type an ISIN belongs to: a split gives a new ISIN, but this part stays the same */
export const issuerKey = (isin: string) => String(isin || "").slice(0, 9);

const nseDate = (s: string): ISODate | null => {
  const m = String(s || "").match(/(\d{1,2})-([A-Za-z]{3})-(\d{4})/);
  return m && MON[m[2].toLowerCase()] != null ? iso(+m[3], MON[m[2].toLowerCase()], +m[1]) : null;
};
/** NSE's corporate-action rows → the actions that change a share count */
export function parseActions(rows: { s: string; ex: string; rec: string }[]): CorpAct[] {
  const out: CorpAct[] = [];
  for (const r of rows || []) {
    const ex = nseDate(r.ex) || nseDate(r.rec);
    if (!ex) continue;
    const rec = nseDate(r.rec) || ex,
      s = String(r.s || "").trim();
    let m = s.match(/bonus\s*(\d+)\s*:\s*(\d+)/i);
    if (m && +m[2] > 0) {
      out.push({ kind: "bonus", ex, rec, f: +m[1] / +m[2], s });
      continue;
    }
    m = s.match(/from\s*r[se]\.?\s*([\d.]+)\s*\/?-?\s*(?:per\s*share\s*)?to\s*r[se]\.?\s*([\d.]+)/i);
    if (m && +m[2] > 0 && /split|sub-?division|consolidat/i.test(s)) {
      out.push({ kind: "split", ex, rec, f: +m[1] / +m[2], s });
      continue;
    }
    if (/demerger/i.test(s)) out.push({ kind: "demerger", ex, rec, f: 1, s });
  }
  return out.sort((a, b) => a.ex.localeCompare(b.ex));
}

type Lot = { d: ISODate; q: number; p: number; tag?: string | null };
/** purchases still held, oldest first, after replaying the orders with the company's actions in date order.
    seeds are shares received from another company (a demerger), added on that action's ex-date. */
export function replayLots(
  orders: OrderRow[],
  acts: CorpAct[],
  today: ISODate,
  seeds: { ex: ISODate; lots: Lot[] }[] = [],
  onDemerger?: (ex: ISODate, held: Lot[]) => void,
): Lot[] {
  type Ev = { d: ISODate; k: number; o?: OrderRow; a?: CorpAct; seed?: Lot[] };
  // on the same day the action comes first: shares bought on the ex-date don't get the bonus
  const ev: Ev[] = [
    ...acts.filter((a) => a.ex <= today).map((a) => ({ d: a.ex, k: 0, a })),
    ...seeds.map((s) => ({ d: s.ex, k: 1, seed: s.lots })),
    ...orders.map((o) => ({ d: o.d, k: o.s > 0 ? 2 : 3, o })),
  ].sort((x, y) => x.d.localeCompare(y.d) || x.k - y.k);
  let lots: Lot[] = [];
  for (const e of ev) {
    if (e.seed) lots.push(...e.seed.map((l) => ({ ...l })));
    else if (e.o) {
      const o = e.o;
      if (o.s > 0) lots.push({ d: o.d, q: o.q, p: o.v / o.q });
      else {
        let r = o.q;
        while (r > 1e-6 && lots.length) {
          const l = lots[0],
            t = Math.min(l.q, r);
          l.q -= t;
          r -= t;
          if (l.q <= 1e-6) lots.shift();
        }
      }
    } else if (e.a && lots.length) {
      const a = e.a;
      if (a.kind === "split") lots = lots.map((l) => ({ ...l, q: l.q * a.f, p: l.p / a.f }));
      else if (a.kind === "bonus") {
        const held = lots.reduce((s, l) => s + l.q, 0),
          add = Math.floor(held * a.f + 1e-6);
        if (add > 0) lots.push({ d: a.rec, q: add, p: 0, tag: "bonus" });
      } else if (a.kind === "demerger" && onDemerger) onDemerger(a.ex, lots);
    }
  }
  return lots;
}

/** dated lots for every company in the order history, with bonus, split and demerger shares added.
    Keyed by issuer key; companies with no actions get the same lots plain FIFO gives. */
export function lotsByCompany(orders: OrderRow[], corp: CorpState | undefined, today: ISODate): Record<string, IndLot[]> {
  const by: Record<string, OrderRow[]> = {};
  for (const o of orders) if (o.isin) (by[issuerKey(o.isin)] = by[issuerKey(o.isin)] || []).push(o);
  // NSE's list, plus the demergers above in case the feed hasn't been fetched yet
  const acts = (k: string): CorpAct[] => {
    const a = corp?.by[k]?.acts || [];
    const add = DEMERGERS.filter((dm) => dm.parent === k && !a.some((x) => x.kind === "demerger" && x.ex === dm.ex)).map((dm) => ({
      kind: "demerger" as const,
      ex: dm.ex,
      rec: dm.ex,
      f: 1,
      s: "Demerger",
    }));
    return add.length ? [...a, ...add].sort((x, y) => x.ex.localeCompare(y.ex)) : a;
  };
  // demerger parents first: what they hand to the new company
  const seeds: Record<string, { ex: ISODate; lots: Lot[] }[]> = {};
  const parentAdj: Record<string, { ex: ISODate; keep: number }> = {};
  for (const dm of DEMERGERS) {
    if (!by[dm.parent]) continue;
    replayLots(by[dm.parent], acts(dm.parent), today, [], (ex, held) => {
      if (ex !== dm.ex) return;
      (seeds[dm.child] = seeds[dm.child] || []).push({
        ex,
        lots: held.map((l) => ({ d: l.d, q: l.q * dm.per, p: (l.p * dm.childCost) / dm.per, tag: l.tag })),
      });
      parentAdj[dm.parent] = { ex, keep: 1 - dm.childCost };
    });
  }
  const out: Record<string, IndLot[]> = {};
  for (const k of new Set([...Object.keys(by), ...Object.keys(seeds)])) {
    const adj = parentAdj[k];
    const lots = replayLots(by[k] || [], acts(k), today, seeds[k] || [], (ex, held) => {
      // the parent keeps its share of the cost
      if (adj && ex === adj.ex) for (const l of held) l.p *= adj.keep;
    });
    out[k] = lots.map((l) => ({ d: l.d, q: l.q, p: l.p, ...(l.tag ? { tag: l.tag } : {}) }));
  }
  return out;
}

/** the companies to look up: every company in the order history, and Indian shares held (with their NSE code if known) */
export function corpItems(I: {
  src?: { grStO?: { rows: OrderRow[] } };
  holdings: { isin: string; name: string; type: string }[];
  watch?: { isin: string | null; nse?: string | null }[];
}): { key: string; isin: string; name: string; nse?: string }[] {
  const m = new Map<string, { key: string; isin: string; name: string; nse?: string }>();
  for (const o of (I.src?.grStO?.rows || []).slice().sort((a, b) => b.d.localeCompare(a.d)))
    if (o.isin && /^INE/.test(o.isin) && !m.has(issuerKey(o.isin)))
      m.set(issuerKey(o.isin), { key: issuerKey(o.isin), isin: o.isin, name: o.n });
  const nse = new Map((I.watch || []).filter((w) => w.isin && w.nse).map((w) => [w.isin as string, w.nse as string]));
  for (const h of I.holdings)
    if ((h.type === "stock" || h.type === "invit") && /^INE/.test(h.isin)) {
      const k = issuerKey(h.isin);
      // the held ISIN wins (after a split the old one may no longer resolve)
      m.set(k, { key: k, isin: h.isin, name: h.name, ...(nse.get(h.isin) ? { nse: nse.get(h.isin) } : {}) });
    }
  return [...m.values()];
}
/** whether the stored actions need a refresh: older than 3 days, or a company not looked up yet */
export function corpStale(I: Parameters<typeof corpItems>[0] & { corp?: CorpState }, today: ISODate): boolean {
  if (!I.src?.grStO?.rows?.length) return false;
  const c = I.corp;
  if (!c || Date.parse(today) - Date.parse(c.at) >= 3 * 86400000) return true;
  return corpItems(I).some((x) => !c.by[x.key]);
}
