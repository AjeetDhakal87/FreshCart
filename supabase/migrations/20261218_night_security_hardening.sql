-- NOT APPLIED YET (written 2026-12-17 night; live DB change needs the owner's OK).
-- Run in Supabase > SQL Editor, or ask Claude to apply it.
--
-- Why:
--  * get_today_metrics / get_historical_metrics checked user_metadata.role, which any user can
--    edit on their own account, and a logged-out visitor passed the check (NULL <> 'admin').
--    They also crashed (bigint vs integer), so the admin dashboard always used its local fallback.
--  * Trigger functions were callable through the public API and had no fixed search_path.
--  * orders.user_id and admin_notifications.order_id had no index.

-- 1) Metrics: real admin check (profiles.role via private.is_admin), fixed integer types,
--    numbers match the admin dashboard's own calculation (orders placed today; revenue = paid or delivered).
create or replace function public.get_today_metrics()
returns table(today_revenue numeric, today_orders_count integer)
language plpgsql security definer set search_path = public
as $$
begin
  if not coalesce(private.is_admin(), false) then
    raise exception 'Access denied';
  end if;
  return query
  select coalesce(sum(o.total) filter (where o.payment_status = 'Paid' or o.status = 'Delivered'), 0)::numeric,
         count(*)::integer
  from public.orders o
  where (o.created_at at time zone 'Asia/Kathmandu')::date = (now() at time zone 'Asia/Kathmandu')::date;
end;
$$;

create or replace function public.get_historical_metrics(p_start date, p_end date)
returns table(total_revenue numeric, delivered_orders integer)
language plpgsql security definer set search_path = public
as $$
begin
  if not coalesce(private.is_admin(), false) then
    raise exception 'Access denied';
  end if;
  return query
  select coalesce(sum(o.total), 0)::numeric, count(*)::integer
  from public.orders o
  where o.status = 'Delivered'
    and (o.created_at at time zone 'Asia/Kathmandu')::date between p_start and p_end;
end;
$$;

revoke execute on function public.get_today_metrics() from public, anon;
revoke execute on function public.get_historical_metrics(date, date) from public, anon;
grant execute on function public.get_today_metrics() to authenticated;
grant execute on function public.get_historical_metrics(date, date) to authenticated;

-- 2) Trigger functions: fixed search_path, and not callable through the API
--    (triggers still fire; Postgres does not check EXECUTE when a trigger runs).
alter function public.handle_new_user() set search_path = public;
alter function public.trg_fn_orders_before_changes() set search_path = public;
alter function public.trg_fn_orders_after_changes() set search_path = public;
alter function public.check_role_escalation() set search_path = public;
alter function public.sanitize_new_order() set search_path = public;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.trg_fn_orders_before_changes() from public, anon, authenticated;
revoke execute on function public.trg_fn_orders_after_changes() from public, anon, authenticated;
revoke execute on function public.check_role_escalation() from public, anon, authenticated;
revoke execute on function public.sanitize_new_order() from public, anon, authenticated;
revoke execute on function public.prevent_role_self_escalation() from public, anon, authenticated;

-- 3) Speed: index the foreign keys used by "My Orders" and admin notifications.
create index if not exists orders_user_id_idx on public.orders(user_id);
create index if not exists admin_notifications_order_id_idx on public.admin_notifications(order_id);
