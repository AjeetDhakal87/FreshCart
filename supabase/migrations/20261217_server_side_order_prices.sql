-- Security: never trust prices/totals/status sent by the browser.
-- On every new order the database looks up the real product prices,
-- recomputes subtotal, delivery fee (free from Rs. 500, else Rs. 50) and total,
-- and forces status/payment_status to Pending for non-admins.
create or replace function public.recalc_order_from_products()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  elem jsonb;
  new_items jsonb := '[]'::jsonb;
  p record;
  pid bigint;
  qty numeric;
  sub numeric := 0;
  is_admin boolean;
begin
  if new.items is null or jsonb_typeof(new.items) <> 'array' or jsonb_array_length(new.items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;
  if jsonb_array_length(new.items) > 100 then
    raise exception 'Too many items in one order';
  end if;

  for elem in select * from jsonb_array_elements(new.items) loop
    begin
      pid := (elem->>'id')::bigint;
      qty := (elem->>'quantity')::numeric;
    exception when others then
      raise exception 'Invalid item in order';
    end;
    if qty is null or qty <= 0 or qty > 100 then
      raise exception 'Invalid quantity for item %', pid;
    end if;
    select id, name, price, unit into p from public.products where id = pid;
    if not found then
      raise exception 'Product % does not exist', pid;
    end if;
    sub := sub + p.price * qty;
    new_items := new_items || jsonb_build_array(
      elem || jsonb_build_object('id', p.id, 'name', p.name, 'price', p.price, 'quantity', qty, 'unit', coalesce(p.unit, elem->>'unit', 'kg'))
    );
  end loop;

  new.items := new_items;
  new.subtotal := round(sub, 2);
  new.delivery_fee := case when sub >= 500 then 0 else 50 end;
  new.total := round(sub, 2) + new.delivery_fee;

  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') into is_admin;
  if not coalesce(is_admin, false) then
    new.status := 'Pending';
    new.payment_status := 'Pending';
  end if;
  return new;
end;
$$;

revoke all on function public.recalc_order_from_products() from public, anon, authenticated;

drop trigger if exists trg_orders_recalc_prices on public.orders;
create trigger trg_orders_recalc_prices
before insert on public.orders
for each row execute function public.recalc_order_from_products();
