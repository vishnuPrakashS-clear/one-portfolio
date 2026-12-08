import { expect, test } from "vitest";
import {
  applyHoldingsReport,
  applyTransactions,
  freshState,
  qtyOf,
  rowsFromHoldingsSheet,
  rowsFromTransactionsSheet,
} from "@/lib/core/abroad";

// INDmoney's 2026 layouts, with made-up numbers
const HOLD = [
  ["Holdings Details"],
  ["As Of Date", "2026-12-08"],
  ["Account Number", "000000000"],
  [],
  [
    "Symbol",
    "Name",
    "Quantity",
    "($) Cost Price",
    "($) Invested Value",
    "($) Market Price",
    "($) Market Value",
    "($) Unrealized Returns",
    "Broker",
  ],
  ["VOO", "Vanguard S&P 500 ETF", 0.05, 600, 30, 650, 32.5, 2.5, "INDMONEY GLOBAL"],
  ["LSE~CSPX", "iShares Core S&P 500 UCITS ETF", 0.1, 800, 80, 780, 78, -2, "INDMONEY GLOBAL"],
  [],
  ["Disclaimer:-"],
];
const TRADES = [
  ["Total Trades", 3],
  ["Total Buy Amount ($)", 125],
  [],
  ["Trade Date", "Ticker", "Side", "Quantity", "($) Price", "($) Amount", "($) Commission", "Status", "Broker"],
  ["2026-10-16", "LSE~CSPX", "Buy", 0.1, 800, 80, 0.1, "FILLED", "INDMONEY GLOBAL"],
  ["2026-06-18", "VOO", "Buy", 0.05, 600, 30, 0.1, "FILLED", "INDMONEY GLOBAL"],
  ["2026-06-19", "VOO", "Buy", 0.01, 610, 6.1, 0, "CANCELLED", "INDMONEY GLOBAL"],
];

test("INDmoney 2026 Holdings Report and Trades Report", () => {
  expect(rowsFromTransactionsSheet(HOLD)).toBeNull(); // the holdings file is never read as trades
  const rep = rowsFromHoldingsSheet(HOLD)!;
  expect(rep).toMatchObject({ asOf: "2026-12-08" });
  expect(rep.rows).toEqual([
    { sym: "VOO", since: null, q: 0.05, avg: 600, px: 650 },
    { sym: "LSE~CSPX", since: null, q: 0.1, avg: 800, px: 780 },
  ]);
  const tx = rowsFromTransactionsSheet(TRADES)!;
  expect(tx.map((t) => t.sym)).toEqual(["LSE~CSPX", "VOO"]); // the cancelled order is left out
  const S = freshState();
  applyHoldingsReport(S, rep, "2026-12-08");
  applyTransactions(S, tx);
  const voo = S.holdings.find((h) => h.sym === "VOO")!;
  expect(qtyOf(voo)).toBeCloseTo(0.05);
  expect(voo.lots[0].d).toBe("2026-06-18");
  expect(voo.price).toBe(650);
});
