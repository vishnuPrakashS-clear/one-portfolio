"use client";

/* The tabs of the section you're in (e.g. Holdings: Mutual funds · Stocks · Bonds · US stocks), under the header.
   One row, always in the same place, so every page says where you are and what sits next to it. */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { groupOf, tabOf } from "@/constants";
import { Icon, type IconName } from "@/components/sub/icon";
import { cn } from "@/lib/utils";

export function SectionTabs() {
  const path = usePathname() || "/",
    g = groupOf(path),
    cur = tabOf(path);
  if (!g || g.tabs.length < 2) return null;
  return (
    <nav aria-label={g.label} className="sticky top-[68px] z-20 -mx-1 max-sm:top-[58px]">
      <div className="isolate flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-[18px] bg-card/85 p-1.5 shadow-[0_8px_30px_-18px_rgb(0_0_0/0.35),inset_0_0_0_1px_var(--color-line)] backdrop-blur-md">
        {g.tabs.map((t) => {
          const on = cur?.href === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "relative flex min-w-0 flex-1 items-center gap-2.5 rounded-[13px] px-3.5 py-2.5 no-underline transition-colors max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:py-1.5",
                on ? "text-ink" : "text-body hover:bg-tint",
              )}
            >
              {on && (
                <motion.i
                  layoutId={`tab-${g.id}`}
                  className="absolute inset-0 -z-[1] rounded-[13px] bg-tint shadow-[inset_0_0_0_1.5px_var(--c)]"
                  style={{ ["--c" as string]: t.color || "var(--color-act-a)" }}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden
                />
              )}
              <span
                className="grid size-8 shrink-0 place-items-center rounded-[10px] text-white max-sm:size-7"
                style={{ background: t.color || "var(--color-act-a)", opacity: on ? 1 : 0.75 }}
                aria-hidden
              >
                <Icon name={(t.icon || "pie") as IconName} className="size-[17px] max-sm:size-4" strokeWidth={2.2} />
              </span>
              <span className="grid min-w-0 leading-tight">
                <b className="truncate text-[14.5px] font-semibold whitespace-nowrap max-sm:hidden">{t.label}</b>
                <b className="truncate text-center text-[12px] font-semibold whitespace-nowrap sm:hidden">{t.short || t.label}</b>
                <span className="truncate text-[12px] text-muted max-md:hidden">{t.note}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
