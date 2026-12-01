-- Una sola cuenta por mesa, enviada a cocina por rondas, y platos para llevar.
--
-- * Cada envío a cocina sigue siendo una fila de `orders` (la cocina necesita su
--   comanda con su hora), pero ahora lleva `round`: 1, 2, 3... dentro de la cuenta
--   abierta de la mesa. El mesero ve UNA cuenta con sus rondas, no pedidos sueltos.
-- * `order_items.to_go`: el plato se empaca para llevar. Se cobra en la misma cuenta.

alter table public.orders add column if not exists round int not null default 1;
alter table public.order_items add column if not exists to_go boolean not null default false;

-- Numera las rondas de las cuentas que ya están abiertas
update public.orders o set round = r.n
from (
  select id, row_number() over (partition by table_id order by id) as n
  from public.orders
  where paid_at is null and status <> 'cancelado'
) r
where o.id = r.id;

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
  v_round int;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 40 then
    raise exception 'El pedido tiene demasiados productos';
  end if;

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

    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, notes, to_go)
    values (v_order, v_prod.id, v_prod.name, v_prod.price, v_qty,
            nullif(left(trim(coalesce(v_item ->> 'notes', '')), 200), ''),
            coalesce((v_item ->> 'to_go')::boolean, false));
    v_total := v_total + v_prod.price * v_qty;
  end loop;

  update public.orders set total = v_total where id = v_order;
  return v_order;
end $$;
