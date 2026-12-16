create table if not exists public.ecocash_sandbox_attempts (
  order_id uuid primary key references public.orders(id) on delete cascade,
  correlator text not null unique,
  subscriber text not null check (subscriber ~ '^7[0-9]{8}$'),
  amount int not null check (amount > 0),
  status text,
  response_code text,
  ecocash_reference text
);

alter table public.ecocash_sandbox_attempts enable row level security;
revoke all on public.ecocash_sandbox_attempts from public;
