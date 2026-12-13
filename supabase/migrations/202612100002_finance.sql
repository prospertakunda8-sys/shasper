alter table public.expenses add column if not exists kind text not null default 'operations' check(kind in ('operations','delivery'));

create or replace function public.record_verified_deposit(
  target uuid, payment_id uuid, ledger_id uuid, tx text, verified_amount int, verified_currency text
) returns void
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare current_order public.orders%rowtype;
begin
  select * into current_order from public.orders where id=target for update;
  if not found or current_order.status <> 'payment_review' or current_order.received <> 0
     or current_order.deposit <> verified_amount or verified_amount <= 0 or verified_currency <> 'USD'
     or not exists(select 1 from public.payment_claims where order_id=target and reference=tx and status='pending')
  then
    raise exception 'Payment verification does not match the pending claim';
  end if;
  insert into public.payments(id,order_id,kind,tx_reference,amount,currency)
    values(payment_id,target,'deposit',tx,verified_amount,verified_currency);
  update public.orders set received=verified_amount where id=target;
  insert into public.financial_ledger(id,order_id,kind,amount)
    values(ledger_id,target,'deposit_liability',verified_amount);
end;
$$;

revoke execute on function public.record_verified_deposit(uuid,uuid,uuid,text,int,text) from public;
