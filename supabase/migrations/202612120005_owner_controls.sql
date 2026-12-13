create table if not exists public.used_owner_launches (
 nonce text primary key,
 expires_at timestamptz not null
);
create table if not exists public.storefront_comments (
 id uuid primary key,
 product_id uuid references public.products(id) on delete cascade,
 author text not null check(char_length(author) between 2 and 50),
 body text not null check(char_length(body) between 4 and 800),
 status text not null default 'pending' check(status in ('pending','published','hidden')),
 owner_reply text not null default '' check(char_length(owner_reply)<=800),
 created_at timestamptz not null default now()
);
create index if not exists shasper_comments_scope on public.storefront_comments(status,product_id,created_at desc);
alter table public.used_owner_launches enable row level security;
alter table public.storefront_comments enable row level security;
revoke all on public.used_owner_launches, public.storefront_comments from public;
do $$ begin
 if exists(select from pg_roles where rolname='anon') then
   revoke all on public.used_owner_launches, public.storefront_comments from anon;
 end if;
 if exists(select from pg_roles where rolname='authenticated') then
   revoke all on public.used_owner_launches, public.storefront_comments from authenticated;
 end if;
end $$;
