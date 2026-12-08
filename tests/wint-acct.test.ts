import { describe, expect, it } from "vitest";
import { indHoldings } from "@/lib/core/india";
import { casAcct } from "@/lib/core/cas";
import type { CasHolding, IndiaState, WintRow } from "@/types/portfolio";

// made-up bonds: the statement calls the Wint demat "Wint Securities" (it used to be FourDegreeWater)
const bond = (isin: string, units: number, value: number): CasHolding =>
  ({
    isin,
    name: "TEST BOND " + isin.slice(-3),
    type: "bond",
    cls: "Debt",
    units,
    price: value / units,
    value,
    acct: "Wint Securities",
    depo: "NSDL",
  }) as CasHolding;
const row = (isin: string, units: number, d: string): WintRow => ({
  isin,
  name: "Test " + isin.slice(-3),
  mat: "2027-12-31",
  units,
  value: 10000 * units,
  invested: 9950 * units,
  upInt: 0,
  upPrin: 0,
  prinRep: 0,
  intG: 0,
  intN: 0,
  tds: 0,
  ytm: 11,
  pType: "",
  iType: "",
  lots: [{ d, q: units, p: 9950 }],
});
const I = (wintAsOf: string): IndiaState => ({
  asOf: "2026-10-31",
  total: 0,
  accounts: [],
  mix: {},
  history: [],
  holdings: [bond("INE000X07001", 1, 10000), bond("INE000X07002", 2, 19840), bond("INE000X07003", 1, 10000)],
  src: {
    wint: {
      asOf: wintAsOf,
      file: "w.xlsx",
      rows: [row("INE000X07001", 1, "2026-05-28"), row("INE000X07002", 2, "2026-06-21")],
      flows: [],
      paid: [],
      ytmAll: 11,
    },
  },
});

describe("Wint bonds in a statement that names the demat Wint Securities", () => {
  it("names both demat names as the Wint account", () => {
    expect(casAcct("WINT SECURITIES PRIVATE LIMITED")).toBe("Wint Wealth (NSDL)");
    expect(casAcct("FOURDEGREEWATER SERVICES PRIVATE LIMITED")).toBe("Wint Wealth (NSDL)");
  });
  it("a newer Wint report replaces the statement's bonds once, with purchase dates, and drops a matured one", () => {
    const H = indHoldings(I("2026-12-08"), "2026-12-08").filter((h) => h.type === "bond");
    expect(H.map((h) => h.isin).sort()).toEqual(["INE000X07001", "INE000X07002"]);
    expect(H.every((h) => h.lots?.every((l) => l.d))).toBe(true);
  });
  it("an older Wint report adds dates to the statement's bonds", () => {
    const H = indHoldings(I("2026-10-01"), "2026-12-08").filter((h) => h.type === "bond");
    expect(H).toHaveLength(3);
    expect(H.find((h) => h.isin === "INE000X07002")!.lots![0].d).toBe("2026-06-21");
  });
});
