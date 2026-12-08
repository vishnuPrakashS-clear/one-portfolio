"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { usePortfolio } from "@/components/providers/portfolio-provider";
import { NAV_GROUPS, groupOf } from "@/constants";
import { Icon } from "@/components/sub/icon";
import { cn } from "@/lib/utils";
import { setTheme, useTheme } from "@/lib/theme";
import type { IconName } from "@/components/sub/icon";

function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-full text-ink no-underline" aria-label="One Portfolio, home">
      <span className="grid size-9 place-items-center rounded-[10px] bg-lime-2 text-white" aria-hidden>
        <Icon name="trend" className="size-5" strokeWidth={2.4} />
      </span>
      <b className="text-[17px] font-bold tracking-[-0.01em] whitespace-nowrap max-[1180px]:min-[641px]:hidden">One Portfolio</b>
    </Link>
  );
}

export function Navbar() {
  const path = usePathname() || "/";
  const { user, S, cur, setCur, lockNow, signOut, locked } = usePortfolio();
  const theme = useTheme();
  if (!user || locked) return null;
  const active = groupOf(path)?.id;
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-card pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-[1440px] items-center gap-3.5 px-6 max-sm:px-4 max-sm:py-2.5">
          <Logo />
          <nav
            aria-label="Sections"
            className="isolate hidden min-w-0 flex-1 [scrollbar-width:none] items-center justify-center gap-1 overflow-x-auto py-3 sm:flex"
          >
            {NAV_GROUPS.map((n) => {
              const on = active === n.id;
              return (
                <Link
                  key={n.id}
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "relative flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[15px] leading-none font-semibold whitespace-nowrap no-underline transition-colors",
                    on ? "text-on-act" : "text-body hover:bg-tint hover:text-ink",
                  )}
                >
                  {on && (
                    <motion.i
                      layoutId="nav-pill"
                      className="absolute inset-0 -z-[1] rounded-full bg-act-a"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      aria-hidden
                    />
                  )}
                  <Icon name={n.icon as IconName} className="size-[18px]" strokeWidth={on ? 2.3 : 1.9} />
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Link href="/upload" className="btn btn-primary min-h-[38px] px-3.5 max-sm:w-[38px] max-sm:px-0" aria-label="Upload statements">
              <Icon name="upload" />
              <span className="max-sm:hidden">Upload</span>
            </Link>
            <div className="inline-flex rounded-[10px] bg-tint p-[3px]" role="group" aria-label="Show money in">
              {(["INR", "USD"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cur === c}
                  onClick={() => setCur(c)}
                  title={c === "INR" ? "Show rupee amounts" : "Show dollar amounts"}
                  className={cn(
                    "grid h-8 min-w-[34px] cursor-pointer place-items-center rounded-[8px] text-[14px] font-bold transition-colors",
                    cur === c ? "bg-card text-ink shadow-[0_1px_2px_rgb(0_0_0/0.15)]" : "text-muted",
                  )}
                >
                  {c === "INR" ? "₹" : "$"}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn size-[38px] min-h-0 p-0"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} />
            </button>
            {S?.lock && (
              <button
                type="button"
                className="btn size-[38px] min-h-0 p-0"
                onClick={lockNow}
                aria-label="Lock the app"
                title="Lock the app"
              >
                <Icon name="lock" />
              </button>
            )}
            <button
              type="button"
              className="btn size-[38px] min-h-0 p-0"
              onClick={() => void signOut()}
              aria-label="Sign out"
              title={`Sign out (${user.email})`}
            >
              <Icon name="signout" />
            </button>
          </div>
        </div>
      </header>

      {/* phones: the five sections in a bottom bar */}
      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 gap-0.5 border-t border-line bg-card px-1.5 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] sm:hidden"
      >
        {NAV_GROUPS.map((n) => {
          const on = active === n.id;
          return (
            <Link
              key={n.id}
              href={n.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "relative grid min-h-[52px] content-center justify-items-center gap-1 rounded-[12px] px-0.5 text-[11.5px] leading-tight font-semibold no-underline",
                on ? "text-lime" : "text-muted",
              )}
            >
              {on && <motion.i layoutId="nav-dot" className="absolute top-0 h-[3px] w-8 rounded-b-full bg-lime" aria-hidden />}
              <Icon name={n.icon as IconName} className="size-[22px]" strokeWidth={on ? 2.3 : 1.8} />
              {n.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
