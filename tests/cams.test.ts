import { describe, expect, it } from "vitest";
import { camsLots, parseCamsCAS } from "@/lib/core/cams";

// made-up statement in the CAMS + KFintech detailed layout
const LINES = [
  "Consolidated Account Statement",
  "01-Jan-2015 To 08-Dec-2026",
  "This Consolidated Account Statement is brought to you as an investor friendly initiative by CAMS and KFintech",
  "Folio No: 1234567 / 89 KYC : OK PAN : OK",
  "TEST INVESTOR",
  "K123-Kotak Equity Arbitrage Fund - Direct Plan - Growth - ISIN: INF174K01ZZ1(Advisor: DIRECT) Registrar : CAMS",
  "Opening Unit Balance: 0.000",
  "05-Jan-2024 Purchase - Via Internet 4,999.75 140.000 35.7125 140.000",
  "05-Jan-2024 *** Stamp Duty *** 0.25",
  "05-Feb-2024 Systematic Investment (1) 1,999.90 55.000 36.3618 195.000",
  "10-Mar-2025 Redemption - ELECTRONIC PAYMENT (3,800.00) (100.000) 38.0000 95.000",
  "Closing Unit Balance: 95.000 NAV on 08-Dec-2026: INR 40.1234 Total Cost Value: 3,385.00 Market Value on 08-Dec-2026: INR 3,811.72",
  "Folio No: 7654321 KYC : OK PAN : OK",
  "S999-SBI Healthcare Opportunities Fund - Direct Growth",
  "ISIN: INF200K01ZZ2 Registrar : CAMS",
  "Opening Unit Balance: 10.000",
  "12-Jun-2025 Purchase 2,000.00 4.000 500.0000 14.000",
  "Closing Unit Balance: 14.000 NAV on 08-Dec-2026: INR 520.00",
];

describe("CAMS + KFintech detailed statement", () => {
  const r = parseCamsCAS(LINES)!;
  it("reads the period, folios and schemes", () => {
    expect(r.from).toBe("2015-01-01");
    expect(r.to).toBe("2026-12-08");
    expect(r.schemes).toHaveLength(2);
    expect(r.schemes[0]).toMatchObject({ folio: "1234567/89", isin: "INF174K01ZZ1", close: 95 });
    expect(r.schemes[0].name).toMatch(/^Kotak Equity Arbitrage Fund/);
    expect(r.schemes[1]).toMatchObject({ folio: "7654321", isin: "INF200K01ZZ2", open: 10 });
  });
  it("reads purchases and redemptions, skipping stamp duty", () => {
    const tx = r.schemes[0].tx;
    expect(tx.map((t) => t.q)).toEqual([140, 55, -100]);
    expect(tx[0]).toMatchObject({ d: "2024-01-05", amt: 4999.75, nav: 35.7125 });
  });
  it("keeps the purchases still held, oldest sold first", () => {
    const { lots, before } = camsLots(r.schemes[0]);
    expect(before).toBe(0);
    expect(lots.map((l) => [l.d, +l.q.toFixed(3)])).toEqual([
      ["2024-01-05", 40],
      ["2024-02-05", 55],
    ]);
    expect(lots[0].p).toBeCloseTo(35.71, 2);
  });
  it("leaves units bought before the statement undated", () => {
    const { lots, before } = camsLots(r.schemes[1]);
    expect(before).toBe(10);
    expect(lots).toEqual([{ d: "2025-06-12", q: 4, p: 500 }]);
  });
  it("ignores other PDFs", () => {
    expect(parseCamsCAS(["CONSOLIDATED ACCOUNT STATEMENT", "NSDL", "HOLDING STATEMENT AS ON"])).toBeNull();
  });
});
