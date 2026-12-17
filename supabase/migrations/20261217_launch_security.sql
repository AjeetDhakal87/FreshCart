-- Launch security fixes (applied live 2026-12-17)
-- 1) Customer profiles (name, phone, address) were readable by anyone -> own row + admins only.
-- 2) Customers can cancel their own Pending orders through a safe function (they cannot UPDATE orders).
-- 3) New orders: reject out-of-stock / expired products, max 10 orders per hour per customer,
--    sane length limits on name / phone / address.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'); $$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated, service_role;

drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
drop policy if exists "Users can view own profile, admins all" on public.profiles;
create policy "Users can view own profile, admins all" on public.profiles
  for select using ((select auth.uid()) = id or private.is_admin());

create or replace function public.cancel_my_order(p_order_id bigint)
returns boolean language plpgsql security definer set search_path = public
as $$
declare n int;
begin
  update public.orders
     set status = 'Cancelled', cancelled_at = now()
   where id = p_order_id and user_id = auth.uid() and status = 'Pending';
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.cancel_my_order(bigint) from public, anon;
grant execute on function public.cancel_my_order(bigint) to authenticated;

create or replace function public.check_new_order_limits()
returns trigger language plpgsql security definer set search_path = public
as $$
declare recent int; elem jsonb; p record;
begin
  if private.is_admin() then return new; end if;
  if length(coalesce(new.full_name, '')) > 100 or length(coalesce(new.phone, '')) > 30
     or length(coalesce(new.shipping_address, '')) > 1000 then
    raise exception 'Order details are too long';
  end if;
  if new.user_id is not null then
    select count(*) into recent from public.orders
     where user_id = new.user_id and created_at > now() - interval '1 hour';
    if recent >= 10 then raise exception 'Too many orders in a short time. Please try again later.'; end if;
  end if;
  for elem in select * from jsonb_array_elements(coalesce(new.items, '[]'::jsonb)) loop
    select name, stock, expiry_date into p from public.products where id = (elem->>'id')::bigint;
    if found and (p.stock = 0 or (p.expiry_date is not null and p.expiry_date < (now() at time zone 'Asia/Kathmandu')::date)) then
      raise exception '% is out of stock', p.name;
    end if;
  end loop;
  return new;
end $$;
revoke all on function public.check_new_order_limits() from public, anon, authenticated;

drop trigger if exists trg_orders_check_limits on public.orders;
create trigger trg_orders_check_limits before insert on public.orders
for each row execute function public.check_new_order_limits();
