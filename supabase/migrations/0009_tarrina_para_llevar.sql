-- Cobro de la tarrina en los platos para llevar.
--
-- * `settings`: una sola fila con ajustes del local que maneja el administrador.
--   `to_go_fee` es lo que se cobra por cada plato para llevar (la tarrina).
-- * `order_items.to_go_fee`: cuánto se cobró de tarrina por unidad en esa línea.
--   El `unit_price` ya lo incluye, así que la cuenta, la caja y el cobro por persona
--   suman bien sin cambiar nada más. Se guarda aparte solo para mostrarlo.

create table if not exists public.settings (
  id boolean primary key default true check (id),
  to_go_fee numeric(10, 2) not null default 0.25 check (to_go_fee >= 0 and to_go_fee <= 20),
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (true) on conflict do nothing;

alter table public.settings enable row level security;
drop policy if exists "settings: todos leen" on public.settings;
create policy "settings: todos leen" on public.settings for select using (true);
drop policy if exists "settings: admin cambia" on public.settings;
create policy "settings: admin cambia" on public.settings for update
  using (public.is_admin()) with check (public.is_admin());

alter table public.order_items add column if not exists to_go_fee numeric(10, 2) not null default 0;

create or replace function public._insert_order(
  p_table_id uuid, p_source text, p_waiter uuid, p_items jsonb, p_notes text
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_order bigint;
  v_item  jsonb;
  v_prod  record;
  v_qty   int;
  v_to_go boolean;
  v_fee   numeric(10, 2);
  v_tarrina numeric(10, 2);
  v_total numeric(10, 2) := 0;
  v_round int;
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

    v_to_go := coalesce((v_item ->> 'to_go')::boolean, false);
    v_fee := case when v_to_go then v_tarrina else 0 end;

    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, notes, to_go, to_go_fee)
    values (v_order, v_prod.id, v_prod.name, v_prod.price + v_fee, v_qty,
            nullif(left(trim(coalesce(v_item ->> 'notes', '')), 200), ''),
            v_to_go, v_fee);
    v_total := v_total + (v_prod.price + v_fee) * v_qty;
  end loop;

  update public.orders set total = v_total where id = v_order;
  return v_order;
end $$;
