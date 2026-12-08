-- Corporate actions (bonus, split, demerger) from NSE, cached by the corp-actions function.
-- key is an NSE symbol ("WIPRO") or "isin:<ISIN>" for an ISIN's NSE symbol. Only the service role reads and writes it.
create table if not exists public.market_action (
  key text primary key,
  sym text,
  actions jsonb not null default '[]'::jsonb,
  fetched_at timestamptz not null default now()
);
alter table public.market_action enable row level security;
