alter table public.orders add column if not exists payment_method text not null default 'manual'
  check (payment_method in ('manual','ecocash_direct'));

create table if not exists public.ecocash_direct_attempts (
  correlator text primary key check (correlator ~ '^[0-9]{13}$'),
  order_id uuid not null references public.orders(id),
  subscriber text not null check (subscriber ~ '^7[0-9]{8}$'),
  merchant_number text not null check (merchant_number ~ '^7[0-9]{8}$'),
  merchant_code text not null,
  amount int not null check (amount > 0),
  state text not null default 'pending' check (state in ('pending','paid','failed')),
  ecocash_reference text unique,
  created_at timestamptz not null default now(),
  check ((state='paid') = (ecocash_reference is not null)),
  next_lookup_at timestamptz not null default (now()+interval '15 seconds')
);

create unique index if not exists ecocash_direct_one_active_per_order
  on public.ecocash_direct_attempts(order_id) where state in ('pending','paid');
create index if not exists ecocash_direct_attempt_order
  on public.ecocash_direct_attempts(order_id, created_at desc);
create index if not exists ecocash_direct_due
  on public.ecocash_direct_attempts(merchant_code, merchant_number, next_lookup_at) where state='pending';

alter table public.ecocash_direct_attempts enable row level security;
revoke all on public.ecocash_direct_attempts from public;
