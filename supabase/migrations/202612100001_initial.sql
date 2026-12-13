create sequence if not exists public.order_numbers;
create table if not exists public.store_settings (id boolean primary key default true check (id), data jsonb not null default '{}');
insert into public.store_settings(id) values(true) on conflict do nothing;
create table if not exists public.user_roles (user_id uuid primary key, role text not null check(role in ('owner','manager')));
create table if not exists public.profiles (user_id uuid primary key, name text not null default '', data jsonb not null default '{}');
create table if not exists public.customer_addresses (id uuid primary key, user_id uuid not null, data jsonb not null);
create table if not exists public.categories (slug text primary key, name text not null, position int not null, hidden boolean not null default false, deposit jsonb, image text not null);
create table if not exists public.products (id uuid primary key, slug text unique not null, name text not null, category text not null references public.categories(slug), price int not null check(price between 0 and 100000000), promo int check(promo between 0 and price), demo boolean not null default false, archived boolean not null default false, data jsonb not null, created_at timestamptz not null default now());
create table if not exists public.product_images (id uuid primary key, product_id uuid not null references public.products(id) on delete cascade, path text not null, alt text not null, position int not null);
create table if not exists public.product_variants (id uuid primary key, product_id uuid not null references public.products(id) on delete cascade, name text not null, unique(product_id,name));
create table if not exists public.suppliers (id uuid primary key, name text not null, data jsonb not null);
create table if not exists public.product_suppliers (product_id uuid not null references public.products(id) on delete cascade, supplier_id uuid not null references public.suppliers(id) on delete cascade, cost int not null check(cost >= 0), primary key(product_id,supplier_id));
create table if not exists public.carts (id uuid primary key, user_id uuid, updated_at timestamptz not null default now());
create table if not exists public.cart_items (cart_id uuid not null references public.carts(id) on delete cascade, product_id uuid not null references public.products(id) on delete cascade, variant text not null default '', quantity int not null check(quantity between 1 and 20), primary key(cart_id,product_id,variant));
create table if not exists public.wishlists (user_id uuid not null, product_id uuid not null references public.products(id) on delete cascade, primary key(user_id,product_id));
create table if not exists public.deposit_configurations (id uuid primary key, data jsonb not null);
create table if not exists public.coupons (code text primary key, percent int not null check(percent between 1 and 90), active boolean not null default true);
create table if not exists public.orders (
 id uuid primary key, reference text unique not null, token_hash text unique not null, submission_key uuid unique not null, customer_id uuid, customer jsonb not null,
 status text not null default 'awaiting_deposit' check(status in ('awaiting_deposit','payment_review','payment_rejected','deposit_confirmed','sourcing','sourced','scheduled','out_for_delivery','delivered','completed','supplier_unavailable','cancelled','refund_requested','refund_processing','refunded')),
 payment_status text not null default 'awaiting', sourcing_status text not null default 'pending', delivery_status text not null default 'pending', refund_status text not null default 'none',
 subtotal int not null check(subtotal>=0), delivery_fee int not null check(delivery_fee>=0), deposit int not null check(deposit between 0 and subtotal), received int not null default 0 check(received between 0 and deposit), balance_received int not null default 0 check(balance_received between 0 and subtotal+delivery_fee-deposit), refunded int not null default 0 check(refunded between 0 and received),
 supplier_cost int not null default 0 check(supplier_cost>=0), processing_fee int not null default 0 check(processing_fee>=0), note text not null default '', delivery jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), completed_at timestamptz, demo boolean not null default true
);
create table if not exists public.order_items (id uuid primary key, order_id uuid not null references public.orders(id), product_id uuid references public.products(id) on delete set null, name text not null, variant text not null, quantity int not null check(quantity between 1 and 20), price int not null check(price>=0), deposit int not null check(deposit between 0 and price), delivery_days text not null);
create table if not exists public.payment_claims (id uuid primary key, order_id uuid not null references public.orders(id), reference text unique not null, phone text, receipt text, status text not null default 'pending' check(status in ('pending','confirmed','rejected','clarification')), created_at timestamptz not null default now());
create unique index if not exists payment_one_pending on public.payment_claims(order_id) where status='pending';
create table if not exists public.payments (id uuid primary key, order_id uuid not null references public.orders(id), kind text not null check(kind in ('deposit','balance')), tx_reference text unique, amount int not null check(amount>0), currency text not null check(currency='USD'), created_at timestamptz not null default now(), unique(order_id,kind));
create table if not exists public.payment_verification_records (id uuid primary key, claim_id uuid not null references public.payment_claims(id), actor text not null, decision text not null, created_at timestamptz not null default now());
create table if not exists public.refunds (id uuid primary key, order_id uuid unique not null references public.orders(id), reference text unique, amount int not null check(amount>0), status text not null check(status in ('processing','refunded')), created_at timestamptz not null default now());
create table if not exists public.delivery_schedules (id uuid primary key, order_id uuid not null references public.orders(id), data jsonb not null, created_at timestamptz not null default now());
create table if not exists public.order_status_history (id uuid primary key, order_id uuid not null references public.orders(id), status text not null, actor text not null, created_at timestamptz not null default now());
create table if not exists public.notification_logs (id uuid primary key, order_id uuid not null references public.orders(id), event text not null, payload text not null, status text not null default 'pending', attempts int not null default 0, due_at timestamptz not null default now(), error text, created_at timestamptz not null default now());
create table if not exists public.expenses (id uuid primary key, description text not null, amount int not null check(amount>0), created_at timestamptz not null default now());
create table if not exists public.financial_ledger (id uuid primary key, order_id uuid references public.orders(id), kind text not null, amount int not null check(amount>=0), created_at timestamptz not null default now());
create table if not exists public.audit_logs (id uuid primary key, actor text not null, action text not null, target text, created_at timestamptz not null default now());
create table if not exists public.newsletter_subscriptions (email text primary key, created_at timestamptz not null default now());
create table if not exists public.rate_limits (key text primary key, hits int not null, expires timestamptz not null);
create table if not exists public.uploads (id uuid primary key, mime text not null, data bytea, filename text, private boolean not null default true);
create index if not exists orders_recent on public.orders(created_at desc);
create index if not exists orders_customer on public.orders(customer_id);
create index if not exists orders_status on public.orders(status, created_at);
create index if not exists order_items_by_order on public.order_items(order_id);
create index if not exists history_by_order on public.order_status_history(order_id,created_at);
create index if not exists due_notifications on public.notification_logs(due_at) where status in ('pending','failed','sending');
do $$
declare t text;
begin
for t in select tablename from pg_tables where schemaname='public' and tablename in (
'user_roles','profiles','customer_addresses','categories','products','product_images','product_variants','suppliers','product_suppliers','carts','cart_items','wishlists','deposit_configurations','coupons','orders','order_items','payments','payment_claims','payment_verification_records','refunds','delivery_schedules','order_status_history','notification_logs','expenses','financial_ledger','store_settings','audit_logs','newsletter_subscriptions','rate_limits','uploads')
loop
 execute format('alter table public.%I enable row level security',t);
 if exists(select from pg_roles where rolname='anon') then
   execute format('revoke all on table public.%I from anon, authenticated',t);
 end if;
end loop;
end $$;
