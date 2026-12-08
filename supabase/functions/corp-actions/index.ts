// One Portfolio — corporate actions for Indian shares (Supabase Edge Function, free tier).
// A signed-in person sends the shares they hold or traded ({key, isin, name, nse?}); the function finds each one's NSE
// symbol and returns its bonus issues, stock splits, consolidations and demergers from NSE's corporate-actions feed (the
// exchange's own record of ex-dates and record dates). Results are cached for 3 days in public.market_action.
import { createClient } from "jsr:@supabase/supabase-js@2";

const UA = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  Accept: "application/json,text/html;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...cors } });
const KEEP_MS = 3 * 86400000;
const ISIN = /^IN[EF][A-Z0-9]{9}$/;
const SYM = /^[A-Z0-9&\-]{1,20}$/;
const WANT = /bonus|split|sub-?division|consolidat|demerger|scheme of arrangement/i;

async function get(url: string, headers: Record<string, string> = {}) {
  try {
    const r = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(10000) });
    return r.ok ? r : null;
  } catch {
    return null;
  }
}
async function nseActions(sym: string) {
  const r = await get(`https://www.nseindia.com/api/corporates-corporateActions?index=equities&symbol=${encodeURIComponent(sym)}`, {
    Referer: "https://www.nseindia.com/companies-listing/corporate-filings-actions",
  });
  if (!r) return null;
  try {
    const a = await r.json();
    if (!Array.isArray(a)) return null;
    return a
      .filter((x) => WANT.test(String(x.subject || "")))
      .map((x) => ({ s: String(x.subject).trim(), ex: String(x.exDate || "-"), rec: String(x.recDate || "-"), isin: String(x.isin || "") }));
  } catch {
    return null;
  }
}
// an ISIN's NSE symbol: Yahoo's search by ISIN, then screener.in by name
async function findSym(isin: string, name: string) {
  const r = await get(`https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(isin)}&quotesCount=5&newsCount=0`);
  if (r) {
    try {
      const qs: { symbol?: string }[] = (await r.json())?.quotes || [];
      const q = qs.find((x) => /\.NS$/.test(x.symbol || "")) || qs.find((x) => /^[A-Z][A-Z0-9&\-]*\.BO$/.test(x.symbol || ""));
      if (q) return String(q.symbol).replace(/\.(NS|BO)$/, "");
    } catch { /* fall through */ }
  }
  const q = name.replace(/\b(LTD|LIMITED)\b\.?/gi, " ").replace(/[^A-Za-z0-9& ]/g, " ").replace(/\s+/g, " ").trim();
  if (!q) return null;
  const s = await get(`https://www.screener.in/api/company/search/?q=${encodeURIComponent(q)}`);
  if (!s) return null;
  try {
    const u = (await s.json())?.[0]?.url as string | undefined;
    const m = u && u.match(/\/company\/([A-Z0-9&\-]+)\//);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}
async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({ ok: true });
  const anon = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = jwt ? await anon.auth.getUser(jwt) : { data: null };
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  if (!u?.user) {
    // scheduled jobs and checks send the job key instead of a sign-in
    const { data: k } = await sb.from("job_keys").select("secret").eq("name", "refresh-prices").maybeSingle();
    if (!k || req.headers.get("x-job-key") !== k.secret) return json({ ok: false, error: "Sign in to look up corporate actions." }, 401);
  }
  let items: { key: string; isin: string; name: string; nse?: string }[] = [];
  try {
    items = ((await req.json())?.items || [])
      .map((x: Record<string, unknown>) => ({
        key: String(x.key || ""),
        isin: String(x.isin || "").toUpperCase(),
        name: String(x.name || "").slice(0, 80),
        nse: x.nse ? String(x.nse).toUpperCase() : undefined,
      }))
      .filter((x: { key: string; isin: string }) => x.key && ISIN.test(x.isin))
      .slice(0, 120);
  } catch { /* empty body */ }
  const keys = [...new Set(items.flatMap((x) => ["isin:" + x.isin, ...(x.nse ? [x.nse] : [])]))];
  const { data: rows } = keys.length ? await sb.from("market_action").select("key,sym,actions,fetched_at").in("key", keys) : { data: [] };
  const cache = new Map((rows || []).map((r) => [r.key as string, r]));
  const fresh = (k: string) => { const r = cache.get(k); return r && Date.now() - Date.parse(r.fetched_at) < KEEP_MS ? r : null; };
  const save: { key: string; sym: string | null; actions: unknown; fetched_at: string }[] = [];
  const now = new Date().toISOString();
  // 1. symbols
  const symOf = new Map<string, string | null>();
  let lookups = 0;
  await pool(items, 4, async (x) => {
    if (x.nse && SYM.test(x.nse)) return void symOf.set(x.isin, x.nse);
    const c = cache.get("isin:" + x.isin);
    if (c && (c.sym || Date.now() - Date.parse(c.fetched_at) < 7 * 86400000)) return void symOf.set(x.isin, c.sym);
    if (lookups++ >= 40) return;
    const s = await findSym(x.isin, x.name);
    symOf.set(x.isin, s);
    save.push({ key: "isin:" + x.isin, sym: s, actions: [], fetched_at: now });
  });
  // 2. actions, once per symbol
  const syms = [...new Set([...symOf.values()].filter((s): s is string => !!s && SYM.test(s)))];
  const acts = new Map<string, unknown[]>();
  await pool(syms, 4, async (s) => {
    const c = fresh(s);
    if (c) return void acts.set(s, c.actions as unknown[]);
    const a = await nseActions(s);
    if (a) {
      acts.set(s, a);
      save.push({ key: s, sym: s, actions: a, fetched_at: now });
    } else if (cache.get(s)) acts.set(s, cache.get(s)!.actions as unknown[]); // NSE busy: last known list
  });
  if (save.length) await sb.from("market_action").upsert(save);
  const out: Record<string, { sym: string | null; acts: unknown[] | null }> = {};
  for (const x of items) {
    const s = symOf.get(x.isin) ?? null;
    out[x.key] = { sym: s, acts: s ? acts.get(s) ?? null : null };
  }
  return json({ ok: true, res: out, at: now });
});
