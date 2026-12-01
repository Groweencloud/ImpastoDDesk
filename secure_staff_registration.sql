create or replace function public.create_my_profile(
  p_display_name text,
  p_requested_role text default 'waiter'
)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_profile public.profiles;
begin
  if v_user_id is null then
    raise exception 'Devi effettuare l’accesso per completare la registrazione.';
  end if;

  perform pg_advisory_xact_lock(hashtext('impastodesk-first-admin'));

  if exists (select 1 from public.profiles where id = v_user_id) then
    select * into v_profile from public.profiles where id = v_user_id;
    return v_profile;
  end if;

  if not exists (select 1 from public.profiles where restaurant_id = 'b97fd325-ac91-4226-ba30-217b89073855'::uuid) then
    v_role := 'admin';
  else
    if p_requested_role is null or p_requested_role not in ('waiter', 'kitchen', 'cashier') then
      raise exception 'Ruolo non valido. Scegli cameriere, cucina o cassa.';
    end if;
    v_role := p_requested_role;
  end if;

  insert into public.profiles (id, restaurant_id, display_name, role)
  values (
    v_user_id,
    'b97fd325-ac91-4226-ba30-217b89073855'::uuid,
    coalesce(nullif(trim(p_display_name), ''), 'Utente'),
    v_role
  )
  returning * into v_profile;

  return v_profile;
end;
$$;

revoke all on function public.create_my_profile(text, text) from public;
revoke all on function public.create_my_profile(text, text) from anon;
grant execute on function public.create_my_profile(text, text) to authenticated;
