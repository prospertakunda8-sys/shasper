alter table public.orders add column if not exists sms_opt_out_at timestamptz;
create table if not exists public.order_sms (
 id uuid primary key,
 order_id uuid not null references public.orders(id),
 event text not null,
 destination text not null check(destination ~ '^2637[0-9]{8}$'),
 message text not null check(char_length(message) between 1 and 160),
 status text not null check(status in ('preview','queued','sending','accepted','failed','review','stopped')),
 provider_reference text,
 error text,
 created_at timestamptz not null default now(),
 next_at timestamptz not null default now()
);
create index if not exists shasper_order_sms_due on public.order_sms(next_at) where status in ('queued','sending');
create index if not exists shasper_order_sms_recipient on public.order_sms(destination,created_at desc) where event='New reservation';
create index if not exists shasper_order_sms_order on public.order_sms(order_id);
alter table public.order_sms enable row level security;
revoke all on public.order_sms from public;
do $$ begin
 if exists(select from pg_roles where rolname='anon') then revoke all on public.order_sms from anon; end if;
 if exists(select from pg_roles where rolname='authenticated') then revoke all on public.order_sms from authenticated; end if;
end $$;
