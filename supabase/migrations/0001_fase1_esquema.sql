-- =========================================================
-- DKatty Restaurant · Fase 1 · Esquema base
-- PostgreSQL estándar + Auth/Realtime de Supabase
-- =========================================================

-- ---------- Tipos ----------
create type public.staff_role   as enum ('admin', 'mesero', 'cocina');
create type public.order_status as enum ('nuevo', 'preparando', 'listo', 'entregado', 'cancelado');
create type public.call_type    as enum ('atencion', 'cuenta');

-- ---------- Tablas ----------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null,
  role        public.staff_role not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.dining_tables (
  id          uuid primary key default gen_random_uuid(),
  number      int  not null unique check (number > 0),
  name        text,
  qr_token    text not null unique default replace(gen_random_uuid()::text, '-', ''),
  seats       int  not null default 4 check (seats > 0),
  -- Para la fase 3 (mapa del salón)
  shape       text not null default 'cuadrada' check (shape in ('cuadrada', 'redonda', 'rectangular')),
  pos_x       numeric not null default 0,
  pos_y       numeric not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  sort_order  int  not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.products (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  name        text not null,
  description text,
  price       numeric(10, 2) not null check (price >= 0),
  image_url   text,
  available   boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table public.orders (
  id              bigint generated always as identity primary key,
  table_id        uuid not null references public.dining_tables (id) on delete restrict,
  source          text not null check (source in ('cliente', 'mesero')),
  waiter_id       uuid references public.profiles (id) on delete set null,
  status          public.order_status not null default 'nuevo',
  notes           text,
  total           numeric(10, 2) not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  ready_at        timestamptz,
  delivered_at    timestamptz,
  paid_at         timestamptz,
  payment_method  text check (payment_method in ('efectivo', 'tarjeta', 'transferencia')),
  closed_by       uuid references public.profiles (id) on delete set null
);

create table public.order_items (
  id            bigint generated always as identity primary key,
  order_id      bigint not null references public.orders (id) on delete cascade,
  product_id    uuid references public.products (id) on delete set null,
  product_name  text not null,             -- copia del nombre al momento de la venta
  unit_price    numeric(10, 2) not null,   -- copia del precio al momento de la venta
  quantity      int not null check (quantity between 1 and 50),
  notes         text,
  subtotal      numeric(10, 2) generated always as (unit_price * quantity) stored
);

create table public.waiter_calls (
  id           bigint generated always as identity primary key,
  table_id     uuid not null references public.dining_tables (id) on delete cascade,
  type         public.call_type not null default 'atencion',
  status       text not null default 'pendiente' check (status in ('pendiente', 'atendida')),
  created_at   timestamptz not null default now(),
  attended_by  uuid references public.profiles (id) on delete set null,
  attended_at  timestamptz
);

create index orders_open_idx      on public.orders (table_id) where paid_at is null;
create index orders_status_idx    on public.orders (status);
create index orders_paid_at_idx   on public.orders (paid_at);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index products_category_idx on public.products (category_id);
create index waiter_calls_pending_idx on public.waiter_calls (table_id) where status = 'pendiente';
create index orders_waiter_idx on public.orders (waiter_id);
create index orders_closed_by_idx on public.orders (closed_by);
create index waiter_calls_attended_by_idx on public.waiter_calls (attended_by);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger orders_touch before update on public.orders
for each row execute function public.touch_updated_at();

-- ---------- Ayudantes de rol ----------
create or replace function public.my_role() returns public.staff_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active and role = 'admin')
$$;

-- ---------- Seguridad (RLS) ----------
alter table public.profiles      enable row level security;
alter table public.dining_tables enable row level security;
alter table public.categories    enable row level security;
alter table public.products      enable row level security;
alter table public.orders        enable row level security;
alter table public.order_items   enable row level security;
alter table public.waiter_calls  enable row level security;

-- La carta es pública (solo lo activo/disponible)
create policy "carta: categorias visibles" on public.categories
  for select to anon, authenticated using (active or (select public.is_staff()));
create policy "carta: productos visibles" on public.products
  for select to anon, authenticated using (available or (select public.is_staff()));

-- El admin gestiona la carta y las mesas
create policy "admin: categorias" on public.categories
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin: productos" on public.products
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin: mesas" on public.dining_tables
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- El personal ve las mesas, los pedidos y los llamados (cambios solo por funciones)
create policy "personal: ver mesas" on public.dining_tables
  for select to authenticated using ((select public.is_staff()));
create policy "personal: ver pedidos" on public.orders
  for select to authenticated using ((select public.is_staff()));
create policy "personal: ver detalle" on public.order_items
  for select to authenticated using ((select public.is_staff()));
create policy "personal: ver llamados" on public.waiter_calls
  for select to authenticated using ((select public.is_staff()));
create policy "personal: ver perfiles" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_staff()));

grant select on public.categories, public.products to anon, authenticated;
grant select, insert, update, delete on public.categories, public.products, public.dining_tables to authenticated;
grant select on public.orders, public.order_items, public.waiter_calls, public.profiles to authenticated;

-- ---------- Lógica de pedidos ----------
-- Inserta un pedido calculando los precios desde la base (el cliente nunca manda precios)
create or replace function public._insert_order(
  p_table_id uuid, p_source text, p_waiter uuid, p_items jsonb, p_notes text
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_order bigint;
  v_item  jsonb;
  v_prod  record;
  v_qty   int;
  v_total numeric(10, 2) := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 40 then
    raise exception 'El pedido tiene demasiados productos';
  end if;

  insert into public.orders (table_id, source, waiter_id, notes)
  values (p_table_id, p_source, p_waiter, nullif(left(trim(coalesce(p_notes, '')), 300), ''))
  returning id into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 50 then
      raise exception 'Cantidad inválida';
    end if;

    select id, name, price into v_prod
    from public.products
    where id = (v_item ->> 'product_id')::uuid and available;
    if not found then
      raise exception 'Un producto del pedido ya no está disponible';
    end if;

    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, notes)
    values (v_order, v_prod.id, v_prod.name, v_prod.price, v_qty,
            nullif(left(trim(coalesce(v_item ->> 'notes', '')), 200), ''));
    v_total := v_total + v_prod.price * v_qty;
  end loop;

  update public.orders set total = v_total where id = v_order;
  return v_order;
end $$;

create or replace function public._table_from_token(p_token text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.dining_tables where qr_token = p_token and active
$$;

-- ===== Funciones para el cliente (QR, sin cuenta) =====
create or replace function public.get_table_by_token(p_token text)
returns table (id uuid, number int, name text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.number, t.name from public.dining_tables t where t.qr_token = p_token and t.active
$$;

create or replace function public.create_customer_order(p_token text, p_items jsonb, p_notes text default null)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_table uuid := public._table_from_token(p_token);
begin
  if v_table is null then raise exception 'Mesa no válida'; end if;
  return public._insert_order(v_table, 'cliente', null, p_items, p_notes);
end $$;

create or replace function public.call_waiter(p_token text, p_type public.call_type default 'atencion')
returns void
language plpgsql security definer set search_path = '' as $$
declare v_table uuid := public._table_from_token(p_token);
begin
  if v_table is null then raise exception 'Mesa no válida'; end if;
  -- Evita duplicar el mismo llamado si ya hay uno pendiente
  if not exists (
    select 1 from public.waiter_calls
    where table_id = v_table and type = p_type and status = 'pendiente'
  ) then
    insert into public.waiter_calls (table_id, type) values (v_table, p_type);
  end if;
end $$;

create or replace function public.get_table_orders(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_table uuid := public._table_from_token(p_token);
begin
  if v_table is null then raise exception 'Mesa no válida'; end if;
  return jsonb_build_object(
    'orders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'status', o.status, 'total', o.total, 'created_at', o.created_at,
        'items', (select coalesce(jsonb_agg(jsonb_build_object(
                    'name', i.product_name, 'quantity', i.quantity, 'subtotal', i.subtotal) order by i.id), '[]'::jsonb)
                  from public.order_items i where i.order_id = o.id)
      ) order by o.id)
      from public.orders o
      where o.table_id = v_table and o.paid_at is null and o.status <> 'cancelado'
    ), '[]'::jsonb),
    'pending_calls', coalesce((
      select jsonb_agg(c.type) from public.waiter_calls c
      where c.table_id = v_table and c.status = 'pendiente'
    ), '[]'::jsonb)
  );
end $$;

-- ===== Funciones para el personal =====
create or replace function public.staff_create_order(p_table_id uuid, p_items jsonb, p_notes text default null)
returns bigint
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.my_role()::text, '') not in ('mesero', 'admin') then
    raise exception 'No autorizado';
  end if;
  if not exists (select 1 from public.dining_tables where id = p_table_id and active) then
    raise exception 'Mesa no válida';
  end if;
  -- Si el mesero toma el pedido, se da por atendido el llamado de atención
  update public.waiter_calls set status = 'atendida', attended_by = auth.uid(), attended_at = now()
  where table_id = p_table_id and status = 'pendiente' and type = 'atencion';
  return public._insert_order(p_table_id, 'mesero', auth.uid(), p_items, p_notes);
end $$;

create or replace function public.set_order_status(p_order_id bigint, p_status public.order_status)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_role public.staff_role := public.my_role();
  v_current public.order_status;
begin
  if v_role is null then raise exception 'No autorizado'; end if;
  select status into v_current from public.orders where id = p_order_id and paid_at is null for update;
  if not found then raise exception 'Pedido no encontrado o ya cobrado'; end if;

  if v_role = 'cocina' and not (
       (v_current = 'nuevo' and p_status in ('preparando', 'listo'))
    or (v_current = 'preparando' and p_status = 'listo')
    or (v_current = 'listo' and p_status = 'preparando')) then
    raise exception 'La cocina no puede hacer ese cambio';
  end if;
  if v_role = 'mesero' and not (
       (v_current in ('listo', 'preparando', 'nuevo') and p_status = 'entregado')
    or (v_current = 'nuevo' and p_status = 'cancelado')) then
    raise exception 'El mesero no puede hacer ese cambio';
  end if;

  update public.orders set
    status = p_status,
    ready_at = case when p_status = 'listo' then now() else ready_at end,
    delivered_at = case when p_status = 'entregado' then now() else delivered_at end
  where id = p_order_id;
end $$;

create or replace function public.attend_call(p_call_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.my_role()::text, '') not in ('mesero', 'admin') then
    raise exception 'No autorizado';
  end if;
  update public.waiter_calls set status = 'atendida', attended_by = auth.uid(), attended_at = now()
  where id = p_call_id and status = 'pendiente';
end $$;

create or replace function public.close_table_account(p_table_id uuid, p_payment_method text)
returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_total numeric(10, 2);
begin
  if coalesce(public.my_role()::text, '') not in ('mesero', 'admin') then
    raise exception 'No autorizado';
  end if;
  if p_payment_method not in ('efectivo', 'tarjeta', 'transferencia') then
    raise exception 'Forma de pago no válida';
  end if;

  select coalesce(sum(total), 0) into v_total from public.orders
  where table_id = p_table_id and paid_at is null and status <> 'cancelado';
  if v_total = 0 then raise exception 'La mesa no tiene nada por cobrar'; end if;

  update public.orders set
    paid_at = now(), payment_method = p_payment_method, closed_by = auth.uid(),
    status = case when status in ('nuevo', 'preparando', 'listo') then 'entregado'::public.order_status else status end,
    delivered_at = coalesce(delivered_at, now())
  where table_id = p_table_id and paid_at is null and status <> 'cancelado';

  -- Los pedidos cancelados que quedaron abiertos también se archivan
  update public.orders set paid_at = now(), closed_by = auth.uid()
  where table_id = p_table_id and paid_at is null and status = 'cancelado';

  update public.waiter_calls set status = 'atendida', attended_by = auth.uid(), attended_at = now()
  where table_id = p_table_id and status = 'pendiente';
  return v_total;
end $$;

-- ===== Gestión de usuarios del personal (solo admin) =====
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
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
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
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  return public._create_staff(p_email, p_password, p_full_name, p_role);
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
  update public.profiles set full_name = trim(p_full_name), role = p_role, active = p_active where id = p_id;
end $$;

create or replace function public.admin_set_staff_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'La contraseña debe tener al menos 8 caracteres';
  end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = p_id;
end $$;

-- Lista del personal con su correo (solo admin)
create or replace function public.admin_list_staff()
returns table (id uuid, email text, full_name text, role public.staff_role, active boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  return query
    select p.id, u.email::text, p.full_name, p.role, p.active, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at;
end $$;

-- ---------- Permisos de ejecución ----------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.my_role(), public.is_staff(), public.is_admin() to anon, authenticated;
grant execute on function public.get_table_by_token(text) to anon, authenticated;
grant execute on function public.create_customer_order(text, jsonb, text) to anon, authenticated;
grant execute on function public.call_waiter(text, public.call_type) to anon, authenticated;
grant execute on function public.get_table_orders(text) to anon, authenticated;

grant execute on function public.staff_create_order(uuid, jsonb, text) to authenticated;
grant execute on function public.set_order_status(bigint, public.order_status) to authenticated;
grant execute on function public.attend_call(bigint) to authenticated;
grant execute on function public.close_table_account(uuid, text) to authenticated;
grant execute on function public.admin_create_staff(text, text, text, public.staff_role) to authenticated;
grant execute on function public.admin_update_staff(uuid, text, public.staff_role, boolean) to authenticated;
grant execute on function public.admin_set_staff_password(uuid, text) to authenticated;
grant execute on function public.admin_list_staff() to authenticated;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------- Tiempo real ----------
alter publication supabase_realtime add table public.orders, public.order_items, public.waiter_calls, public.dining_tables;
