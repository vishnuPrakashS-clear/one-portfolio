"use client";

/* Asks you, at most once a day, to upload fresh holdings reports when any is more than a week behind Groww, Zerodha or
   INDmoney. "Tomorrow" snoozes it on this device until the next day. */

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { usePortfolio } from "@/components/providers/portfolio-provider";
import { syncStatus, SYNC_DAYS } from "@/lib/sync";
import { fmtDate, TODAY } from "@/lib/dates";
import { prefs, cn } from "@/lib/utils";
import { Icon } from "@/components/sub/icon";
import { Modal } from "./dialogs";

const KEY = "op-sync-snooze";

export function SyncPrompt() {
  const { S, user, locked } = usePortfolio(),
    path = usePathname() || "";
  const [closed, setClosed] = useState(() => prefs.get(KEY) === TODAY());
  const items = syncStatus(S),
    stale = items.filter((x) => x.stale);
  const open = !!user && !locked && !closed && stale.length > 0 && !/\/upload\/?$/.test(path);
  const snooze = () => {
    prefs.set(KEY, TODAY());
    setClosed(true);
  };
  return (
    <Modal open={open} onClose={snooze} label="Time to sync your holdings" className="w-[min(560px,calc(100vw-24px))]">
      <div className="grid gap-4 p-1 text-left">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-warn-wash text-warn-ink">
            <Icon name="refresh" className="size-5" />
          </span>
          <div className="grid gap-1">
            <b className="font-display text-[20px] font-semibold text-ink">Time to sync with your apps</b>
            <p className="text-[14px] text-body">
              Prices update by themselves every evening, but a buy or a sale only shows up here after you upload a fresh holdings report.
              {stale.length === 1 ? " One report is" : ` ${stale.length} reports are`} more than {SYNC_DAYS} days old.
            </p>
          </div>
        </div>
        <ul className="grid gap-2">
          {items.map((x) => (
            <li key={x.id} className={cn("grid gap-0.5 rounded-[14px] p-3", x.stale ? "bg-warn-wash" : "bg-tint")}>
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <b className="text-[14.5px] text-ink">
                  {x.app} · {x.report}
                </b>
                <span className={cn("num text-[12.5px] font-semibold", x.stale ? "text-warn-ink" : "text-gain-ink")}>
                  {x.asOf ? `${fmtDate(x.asOf)} · ${x.days} day${x.days === 1 ? "" : "s"} old` : "never uploaded"}
                </span>
              </span>
              {x.stale && <span className="text-[13px] text-body">{x.where}</span>}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={snooze}>
            Remind me tomorrow
          </button>
          <Link href="/upload" className="btn btn-primary" onClick={snooze}>
            <Icon name="upload" />
            Upload now
          </Link>
        </div>
      </div>
    </Modal>
  );
}
