"use client";

/* The Future page's explanations: your goal checked with the same inputs as the sliders, where the yearly rate comes
   from, and the year-by-year bars broken into today's money, what you add and growth. */

import { useState } from "react";
import { usePortfolio } from "@/components/providers/portfolio-provider";
import { CATEGORIES, CAT_ORDER, GOAL_AMOUNTS } from "@/constants";
import { goalYears, type Model } from "@/lib/model";
import { grow, monthlyFor, type Growth } from "@/lib/future";
import { Card, CardHead } from "./ui";
import { Chips } from "./chips";
import { Icon } from "./icon";
import { cn } from "@/lib/utils";

const PCT = (r: number) => `${(r * 100).toFixed(1).replace(/\.0$/, "")}%`;
const C_TODAY = "#94a3b8",
  C_ADD = "#0ea5e9",
  C_GROW = "var(--color-lime-2)";

/** why each kind of investment gets the rate it gets */
const WHY: Record<string, string> = {
  funds:
    "Indian equity funds after costs, blended with the debt and hybrid funds many portfolios hold. The Nifty 50 with dividends has returned roughly 12–13% a year over the last 20 years; an average fund a little less.",
  stocks: "Indian shares, like the broad market over long periods. Single companies swing more than a fund, so the range is wider.",
  bonds:
    "The interest your bonds pay (roughly 9–10.5% on Wint and IndiaBonds), less some allowance for defaults and lower rates when they're reinvested.",
  abroad:
    "US and global shares, about 9–10% a year in dollars over long periods, plus the rupee's slow slide against the dollar (about 2–3% a year), less costs.",
};

export type Inputs = { monthly: number; years: number; step: number; k: 0 | 1 | 2; real: boolean };

/** the goal, checked with the same monthly amount, step-up and market case as the sliders above */
export function GoalCard({
  today,
  x,
  rates,
  m,
  s,
  onUse,
}: {
  today: number;
  x: Inputs;
  rates: [number, number, number];
  m: (v: number) => string;
  s: (v: number) => string;
  onUse: (monthly: number) => void;
}) {
  const { S, setGoal } = usePortfolio();
  const Y = new Date().getFullYear(),
    years = [5, 10, 15, 20, 25].map((k) => Y + k),
    goal = S?.settings.goal;
  const yrs = goal ? goalYears(goal) : 0,
    step = x.step / 100;
  const v = rates.map((r) => grow(today, x.monthly, yrs, r, step).value) as [number, number, number];
  const need = goal ? Math.ceil(monthlyFor(goal.amt, today, yrs, rates[1], step) / 500) * 500 : 0;
  const level = !goal ? -1 : v[0] >= goal.amt ? 3 : v[1] >= goal.amt ? 2 : v[2] >= goal.amt ? 1 : 0;
  const V = [
    { t: "Not on track yet", c: "var(--color-loss-ink)", w: "var(--color-loss-wash)" },
    { t: "Only in a strong market", c: "var(--color-warn-ink)", w: "var(--color-warn-wash)" },
    { t: "On track at the likely rate", c: "var(--color-gain-ink)", w: "var(--color-gain-wash)" },
    { t: "On track, even in a cautious market", c: "var(--color-lime)", w: "var(--color-gain-wash)" },
  ][Math.max(0, level)];
  return (
    <Card id="goal" className="scroll-mt-28">
      <CardHead
        title={
          <>
            <Icon name="flag" className="size-5 text-lime" />
            {goal ? `Your goal: ${s(goal.amt)} by ${goal.year}` : "Set a goal"}
          </>
        }
        note={`Checked with the inputs above: ${m(x.monthly)} a month${x.step ? `, raised ${x.step}% a year` : ""}, starting from your ${s(today)} today.`}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Chips label="Goal" items={GOAL_AMOUNTS} value={goal?.amt} onPick={(amt) => setGoal({ amt })} render={s} />
        <Chips label="By" items={years} value={goal?.year} onPick={(year) => setGoal({ year })} render={String} />
      </div>
      {goal && (
        <>
          <div className="grid gap-1 rounded-[16px] px-4 py-3.5" style={{ background: V.w, boxShadow: `inset 4px 0 0 ${V.c}` }}>
            <b className="font-display text-[19px] font-semibold" style={{ color: V.c }}>
              {V.t}
            </b>
            <span className="text-[14.5px] text-body">
              By {goal.year} ({yrs.toFixed(1)} years) you&apos;d likely have <b className="num text-ink">{s(v[1])}</b> against the goal of{" "}
              <b className="num text-ink">{s(goal.amt)}</b>.
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["Cautious", "Likely", "Strong"] as const).map((k, i) => (
              <div key={k} className={cn("grid gap-0.5 rounded-xl px-3 py-2.5", i === 1 ? "bg-gain-wash" : "bg-tint")}>
                <span className="text-[12px] text-muted">
                  {k} · {PCT(rates[i])} a year
                </span>
                <b className={cn("num font-display text-[17px] font-bold", v[i] >= goal.amt ? "text-gain-ink" : "text-ink")}>{s(v[i])}</b>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-tint p-3.5 text-[14.5px] text-body">
            <span>
              {need === 0 ? (
                <>You get there without adding anything more.</>
              ) : need <= x.monthly ? (
                <>
                  About <b className="num text-ink">{m(need)}</b> a month would be enough at the likely rate; you&apos;re putting in{" "}
                  {m(x.monthly)}, which leaves room for a weaker market.
                </>
              ) : (
                <>
                  To reach {s(goal.amt)} by {goal.year} at the likely rate, invest <b className="num text-ink">{m(need)}</b> a month
                  {x.step ? `, raised ${x.step}% a year` : ""}.
                </>
              )}
            </span>
            {need > x.monthly && (
              <button type="button" className="btn btn-primary" onClick={() => onUse(need)}>
                Try {m(need)} a month
              </button>
            )}
          </div>
        </>
      )}
    </Card>
  );
}

/** how the blended yearly rate is worked out from your mix */
export function RateCard({ model, k, s }: { model: Model; k: 0 | 1 | 2; s: (v: number) => string }) {
  const rows = CAT_ORDER.filter((id) => model.cats[id].value > 0).map((id) => {
    const share = model.cats[id].value / model.total,
      R = CATEGORIES[id].rates;
    return { id, name: id === "abroad" ? "US stocks" : CATEGORIES[id].name, value: model.cats[id].value, share, R, adds: share * R[k] };
  });
  const total = rows.reduce((a, r) => a + r.adds, 0);
  const label = ["cautious", "likely", "strong"][k];
  return (
    <Card>
      <CardHead
        title={`Where the ${PCT(total)} a year comes from`}
        note={`Each kind of investment gets a long-run ${label} rate; your blended rate weights them by how much money is in each.`}
      />
      <div className="overflow-x-auto">
        <table className="num w-full min-w-[520px] text-[14px]">
          <thead>
            <tr className="text-left text-[12.5px] text-muted">
              <th className="py-2 font-medium">Kind</th>
              <th className="py-2 text-right font-medium">Your money</th>
              <th className="py-2 text-right font-medium">Share</th>
              <th className="py-2 text-right font-medium">Rate (range)</th>
              <th className="py-2 text-right font-medium">Adds</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-rule">
                <td className="py-2.5">
                  <span className="inline-flex items-center gap-2 font-medium text-ink">
                    <i className="size-2.5 rounded-full" style={{ background: CATEGORIES[r.id].hex }} />
                    {r.name}
                  </span>
                </td>
                <td className="py-2.5 text-right">{s(r.value)}</td>
                <td className="py-2.5 text-right">{Math.round(r.share * 100)}%</td>
                <td className="py-2.5 text-right">
                  <b className="text-ink">{PCT(r.R[k])}</b>{" "}
                  <span className="text-[12px] text-muted">
                    ({PCT(r.R[0])}–{PCT(r.R[2])})
                  </span>
                </td>
                <td className="py-2.5 text-right">
                  {Math.round(r.share * 100)}% × {PCT(r.R[k])} = <b className="text-ink">{PCT(r.adds)}</b>
                </td>
              </tr>
            ))}
            <tr className="border-t border-line font-semibold">
              <td className="py-2.5">Blended</td>
              <td className="py-2.5 text-right">{s(model.total)}</td>
              <td className="py-2.5 text-right">100%</td>
              <td />
              <td className="py-2.5 text-right text-[16px] text-gain-ink">{PCT(total)} a year</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul className="grid gap-2 text-[13.5px] text-body">
        {rows.map((r) => (
          <li key={r.id}>
            <b className="text-ink">{r.name}:</b> {WHY[r.id]}
          </li>
        ))}
      </ul>
      <p className="note">
        These are planning assumptions, not forecasts: real returns come in uneven years, some negative. New money is assumed to grow at the
        same blended rate as today&apos;s mix.
      </p>
    </Card>
  );
}

/** bars by calendar year: today's money, what you've added, and growth; tap a bar for the sum behind it */
export function YearBars({
  g,
  x,
  today,
  s,
  m,
  adj,
}: {
  g: Growth;
  x: Inputs;
  today: number;
  s: (v: number) => string;
  m: (v: number) => string;
  adj: (v: number, y: number) => number;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const Y = new Date().getFullYear();
  const pts = g.years.slice(1);
  const max = Math.max(...pts.map((p) => adj(p.value, p.y)), 1);
  const i = sel ?? 0;
  const p = pts[i],
    prev = g.years[i];
  const every = pts.length > 20 ? 5 : pts.length > 10 ? 2 : 1;
  const added = p.put - today,
    growth = p.value - p.put;
  const addYear = p.put - prev.put,
    growYear = p.value - prev.value - addYear,
    perMonth = addYear / 12;
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 rounded-[16px] bg-tint p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-1.5">
          <span className="kicker">
            End of {Y + p.y} · year {p.y}
          </span>
          <b className="num font-display text-[26px] text-ink">{s(adj(p.value, p.y))}</b>
          <span className="text-[13px] text-muted">{x.real ? "in today's money" : "before tax"}</span>
        </div>
        <ul className="num grid gap-1.5 text-[14px]">
          <li className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <i className="size-2.5 rounded-sm" style={{ background: C_TODAY }} />
              What you have today
            </span>
            <b className="text-ink">{s(adj(today, p.y))}</b>
          </li>
          <li className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <i className="size-2.5 rounded-sm" style={{ background: C_ADD }} />+ what you add ({p.y * 12} months
              {x.step ? ", rising yearly" : ` × ${m(x.monthly)}`})
            </span>
            <b className="text-ink">{s(adj(added, p.y))}</b>
          </li>
          <li className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <i className="size-2.5 rounded-sm" style={{ background: C_GROW }} />+ growth on all of it
            </span>
            <b className="text-gain-ink">{s(adj(growth, p.y))}</b>
          </li>
          <li className="flex items-center justify-between gap-3 border-t border-line pt-1.5 font-semibold">
            <span>= worth</span>
            <b className="text-ink">{s(adj(p.value, p.y))}</b>
          </li>
        </ul>
        <p className="text-[13px] text-body md:col-span-2">
          In {Y + p.y} alone you add {s(adj(addYear, p.y))} ({m(perMonth)} a month) and growth adds {s(adj(growYear, p.y))}.
          {growYear > addYear ? " From here, growth adds more each year than you do." : ""}
        </p>
      </div>
      <div
        className="flex h-[220px] items-end gap-[3px]"
        onPointerLeave={() => setSel(null)}
        role="img"
        aria-label="Value at the end of each year"
      >
        {pts.map((q, n) => {
          const v = adj(q.value, q.y),
            t = adj(today, q.y),
            a = adj(q.put - today, q.y);
          return (
            <button
              key={q.y}
              type="button"
              onPointerEnter={() => setSel(n)}
              onFocus={() => setSel(n)}
              onClick={() => setSel(n)}
              aria-label={`${Y + q.y}: ${s(v)}`}
              className={cn(
                "flex h-full min-w-0 flex-1 cursor-pointer flex-col justify-end overflow-hidden rounded-t-md",
                n === i && "ring-2 ring-lime-2 ring-offset-2 ring-offset-card",
              )}
            >
              <i className="block w-full" style={{ height: `${(100 * Math.max(0, v - t - a)) / max}%`, background: C_GROW }} />
              <i className="block w-full" style={{ height: `${(100 * a) / max}%`, background: C_ADD, opacity: 0.75 }} />
              <i className="block w-full" style={{ height: `${(100 * t) / max}%`, background: C_TODAY, opacity: 0.8 }} />
            </button>
          );
        })}
      </div>
      <div className="flex gap-[3px] text-center text-[11px] text-muted">
        {pts.map((q) => (
          <span key={q.y} className="min-w-0 flex-1">
            {q.y % every === 0 || q.y === 1 ? `’${String(Y + q.y).slice(2)}` : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
