-- FreshCart 2026-12-17: Today's Picks shelf + freshness tracking.
-- Safe to run more than once. Adds optional columns only; existing data is untouched.
alter table public.products add column if not exists is_featured boolean not null default false;
alter table public.products add column if not exists mfg_date date;
alter table public.products add column if not exists expiry_date date;
alter table public.products add column if not exists stock integer check (stock is null or stock >= 0);

create index if not exists products_is_featured_idx on public.products (is_featured) where is_featured;

-- Start the shelf with a few packaged products (admin can change this in Admin > Inventory & Picks).
update public.products set is_featured = true
where id in (
  select id from public.products
  where unit in ('pack', 'litre') or category in ('snacks', 'beverages', 'grains', 'household')
  order by id limit 10
) and not exists (select 1 from public.products where is_featured);
