alter table public.orders add column if not exists request_fingerprint text;
alter table public.orders add column if not exists receiving_account jsonb;

-- Existing orders retain their saved amounts, statuses and private links.
-- Only new hosted reservations snapshot the authorized recipient.
