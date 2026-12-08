/* Which holdings reports are behind the apps they come from. Prices update by themselves every evening, but a buy or a
   sale only reaches One Portfolio through a fresh holdings report, so each source you've used is checked for age. */

import type { ISODate, Portfolio } from "@/types/portfolio";
import { daysBetween, TODAY } from "@/lib/dates";
import { hasAbroad, lastImport } from "@/lib/core/abroad";

export interface SyncItem {
  id: string;
  app: string;
  report: string;
  /** where to download it in the app */
  where: string;
  asOf: ISODate | null;
  days: number | null;
  stale: boolean;
}
/** holdings older than this many days are flagged */
export const SYNC_DAYS = 7;

export function syncStatus(S: Portfolio | null, today: ISODate = TODAY()): SyncItem[] {
  if (!S) return [];
  const src = (S.india?.src || {}) as Record<string, { asOf?: ISODate } | undefined>;
  const rows: Omit<SyncItem, "days" | "stale">[] = [];
  const add = (id: string, app: string, report: string, where: string, asOf: ISODate | null | undefined, used: boolean) => {
    if (used) rows.push({ id, app, report, where, asOf: asOf || null });
  };
  add("grSt", "Groww", "Stocks holdings", "Groww → Profile → Reports → Stocks → Holdings report", src.grSt?.asOf, !!src.grSt);
  add("grMF", "Groww", "Mutual fund holdings", "Groww → Profile → Reports → Mutual funds → Holdings report", src.grMF?.asOf, !!src.grMF);
  add("zd", "Zerodha", "Holdings", "Zerodha Console → Portfolio → Holdings → Download", src.zd?.asOf, !!src.zd);
  if (hasAbroad(S)) {
    const r = lastImport(S, "report");
    add(
      "ind",
      "INDmoney",
      "US stocks Holdings Report",
      "INDmoney → Global → My US Stocks → Reports → Holdings Report",
      r ? String(r.period) : null,
      true,
    );
  }
  return rows.map((r) => {
    const days = r.asOf ? daysBetween(r.asOf, today) : null;
    return { ...r, days, stale: days == null || days > SYNC_DAYS };
  });
}
