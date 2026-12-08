"use client";

import { usePortfolio } from "@/components/providers/portfolio-provider";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { Icon } from "@/components/sub/icon";
import { fmtDate } from "@/lib/dates";
import { syncStatus } from "@/lib/sync";

const SRC_NAME: Record<string, string> = {
  grSt: "Groww stocks holdings",
  grStO: "Groww stocks order history",
  grMF: "Groww mutual funds holdings",
  grMFO: "Groww mutual funds order history",
  zd: "Zerodha holdings",
  wint: "Wint Wealth report",
  ib: "IndiaBonds statement",
  ibcf: "IndiaBonds cash flows",
};
/** how fresh the data is, in one small line; amber with an Update link once the newest report is over two weeks old */
function DataAge() {
  const { S, locked } = usePortfolio();
  const I = S?.india;
  if (!I || locked) return null;
  const dates = [I.asOf, ...Object.values(I.src || {}).map((x) => (x as { asOf?: string } | undefined)?.asOf)].filter(
    (d): d is string => !!d,
  );
  if (!dates.length) return null;
  const newest = dates.sort().at(-1)!;
  // the most out-of-date holdings report decides the warning: one old report means its buys and sales are missing
  const behind = syncStatus(S)
    .filter((x) => x.stale)
    .sort((a, b) => (b.days ?? 999) - (a.days ?? 999))[0];
  const old = !!behind;
  const list = Object.entries(I.src || {})
    .filter(([, v]) => (v as { asOf?: string } | undefined)?.asOf)
    .map(([k, v]) => `${SRC_NAME[k] || k}: ${fmtDate((v as { asOf: string }).asOf)}`);
  return (
    <span
      role="note"
      title={[`CDSL/NSDL statement: ${fmtDate(I.asOf)}`, ...list].join("\n")}
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-full px-3 py-1 text-[12.5px] shadow-[inset_0_0_0_1px_var(--color-line)] max-sm:text-[11.5px]",
        old ? "bg-warn-wash text-warn-ink shadow-[inset_0_0_0_1px_var(--color-warn)]" : "bg-card text-muted",
      )}
    >
      <Icon name="clock" className="size-3.5 shrink-0" />
      <span className="truncate">
        {behind ? `${behind.app} ${behind.report.toLowerCase()}: ${behind.days ?? "?"} days old` : `Data from ${fmtDate(newest)}`}
      </span>
      {old && (
        <Link href="/upload" className="shrink-0 font-semibold text-warn-ink underline underline-offset-2">
          Update
        </Link>
      )}
    </span>
  );
}

/** where the data stands: saved, saving, or why it can't be saved */
export function StatusRow() {
  const { status, banner } = usePortfolio();
  return (
    <>
      <div className="flex min-h-[30px] items-center justify-between gap-2 pt-2.5">
        <DataAge />
        <span
          role="status"
          aria-live="polite"
          className="ml-auto flex min-w-0 items-baseline gap-2 rounded-full bg-card px-2.5 py-1 text-[12.5px] text-muted shadow-[inset_0_0_0_1px_var(--color-line)] max-sm:text-[11.5px]"
        >
          <span
            className={cn(
              "inline-block size-2 shrink-0 -translate-y-px rounded-full",
              status.kind === "ok" ? "bg-gain" : status.kind === "err" ? "bg-loss" : "bg-warn",
            )}
          />
          <span className="min-w-0 truncate max-sm:hidden">{status.text}</span>
          <span className="sm:hidden">{status.text.split(" · ")[0].replace(" to your account", "")}</span>
        </span>
      </div>
      {banner && (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 z-[60] flex w-[min(640px,calc(100vw-24px))] -translate-x-1/2 flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] bg-card px-4 py-3 text-[14px] shadow-[inset_0_0_0_1.5px_var(--color-loss),0_16px_40px_-15px_rgb(0_0_0/0.3)] max-sm:bottom-[calc(84px+env(safe-area-inset-bottom))]"
        >
          <b className="text-loss-ink">Supabase</b>
          <span className="flex-[1_1_240px]">{banner.text}</span>
          {banner.action && (
            <button type="button" className="btn btn-primary" onClick={banner.action}>
              {banner.label || "Try again"}
            </button>
          )}
        </div>
      )}
    </>
  );
}
