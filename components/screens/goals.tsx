"use client";

/* How the goal verdict reads, for the Home tile (the goal itself is checked on the Future page). */
import type { GoalResult } from "@/lib/model";
import type { IconName } from "@/components/sub/icon";
import type { Goal } from "@/types/portfolio";

export const VERDICTS: {
  title: string;
  color: string;
  wash: string;
  icon: IconName;
  text: (g: Goal, r: GoalResult, m: (v: number) => string, s: (v: number) => string) => string;
}[] = [
  {
    title: "Not on track yet",
    color: "var(--color-loss-ink)",
    wash: "var(--color-loss-wash)",
    icon: "alert",
    text: (g, r, m, s) =>
      `Even a strong market gets you to about ${s(r.v[2])}. Investing about ${m(Math.ceil(r.need / 500) * 500)} a month (now ${m(r.sip)}) reaches ${s(g.amt)} at the likely rate.`,
  },
  {
    title: "Only in a strong market",
    color: "var(--color-warn-ink)",
    wash: "var(--color-warn-wash)",
    icon: "up",
    text: (g, r, m, s) =>
      `Likely about ${s(r.v[1])}. To reach ${s(g.amt)} at the likely rate, invest about ${m(Math.ceil(r.need / 500) * 500)} a month instead of ${m(r.sip)}.`,
  },
  {
    title: "On track at the likely rate",
    color: "var(--color-gain-ink)",
    wash: "var(--color-gain-wash)",
    icon: "check",
    text: (g, r, _m, s) => `Likely about ${s(r.v[1])} by ${g.year}. A cautious market would leave you at ${s(r.v[0])}.`,
  },
  {
    title: "On track, even in a cautious market",
    color: "var(--color-lime)",
    wash: "var(--color-gain-wash)",
    icon: "check",
    text: (g, r, _m, s) => `Cautious ${s(r.v[0])}, likely ${s(r.v[1])} by ${g.year}.`,
  },
];
