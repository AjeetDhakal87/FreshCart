-- Store the customer's email on each order so order status emails can be sent.
-- profiles is publicly readable, so the email is NOT stored there; orders are
-- readable only by the owner and admins.
alter table public.orders add column if not exists email text;

-- Fill email from the logged-in account on every new order (cannot be spoofed by the browser).
create or replace function public.set_order_customer_email()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.user_id is not null then
    select u.email into new.email from auth.users u where u.id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_orders_set_email on public.orders;
create trigger trg_orders_set_email
before insert on public.orders
for each row execute function public.set_order_customer_email();

revoke all on function public.set_order_customer_email() from public, anon, authenticated;

-- Backfill existing orders
update public.orders o set email = u.email
from auth.users u
where o.user_id = u.id and o.email is null;
