import { describe, expect, it } from "vitest";
import { issuerKey, lotsByCompany, parseActions, replayLots, type CorpState } from "@/lib/core/corp";
import type { OrderRow } from "@/types/portfolio";

const buy = (isin: string, d: string, q: number, v: number): OrderRow => ({ isin, n: "X", s: 1, q, v, d });
const sell = (isin: string, d: string, q: number): OrderRow => ({ isin, n: "X", s: -1, q, v: 0, d });
const T = "2026-12-08";

describe("NSE corporate-action wording", () => {
  it("reads bonus, split, consolidation and demerger rows", () => {
    const a = parseActions([
      { s: "Bonus 1:1", ex: "26-Aug-2025", rec: "27-Aug-2025" },
      { s: "Bonus 1:2", ex: "02-Jul-2024", rec: "02-Jul-2024" },
      { s: "Face Value Split (Sub-Division) - From Rs 5/- Per Share To Re 1/- Per Share", ex: "14-Jan-2026", rec: "14-Jan-2026" },
      { s: "Face Value Split From Rs.10/- To Rs.2/-", ex: "12-Sep-2011", rec: "13-Sep-2011" },
      { s: "Consolidation From Rs 1/- To Rs 10/-", ex: "01-Feb-2023", rec: "-" },
      { s: "Demerger", ex: "14-Oct-2025", rec: "14-Oct-2025" },
      { s: "Buy Back", ex: "05-Jun-2026", rec: "05-Jun-2026" },
    ]);
    expect(a.map((x) => [x.kind, x.ex, x.f])).toEqual([
      ["split", "2011-09-12", 5],
      ["split", "2023-02-01", 0.1],
      ["bonus", "2024-07-02", 0.5],
      ["bonus", "2025-08-26", 1],
      ["demerger", "2025-10-14", 1],
      ["split", "2026-01-14", 5],
    ]);
    expect(a.find((x) => x.f === 1 && x.kind === "bonus")!.rec).toBe("2025-08-27");
  });
});

describe("replaying orders with corporate actions", () => {
  it("adds bonus shares at ₹0 on the record date, only for shares held before the ex-date", () => {
    const acts = parseActions([{ s: "Bonus 1:1", ex: "26-Aug-2025", rec: "27-Aug-2025" }]);
    const lots = replayLots([buy("INE0", "2025-07-28", 4, 4000), buy("INE0", "2025-08-26", 2, 1900)], acts, T);
    expect(lots.map((l) => [l.d, l.q, l.p])).toEqual([
      ["2025-07-28", 4, 1000],
      ["2025-08-27", 4, 0],
      ["2025-08-26", 2, 950],
    ]);
  });
  it("rounds a 1:2 bonus down to whole shares", () => {
    const acts = parseActions([{ s: "Bonus 1:2", ex: "02-Jul-2024", rec: "02-Jul-2024" }]);
    const lots = replayLots([buy("INE0", "2024-06-20", 3, 300)], acts, T);
    expect(lots.reduce((s, l) => s + l.q, 0)).toBe(4);
  });
  it("keeps purchase dates through a split and divides the price", () => {
    const acts = parseActions([{ s: "Face Value Split From Rs 5/- To Re 1/-", ex: "14-Jan-2026", rec: "14-Jan-2026" }]);
    const lots = replayLots([buy("INE0", "2024-11-01", 1, 1750)], acts, T);
    expect(lots).toEqual([{ d: "2024-11-01", q: 5, p: 350 }]);
  });
  it("ignores an action whose ex-date is still to come", () => {
    const acts = parseActions([{ s: "Bonus 1:1", ex: "30-Dec-2026", rec: "30-Dec-2026" }]);
    expect(replayLots([buy("INE0", "2026-01-01", 1, 100)], acts, T)).toHaveLength(1);
  });
});

describe("company grouping and demergers", () => {
  it("joins orders under the old ISIN to the holding's new ISIN after a split", () => {
    expect(issuerKey("INE237A01028")).toBe(issuerKey("INE237A01036"));
    const corp: CorpState = {
      at: T,
      by: {
        INE237A01: { sym: "KOTAKBANK", acts: parseActions([{ s: "Face Value Split From Rs 5/- To Re 1/-", ex: "14-Jan-2026", rec: "-" }]) },
      },
    };
    const by = lotsByCompany([buy("INE237A01028", "2024-11-01", 1, 1750)], corp, T);
    expect(by.INE237A01).toEqual([{ d: "2024-11-01", q: 5, p: 350 }]);
  });
  it("gives the new company the parent's purchase dates and splits the cost (Tata Motors, 68.85 / 31.15)", () => {
    const orders = [
      buy("INE155A01022", "2024-09-18", 2, 2000),
      buy("INE155A01022", "2025-02-07", 1, 700),
      sell("INE155A01022", "2026-10-07", 3),
    ];
    const by = lotsByCompany(orders, undefined, T);
    expect(by.INE155A01).toEqual([]);
    expect(by.INE1TAE01.map((l) => [l.d, l.q, +(l.p as number).toFixed(2)])).toEqual([
      ["2024-09-18", 2, 311.5],
      ["2025-02-07", 1, 218.05],
    ]);
  });
  it("keeps the parent's share of the cost when the parent is still held", () => {
    const by = lotsByCompany([buy("INE155A01022", "2024-09-18", 1, 1000)], undefined, T);
    expect(+(by.INE155A01[0].p as number).toFixed(2)).toBe(688.5);
  });
});
