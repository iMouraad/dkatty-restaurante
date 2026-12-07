-- Presas y extras de los platos.
--
-- * `option_groups`: lo que se elige en un plato. "Presa de pollo" (obligatoria, una sola)
--   o "Extras" (opcional, varios). Un grupo se comparte entre platos, así que si se acaban
--   las piernas se marcan una vez y se acaban en todos los platos que las usan.
-- * `options`: cada opción del grupo con su recargo ("Con moro" +$1.00) y si queda.
-- * `product_option_groups`: qué grupos lleva cada plato.
-- * `order_items.options`: copia de lo elegido al momento de la venta (grupo, nombre,
--   recargo), `options_label` para mostrarlo ("Pierna · Con moro") y `options_price`.
--   El `unit_price` ya lo incluye, igual que la tarrina, así que la cuenta, la caja y la
--   división de la cuenta suman bien sin cambiar nada más.

create table if not exists public.option_groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 1 and 60),
  required    boolean not null default true,
  max_select  int not null default 1 check (max_select between 1 and 10),
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.options (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.option_groups (id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 60),
  price_delta numeric(10, 2) not null default 0 check (price_delta >= 0 and price_delta <= 100),
  available   boolean not null default true,
  sort_order  int not null default 0,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id) on delete set null
);

create table if not exists public.product_option_groups (
  product_id  uuid not null references public.products (id) on delete cascade,
  group_id    uuid not null references public.option_groups (id) on delete cascade,
  sort_order  int not null default 0,
  primary key (product_id, group_id)
);

create index if not exists options_group_idx on public.options (group_id);
create index if not exists product_option_groups_group_idx on public.product_option_groups (group_id);
create index if not exists options_updated_by_idx on public.options (updated_by);

alter table public.order_items add column if not exists options jsonb not null default '[]'::jsonb;
alter table public.order_items add column if not exists options_label text;
alter table public.order_items add column if not exists options_price numeric(10, 2) not null default 0;

alter table public.option_groups enable row level security;
alter table public.options enable row level security;
alter table public.product_option_groups enable row level security;

-- Todos leen (la carta del cliente muestra las presas que quedan); el admin cambia
drop policy if exists "opciones: todos leen grupos" on public.option_groups;
create policy "opciones: todos leen grupos" on public.option_groups for select to anon, authenticated using (true);
drop policy if exists "opciones: todos leen" on public.options;
create policy "opciones: todos leen" on public.options for select to anon, authenticated using (true);
drop policy if exists "opciones: todos leen platos" on public.product_option_groups;
create policy "opciones: todos leen platos" on public.product_option_groups for select to anon, authenticated using (true);

drop policy if exists "admin: grupos de opciones" on public.option_groups;
create policy "admin: grupos de opciones" on public.option_groups for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin: opciones" on public.options;
create policy "admin: opciones" on public.options for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin: opciones de platos" on public.product_option_groups;
create policy "admin: opciones de platos" on public.product_option_groups for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

grant select on public.option_groups, public.options, public.product_option_groups to anon, authenticated;
grant insert, update, delete on public.option_groups, public.options, public.product_option_groups to authenticated;

-- Cocina, meseros y caja marcan una presa como agotada o de nuevo disponible
create or replace function public.set_option_available(p_option_id uuid, p_available boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then
    raise exception 'No tienes permiso';
  end if;
  update public.options
     set available = p_available, updated_at = now(), updated_by = auth.uid()
   where id = p_option_id;
  if not found then
    raise exception 'Esa opción ya no existe';
  end if;
end $$;
revoke all on function public.set_option_available(uuid, boolean) from public, anon;
grant execute on function public.set_option_available(uuid, boolean) to authenticated;

create or replace function public._insert_order(
  p_table_id uuid, p_source text, p_waiter uuid, p_items jsonb, p_notes text
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_order   bigint;
  v_item    jsonb;
  v_prod    record;
  v_qty     int;
  v_to_go   boolean;
  v_fee     numeric(10, 2);
  v_tarrina numeric(10, 2);
  v_total   numeric(10, 2) := 0;
  v_round   int;
  v_ids     uuid[];
  v_opts    jsonb;
  v_label   text;
  v_extra   numeric(10, 2);
  v_group   record;
  v_count   int;
  v_unit    numeric(10, 2);
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 40 then
    raise exception 'El pedido tiene demasiados productos';
  end if;

  select coalesce((select to_go_fee from public.settings limit 1), 0) into v_tarrina;

  -- Siguiente ronda de la cuenta abierta de la mesa
  select coalesce(max(round), 0) + 1 into v_round
  from public.orders
  where table_id = p_table_id and paid_at is null and status <> 'cancelado';

  insert into public.orders (table_id, source, waiter_id, notes, round)
  values (p_table_id, p_source, p_waiter, nullif(left(trim(coalesce(p_notes, '')), 300), ''), v_round)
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

    -- Opciones elegidas (presas, extras). Se validan contra la base, nunca contra el celular.
    select coalesce(array_agg(distinct x::uuid), '{}')
      into v_ids
      from jsonb_array_elements_text(coalesce(v_item -> 'options', '[]'::jsonb)) x;
    if cardinality(v_ids) > 10 then
      raise exception 'Demasiadas opciones en %', v_prod.name;
    end if;

    if exists (
      select 1 from unnest(v_ids) oid
      where not exists (
        select 1 from public.options o
        join public.product_option_groups pg on pg.group_id = o.group_id and pg.product_id = v_prod.id
        where o.id = oid
      )
    ) then
      raise exception 'Una opción elegida no corresponde a %', v_prod.name;
    end if;

    for v_group in
      select g.id, g.name, g.required, g.max_select
      from public.product_option_groups pg
      join public.option_groups g on g.id = pg.group_id
      where pg.product_id = v_prod.id
    loop
      select count(*) into v_count from public.options o where o.group_id = v_group.id and o.id = any (v_ids);
      if v_group.required and v_count = 0 then
        raise exception 'Falta elegir % en %', lower(v_group.name), v_prod.name;
      end if;
      if v_count > v_group.max_select then
        raise exception 'En % solo se puede elegir % de %', v_prod.name, v_group.max_select, lower(v_group.name);
      end if;
    end loop;

    if exists (select 1 from public.options o where o.id = any (v_ids) and not o.available) then
      raise exception 'Se acabó una opción de %. Elige otra.', v_prod.name;
    end if;

    select coalesce(jsonb_agg(jsonb_build_object('group', g.name, 'name', o.name, 'price', o.price_delta)
                              order by pg.sort_order, g.sort_order, o.sort_order), '[]'::jsonb),
           string_agg(o.name, ' · ' order by pg.sort_order, g.sort_order, o.sort_order),
           coalesce(sum(o.price_delta), 0)
      into v_opts, v_label, v_extra
      from public.options o
      join public.option_groups g on g.id = o.group_id
      join public.product_option_groups pg on pg.group_id = g.id and pg.product_id = v_prod.id
     where o.id = any (v_ids);

    v_to_go := coalesce((v_item ->> 'to_go')::boolean, false);
    v_fee := case when v_to_go then v_tarrina else 0 end;
    v_unit := v_prod.price + v_extra + v_fee;

    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, notes,
                                    to_go, to_go_fee, options, options_label, options_price)
    values (v_order, v_prod.id, v_prod.name, v_unit, v_qty,
            nullif(left(trim(coalesce(v_item ->> 'notes', '')), 200), ''),
            v_to_go, v_fee, v_opts, v_label, v_extra);
    v_total := v_total + v_unit * v_qty;
  end loop;

  update public.orders set total = v_total where id = v_order;
  return v_order;
end $$;

alter publication supabase_realtime add table public.options;

-- Lo que contó la familia: presa en el seco de pollo y en el caldo de gallina, y "con moro" +$1
do $$
declare
  v_pollo   uuid;
  v_gallina uuid;
  v_extras  uuid;
begin
  if exists (select 1 from public.option_groups) then
    return;
  end if;

  insert into public.option_groups (name, required, max_select, sort_order) values ('Presa de pollo', true, 1, 1) returning id into v_pollo;
  insert into public.option_groups (name, required, max_select, sort_order) values ('Presa de gallina', true, 1, 2) returning id into v_gallina;
  insert into public.option_groups (name, required, max_select, sort_order) values ('Extras', false, 3, 3) returning id into v_extras;

  insert into public.options (group_id, name, sort_order)
  select g, n, i from unnest(array[v_pollo, v_gallina]) g
  cross join unnest(array['Pierna', 'Pospierna', 'Rabadilla', 'Ala']) with ordinality as t(n, i);

  insert into public.options (group_id, name, price_delta, sort_order) values (v_extras, 'Con moro', 1.00, 1);

  insert into public.product_option_groups (product_id, group_id)
  select id, v_pollo from public.products where name ilike 'seco de pollo';
  insert into public.product_option_groups (product_id, group_id)
  select id, v_gallina from public.products where name ilike 'caldo de gallina';
end $$;
