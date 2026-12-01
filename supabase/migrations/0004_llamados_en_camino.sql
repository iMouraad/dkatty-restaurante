-- Llamados al mesero: "en camino" y vencimiento.
--
-- * El mesero toca "Voy en camino" (attend_call): el cliente ve "El mesero va en camino"
--   durante 1 minuto y después el timbre vuelve a la normalidad.
-- * Si nadie atiende en 10 minutos, el cliente puede volver a tocar el timbre.
--   No se crea otro aviso: se actualiza last_called_at del mismo, y el mesero lo ve
--   como "volvió a llamar" sin perder cuánto tiempo lleva esperando (created_at).

alter table public.waiter_calls
  add column if not exists last_called_at timestamptz not null default now();

update public.waiter_calls set last_called_at = created_at where last_called_at > created_at;

create or replace function public.call_waiter(p_token text, p_type public.call_type default 'atencion')
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_table uuid := public._table_from_token(p_token);
begin
  if v_table is null then raise exception 'Mesa no válida'; end if;

  -- Si ya hay un aviso sin atender, solo se renueva (evita duplicados por tocar varias veces)
  update public.waiter_calls set last_called_at = now()
  where table_id = v_table and type = p_type and status = 'pendiente';

  if not found then
    insert into public.waiter_calls (table_id, type) values (v_table, p_type);
  end if;
end $$;

create or replace function public.get_table_orders(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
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
    -- Avisos vigentes: sin atender hace menos de 10 min
    'pending_calls', coalesce((
      select jsonb_agg(c.type) from public.waiter_calls c
      where c.table_id = v_table and c.status = 'pendiente'
        and c.last_called_at > now() - interval '10 minutes'
    ), '[]'::jsonb),
    -- Avisos que el mesero tomó hace menos de 1 minuto: "va en camino"
    'coming_calls', coalesce((
      select jsonb_agg(c.type) from public.waiter_calls c
      where c.table_id = v_table and c.status = 'atendida'
        and c.attended_at > now() - interval '1 minute'
    ), '[]'::jsonb)
  );
end $$;
