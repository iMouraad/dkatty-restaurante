-- Almuerzo del día: sopa y segundo que cambian cada día.
--
-- Se arma con lo mismo de las presas, así la comanda, la caja, la carta y el "se acabó"
-- funcionan igual:
-- * Dos grupos diarios, "Sopa de hoy" y "Segundo de hoy" (`option_groups.daily`). Sus
--   opciones son las sopas y segundos del día y se cambian desde "Almuerzo de hoy".
-- * Tres platos: "Almuerzo del día" (sopa y segundo), "Solo sopa" y "Solo segundo".
--   Los sueltos se venden solo si tienen precio.
-- * `daily_lunch`: una fila con el día publicado. El almuerzo vale solo ese día: al día
--   siguiente desaparece de la carta y la base no acepta pedidos hasta que se publique el nuevo.

alter table public.option_groups add column if not exists daily boolean not null default false;

-- Fecha de hoy en Ecuador (el servidor trabaja en UTC)
create or replace function public.local_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Guayaquil')::date
$$;

create table if not exists public.daily_lunch (
  id            boolean primary key default true check (id),
  served_on     date,
  published_at  timestamptz,
  published_by  uuid references public.profiles (id) on delete set null,
  full_product  uuid references public.products (id) on delete set null,
  soup_product  uuid references public.products (id) on delete set null,
  main_product  uuid references public.products (id) on delete set null,
  soup_group    uuid references public.option_groups (id) on delete set null,
  main_group    uuid references public.option_groups (id) on delete set null
);
create index if not exists daily_lunch_published_by_idx on public.daily_lunch (published_by);
create index if not exists daily_lunch_full_idx on public.daily_lunch (full_product);
create index if not exists daily_lunch_soup_idx on public.daily_lunch (soup_product);
create index if not exists daily_lunch_main_idx on public.daily_lunch (main_product);
create index if not exists daily_lunch_soup_group_idx on public.daily_lunch (soup_group);
create index if not exists daily_lunch_main_group_idx on public.daily_lunch (main_group);

alter table public.daily_lunch enable row level security;
drop policy if exists "almuerzo: todos leen" on public.daily_lunch;
create policy "almuerzo: todos leen" on public.daily_lunch for select to anon, authenticated using (true);
grant select on public.daily_lunch to anon, authenticated;

-- Publica el almuerzo de hoy. Lo hace la caja o el administrador.
create or replace function public.publish_lunch(
  p_soups text[], p_mains text[], p_price numeric, p_soup_price numeric, p_main_price numeric
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_l     public.daily_lunch;
  v_soups text[];
  v_mains text[];
  v_group uuid;
  v_names text[];
begin
  if not public.is_cashier() then
    raise exception 'No tienes permiso';
  end if;

  select * into v_l from public.daily_lunch where id;
  if not found or v_l.full_product is null or v_l.soup_group is null or v_l.main_group is null then
    raise exception 'Falta configurar el almuerzo. Avísale al administrador.';
  end if;

  -- Limpia los nombres: sin espacios de más, sin repetidos, sin vacíos
  select coalesce(array_agg(n order by i), '{}') into v_soups from (
    select distinct on (lower(trim(x))) trim(x) n, i
    from unnest(coalesce(p_soups, '{}')) with ordinality t(x, i)
    where length(trim(x)) > 0 order by lower(trim(x)), i
  ) s;
  select coalesce(array_agg(n order by i), '{}') into v_mains from (
    select distinct on (lower(trim(x))) trim(x) n, i
    from unnest(coalesce(p_mains, '{}')) with ordinality t(x, i)
    where length(trim(x)) > 0 order by lower(trim(x)), i
  ) s;

  if cardinality(v_soups) = 0 then raise exception 'Escribe la sopa de hoy'; end if;
  if cardinality(v_mains) = 0 then raise exception 'Escribe el segundo de hoy'; end if;
  if cardinality(v_soups) > 6 or cardinality(v_mains) > 6 then
    raise exception 'Son demasiadas opciones, máximo 6 sopas y 6 segundos';
  end if;
  if exists (select 1 from unnest(v_soups || v_mains) n where length(n) > 60) then
    raise exception 'Un nombre es muy largo, máximo 60 letras';
  end if;
  if p_price is null or p_price <= 0 or p_price > 100 then
    raise exception 'El precio del almuerzo no es válido';
  end if;
  if (p_soup_price is not null and (p_soup_price < 0 or p_soup_price > 100))
     or (p_main_price is not null and (p_main_price < 0 or p_main_price > 100)) then
    raise exception 'El precio suelto no es válido';
  end if;

  -- Cambia las opciones de cada grupo. Lo que se repite de ayer conserva su id
  -- (no se rompen los pedidos a medio armar) y vuelve a estar disponible.
  foreach v_group in array array[v_l.soup_group, v_l.main_group] loop
    v_names := case when v_group = v_l.soup_group then v_soups else v_mains end;
    delete from public.options where group_id = v_group and not (name = any (v_names));
    update public.options
       set available = true, updated_at = now(), updated_by = auth.uid(),
           sort_order = array_position(v_names, name)
     where group_id = v_group;
    insert into public.options (group_id, name, sort_order, updated_by)
    select v_group, n, i, auth.uid()
    from unnest(v_names) with ordinality t(n, i)
    where not exists (select 1 from public.options o where o.group_id = v_group and o.name = n);
  end loop;

  update public.products set price = round(p_price, 2), available = true where id = v_l.full_product;
  update public.products
     set price = coalesce(round(p_soup_price, 2), price), available = coalesce(p_soup_price, 0) > 0
   where id = v_l.soup_product;
  update public.products
     set price = coalesce(round(p_main_price, 2), price), available = coalesce(p_main_price, 0) > 0
   where id = v_l.main_product;

  update public.daily_lunch
     set served_on = public.local_today(), published_at = now(), published_by = auth.uid()
   where id;
end $$;
revoke all on function public.publish_lunch(text[], text[], numeric, numeric, numeric) from public, anon;
grant execute on function public.publish_lunch(text[], text[], numeric, numeric, numeric) to authenticated;

-- Quita el almuerzo de hoy (por ejemplo, si ya no hay)
create or replace function public.unpublish_lunch() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_cashier() then
    raise exception 'No tienes permiso';
  end if;
  update public.daily_lunch set served_on = null where id;
end $$;
revoke all on function public.unpublish_lunch() from public, anon;
grant execute on function public.unpublish_lunch() to authenticated;

-- Mismo armado de pedidos de 0011, más un control: un plato del almuerzo solo se vende
-- el día en que se publicó.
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
  v_lunch   boolean;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 40 then
    raise exception 'El pedido tiene demasiados productos';
  end if;

  select coalesce((select to_go_fee from public.settings limit 1), 0) into v_tarrina;
  select coalesce((select served_on = public.local_today() from public.daily_lunch where id), false) into v_lunch;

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

    if not v_lunch and exists (
      select 1 from public.product_option_groups pg
      join public.option_groups g on g.id = pg.group_id
      where pg.product_id = v_prod.id and g.daily
    ) then
      raise exception 'El almuerzo de hoy todavía no está publicado';
    end if;

    -- Opciones elegidas (presas, extras, sopa y segundo). Se validan contra la base, nunca contra el celular.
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

alter publication supabase_realtime add table public.daily_lunch;

-- Categoría, platos y grupos del almuerzo. Los platos quedan apagados hasta que se publique
-- el primer almuerzo con su precio.
do $$
declare
  v_cat   uuid;
  v_full  uuid;
  v_soup  uuid;
  v_main  uuid;
  v_gsoup uuid;
  v_gmain uuid;
begin
  if exists (select 1 from public.daily_lunch) then
    return;
  end if;

  insert into public.categories (name, sort_order, active) values ('Almuerzo del día', 0, true) returning id into v_cat;

  insert into public.products (category_id, name, description, price, available, sort_order)
  values (v_cat, 'Almuerzo del día', 'Sopa y segundo de la casa, cambian cada día.', 0, false, 1) returning id into v_full;
  insert into public.products (category_id, name, description, price, available, sort_order)
  values (v_cat, 'Solo sopa', 'La sopa del almuerzo de hoy.', 0, false, 2) returning id into v_soup;
  insert into public.products (category_id, name, description, price, available, sort_order)
  values (v_cat, 'Solo segundo', 'El segundo del almuerzo de hoy.', 0, false, 3) returning id into v_main;

  insert into public.option_groups (name, required, max_select, sort_order, daily)
  values ('Sopa de hoy', true, 1, 0, true) returning id into v_gsoup;
  insert into public.option_groups (name, required, max_select, sort_order, daily)
  values ('Segundo de hoy', true, 1, 0, true) returning id into v_gmain;

  insert into public.product_option_groups (product_id, group_id, sort_order) values
    (v_full, v_gsoup, 1), (v_full, v_gmain, 2), (v_soup, v_gsoup, 1), (v_main, v_gmain, 1);

  insert into public.daily_lunch (id, full_product, soup_product, main_product, soup_group, main_group)
  values (true, v_full, v_soup, v_main, v_gsoup, v_gmain);
end $$;
