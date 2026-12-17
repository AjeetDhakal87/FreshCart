-- FreshCart 2026-12-17: a signed-in customer could set their own profiles.role = 'admin'
-- through the "Users can update their own profile" policy. Only admins may change roles now.
create or replace function public.prevent_role_self_escalation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role then
    if auth.uid() is not null and not exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
    ) then
      raise exception 'Only an admin can change a user role';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists profiles_prevent_role_escalation on public.profiles;
create trigger profiles_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_self_escalation();
