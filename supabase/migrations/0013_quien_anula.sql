-- Quién anuló cada pedido y cuándo, para el reporte de anulados del admin.
alter table public.orders
  add column if not exists cancelled_by uuid references public.profiles (id),
  add column if not exists cancelled_at timestamptz;

create or replace function public.set_order_status(p_order_id bigint, p_status public.order_status)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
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
    delivered_at = case when p_status = 'entregado' then now() else delivered_at end,
    cancelled_by = case when p_status = 'cancelado' then auth.uid() else cancelled_by end,
    cancelled_at = case when p_status = 'cancelado' then now() else cancelled_at end
  where id = p_order_id;
end $function$;
