-- Auditoría de usuarios del personal y contraseñas más fuertes.
--
-- * Quién creó cada usuario, quién y cuándo le cambió el rol o el estado,
--   y cuándo se le cambió la contraseña. El último ingreso sale de auth.users.
-- * Las contraseñas siguen guardándose solo como hash bcrypt (nunca en texto),
--   pero ahora con costo 10 (igual que Supabase Auth) en vez del 6 por defecto.
--   Las contraseñas viejas pasan al costo nuevo cuando se cambian.

alter table public.profiles
  add column if not exists created_by uuid references public.profiles (id) on delete set null,
  add column if not exists updated_at timestamptz,
  add column if not exists updated_by uuid references public.profiles (id) on delete set null,
  add column if not exists password_changed_at timestamptz,
  add column if not exists password_changed_by uuid references public.profiles (id) on delete set null;

create or replace function public._create_staff(
  p_email text, p_password text, p_full_name text, p_role public.staff_role
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id    uuid := gen_random_uuid();
  v_email text := lower(trim(p_email));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Correo no válido'; end if;
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'La contraseña debe tener al menos 8 caracteres';
  end if;
  if length(trim(coalesce(p_full_name, ''))) = 0 then raise exception 'Falta el nombre'; end if;
  if exists (select 1 from auth.users where email = v_email) then
    raise exception 'Ya existe un usuario con ese correo';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', trim(p_full_name)), now(), now(), '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', now(), now(), now());

  insert into public.profiles (id, full_name, role) values (v_id, trim(p_full_name), p_role);
  return v_id;
end $$;

create or replace function public.admin_create_staff(
  p_email text, p_password text, p_full_name text, p_role public.staff_role
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  v_id := public._create_staff(p_email, p_password, p_full_name, p_role);
  update public.profiles set created_by = auth.uid() where id = v_id;
  return v_id;
end $$;

create or replace function public.admin_update_staff(
  p_id uuid, p_full_name text, p_role public.staff_role, p_active boolean
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_id = auth.uid() and (p_active = false or p_role <> 'admin') then
    raise exception 'No puedes quitarte el acceso de administrador a ti mismo';
  end if;
  update public.profiles
  set full_name = trim(p_full_name), role = p_role, active = p_active,
      updated_at = now(), updated_by = auth.uid()
  where id = p_id
    and (full_name, role, active) is distinct from (trim(p_full_name), p_role, p_active);
end $$;

create or replace function public.admin_set_staff_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'La contraseña debe tener al menos 8 caracteres';
  end if;
  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now()
  where id = p_id;
  update public.profiles set password_changed_at = now(), password_changed_by = auth.uid() where id = p_id;
end $$;

drop function if exists public.admin_list_staff();
create function public.admin_list_staff()
returns table (
  id uuid, email text, full_name text, role public.staff_role, active boolean,
  created_at timestamptz, created_by_name text,
  updated_at timestamptz, updated_by_name text,
  password_changed_at timestamptz, password_changed_by_name text,
  last_sign_in_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  return query
    select p.id, u.email::text, p.full_name, p.role, p.active,
           p.created_at, c.full_name,
           p.updated_at, m.full_name,
           p.password_changed_at, w.full_name,
           u.last_sign_in_at
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.profiles c on c.id = p.created_by
    left join public.profiles m on m.id = p.updated_by
    left join public.profiles w on w.id = p.password_changed_by
    order by p.created_at;
end $$;
revoke execute on function public.admin_list_staff() from public, anon;
grant execute on function public.admin_list_staff() to authenticated;
