alter table public.newsletter_subscriptions add column if not exists subscriber_id uuid;
alter table public.newsletter_subscriptions add column if not exists status text not null default 'unverified' check(status in ('unverified','pending','confirmed','unsubscribed','suppressed'));
alter table public.newsletter_subscriptions add column if not exists consent_at timestamptz;
alter table public.newsletter_subscriptions add column if not exists consent_version text;
alter table public.newsletter_subscriptions add column if not exists source text;
alter table public.newsletter_subscriptions add column if not exists confirmed_at timestamptz;
alter table public.newsletter_subscriptions add column if not exists unsubscribed_at timestamptz;
alter table public.newsletter_subscriptions add column if not exists confirmation_hash text;
alter table public.newsletter_subscriptions add column if not exists confirmation_expires timestamptz;
create unique index if not exists newsletter_subscriber_id on public.newsletter_subscriptions(subscriber_id) where subscriber_id is not null;
create unique index if not exists newsletter_confirmation_hash on public.newsletter_subscriptions(confirmation_hash) where confirmation_hash is not null;
create table if not exists public.newsletter_campaigns (
 id uuid primary key, subject text not null, body text not null, status text not null default 'draft' check(status in ('draft','queued')),
 send_at timestamptz, approved_by text, created_at timestamptz not null default now()
);
create table if not exists public.email_outbox (
 id uuid primary key, event_key text unique, kind text not null, recipient text not null, subject text not null,
 content jsonb not null, status text not null check(status in ('queued','sending','retry','accepted','delivered','bounced','failed','suppressed','preview')),
 attempts integer not null default 0, provider_id text unique, campaign_id uuid references public.newsletter_campaigns(id),
 next_at timestamptz not null default now(), created_at timestamptz not null default now(), event_at timestamptz,
 first_attempt_at timestamptz, error text
);
create index if not exists shasper_email_due on public.email_outbox(next_at) where status in ('queued','sending','retry');
create table if not exists public.email_provider_events (
 id text primary key, provider_id text not null, state text not null check(state in ('delivered','bounced','failed')),
 event_at timestamptz not null
);
create index if not exists shasper_provider_events on public.email_provider_events(provider_id,event_at);
create table if not exists public.delivery_fee_proposals (
 id uuid primary key, order_id uuid not null references public.orders(id), proposed_fee integer not null check(proposed_fee>=0),
 delivery jsonb not null, status text not null default 'pending' check(status in ('pending','accepted','declined','replaced')),
 proposed_by text not null, created_at timestamptz not null default now(), answered_at timestamptz
);
create unique index if not exists shasper_one_delivery_proposal on public.delivery_fee_proposals(order_id) where status='pending';
alter table public.newsletter_campaigns enable row level security;
alter table public.email_outbox enable row level security;
alter table public.email_provider_events enable row level security;
alter table public.delivery_fee_proposals enable row level security;
do $$ begin
 if exists(select from pg_roles where rolname='anon') then
   revoke all on public.newsletter_campaigns, public.email_outbox, public.email_provider_events, public.delivery_fee_proposals from anon;
 end if;
 if exists(select from pg_roles where rolname='authenticated') then
   revoke all on public.newsletter_campaigns, public.email_outbox, public.email_provider_events, public.delivery_fee_proposals from authenticated;
 end if;
end $$;
