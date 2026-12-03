-- Caja: apertura con caja chica, cobros (completos, en partes o por platos),
-- retiros e ingresos de dinero, y cierre con conteo.

alter type public.staff_role add value if not exists 'caja';

-- Quien puede cobrar: la caja y el administrador
create or replace function public.is_cashier() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and active and role::text in ('caja', 'admin')
  )
$$;

-- ---------- Tablas ----------
create table public.cash_sessions (
  id              bigint generated always as identity primary key,
  opened_by       uuid not null references public.profiles (id),
  opened_at       timestamptz not null default now(),
  opening_amount  numeric(10, 2) not null check (opening_amount >= 0),
  closed_by       uuid references public.profiles (id),
  closed_at       timestamptz,
  expected_cash   numeric(10, 2),
  counted_cash    numeric(10, 2),
  count_detail    jsonb,
  notes           text
);
-- Solo puede haber una caja abierta a la vez
create unique index cash_sessions_one_open on public.cash_sessions ((true)) where closed_at is null;

create table public.cash_movements (
  id          bigint generated always as identity primary key,
  session_id  bigint not null references public.cash_sessions (id),
  kind        text not null check (kind in ('retiro', 'ingreso')),
  amount      numeric(10, 2) not null check (amount > 0),
  reason      text not null,
  detail      text,
  created_by  uuid not null references public.profiles (id),
  created_at  timestamptz not null default now()
);
create index cash_movements_session_idx on public.cash_movements (session_id);

create table public.payments (
  id          bigint generated always as identity primary key,
  session_id  bigint not null references public.cash_sessions (id),
  table_id    uuid not null references public.dining_tables (id),
  method      text not null check (method in ('efectivo', 'transferencia', 'tarjeta')),
  amount      numeric(10, 2) not null check (amount > 0),
  received    numeric(10, 2),
  change      numeric(10, 2),
  -- Cuando se cobra por platos: [{ "item_id": 1, "quantity": 2 }]
  items       jsonb,
  -- Se llena cuando la cuenta de la mesa queda pagada por completo
  settled_at  timestamptz,
  order_ids   bigint[],
  created_by  uuid not null references public.profiles (id),
  created_at  timestamptz not null default now()
);
create index payments_open_idx on public.payments (table_id) where settled_at is null;
create index payments_session_idx on public.payments (session_id);

alter table public.cash_sessions  enable row level security;
alter table public.cash_movements enable row level security;
alter table public.payments       enable row level security;

create policy "caja: ver sesiones" on public.cash_sessions
  for select to authenticated using ((select public.is_cashier()));
create policy "caja: ver movimientos" on public.cash_movements
  for select to authenticated using ((select public.is_cashier()));
create policy "caja: ver pagos" on public.payments
  for select to authenticated using ((select public.is_cashier()));

-- ---------- Funciones ----------
create or replace function public._open_session() returns bigint
language sql stable security definer set search_path = '' as $$
  select id from public.cash_sessions where closed_at is null
$$;

create or replace function public.open_cash_session(p_amount numeric) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  if not public.is_cashier() then raise exception 'No autorizado'; end if;
  if public._open_session() is not null then raise exception 'La caja ya está abierta'; end if;
  if p_amount is null or p_amount < 0 then raise exception 'Monto inicial no válido'; end if;
  insert into public.cash_sessions (opened_by, opening_amount)
  values (auth.uid(), round(p_amount, 2)) returning id into v_id;
  return v_id;
end $$;

create or replace function public.add_cash_movement(p_kind text, p_amount numeric, p_reason text, p_detail text)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_session bigint := public._open_session(); v_id bigint;
begin
  if not public.is_cashier() then raise exception 'No autorizado'; end if;
  if v_session is null then raise exception 'Primero abre la caja'; end if;
  if p_kind not in ('retiro', 'ingreso') then raise exception 'Tipo de movimiento no válido'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Escribe un monto mayor a cero'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Escribe el motivo'; end if;
  insert into public.cash_movements (session_id, kind, amount, reason, detail, created_by)
  values (v_session, p_kind, round(p_amount, 2), left(trim(p_reason), 60),
          nullif(left(trim(coalesce(p_detail, '')), 200), ''), auth.uid())
  returning id into v_id;
  return v_id;
end $$;

/**
 * Registra un pago de la cuenta abierta de una mesa. Si p_items viene, el monto se
 * calcula con esos platos. Cuando ya no falta nada, la cuenta se cierra sola.
 * Devuelve lo que todavía falta por cobrar.
 */
create or replace function public.register_payment(
  p_table_id uuid, p_method text, p_amount numeric, p_received numeric, p_items jsonb
) returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  v_session bigint := public._open_session();
  v_total numeric(10, 2);
  v_paid numeric(10, 2);
  v_left numeric(10, 2);
  v_amount numeric(10, 2);
  v_change numeric(10, 2);
  v_item jsonb;
  v_qty int;
  v_free int;
  v_price numeric(10, 2);
  v_main text;
begin
  if not public.is_cashier() then raise exception 'No autorizado'; end if;
  if v_session is null then raise exception 'Primero abre la caja'; end if;
  if p_method not in ('efectivo', 'transferencia', 'tarjeta') then raise exception 'Forma de pago no válida'; end if;

  -- Bloquea la cuenta de la mesa mientras se cobra
  perform 1 from public.orders where table_id = p_table_id and paid_at is null for update;

  select coalesce(sum(total), 0) into v_total from public.orders
  where table_id = p_table_id and paid_at is null and status <> 'cancelado';
  if v_total = 0 then raise exception 'La mesa no tiene nada por cobrar'; end if;

  select coalesce(sum(amount), 0) into v_paid from public.payments
  where table_id = p_table_id and settled_at is null;
  v_left := v_total - v_paid;

  if p_items is not null and jsonb_array_length(p_items) > 0 then
    v_amount := 0;
    for v_item in select * from jsonb_array_elements(p_items) loop
      v_qty := (v_item ->> 'quantity')::int;
      if v_qty is null or v_qty < 1 then raise exception 'Cantidad inválida'; end if;
      select oi.unit_price, oi.quantity - coalesce((
          select sum((x ->> 'quantity')::int)
          from public.payments p, jsonb_array_elements(coalesce(p.items, '[]'::jsonb)) x
          where p.table_id = p_table_id and p.settled_at is null
            and (x ->> 'item_id')::bigint = oi.id), 0)
        into v_price, v_free
      from public.order_items oi join public.orders o on o.id = oi.order_id
      where oi.id = (v_item ->> 'item_id')::bigint
        and o.table_id = p_table_id and o.paid_at is null and o.status <> 'cancelado';
      if not found then raise exception 'Un plato no pertenece a esta cuenta'; end if;
      if v_qty > v_free then raise exception 'Ese plato ya fue cobrado'; end if;
      v_amount := v_amount + v_price * v_qty;
    end loop;
  else
    v_amount := round(p_amount, 2);
  end if;

  if v_amount is null or v_amount <= 0 then raise exception 'Escribe un monto mayor a cero'; end if;
  if v_amount > v_left then raise exception 'El pago es mayor a lo que falta (%)', v_left; end if;

  if p_method = 'efectivo' then
    if p_received is null or p_received < v_amount then raise exception 'El dinero recibido no alcanza'; end if;
    v_change := round(p_received - v_amount, 2);
  end if;

  insert into public.payments (session_id, table_id, method, amount, received, change, items, created_by)
  values (v_session, p_table_id, p_method, v_amount,
          case when p_method = 'efectivo' then round(p_received, 2) end, v_change,
          case when p_items is not null and jsonb_array_length(p_items) > 0 then p_items end, auth.uid());

  v_left := v_left - v_amount;
  if v_left <= 0 then
    -- Forma de pago principal de la cuenta (la de mayor monto) para los reportes
    select method into v_main from public.payments
    where table_id = p_table_id and settled_at is null
    group by method order by sum(amount) desc limit 1;

    update public.payments set settled_at = now(), order_ids = array(
      select id from public.orders where table_id = p_table_id and paid_at is null order by id)
    where table_id = p_table_id and settled_at is null;

    update public.orders set
      paid_at = now(), payment_method = v_main, closed_by = auth.uid(),
      status = case when status in ('nuevo', 'preparando', 'listo') then 'entregado'::public.order_status else status end,
      delivered_at = coalesce(delivered_at, now())
    where table_id = p_table_id and paid_at is null and status <> 'cancelado';

    update public.orders set paid_at = now(), closed_by = auth.uid()
    where table_id = p_table_id and paid_at is null and status = 'cancelado';

    update public.waiter_calls set status = 'atendida', attended_by = auth.uid(), attended_at = now()
    where table_id = p_table_id and status = 'pendiente';
  end if;
  return greatest(v_left, 0);
end $$;

-- Anula un pago hecho por error, mientras la cuenta de la mesa siga abierta
create or replace function public.void_payment(p_payment_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_cashier() then raise exception 'No autorizado'; end if;
  delete from public.payments where id = p_payment_id and settled_at is null;
  if not found then raise exception 'Ese pago ya cerró la cuenta y no se puede anular'; end if;
end $$;

create or replace function public.close_cash_session(p_counted numeric, p_detail jsonb, p_notes text)
returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_session bigint := public._open_session(); v_expected numeric(10, 2);
begin
  if not public.is_cashier() then raise exception 'No autorizado'; end if;
  if v_session is null then raise exception 'La caja no está abierta'; end if;
  if p_counted is null or p_counted < 0 then raise exception 'Escribe cuánto contaste'; end if;

  select s.opening_amount
    + coalesce((select sum(amount) from public.payments where session_id = s.id and method = 'efectivo'), 0)
    + coalesce((select sum(amount) from public.cash_movements where session_id = s.id and kind = 'ingreso'), 0)
    - coalesce((select sum(amount) from public.cash_movements where session_id = s.id and kind = 'retiro'), 0)
  into v_expected
  from public.cash_sessions s where s.id = v_session;

  update public.cash_sessions set
    closed_by = auth.uid(), closed_at = now(), expected_cash = v_expected,
    counted_cash = round(p_counted, 2), count_detail = p_detail,
    notes = nullif(left(trim(coalesce(p_notes, '')), 300), '')
  where id = v_session;
  return round(p_counted, 2) - v_expected;
end $$;

-- El cobro ya no lo hace el mesero: solo caja y administrador
create or replace function public.close_table_account(p_table_id uuid, p_payment_method text)
returns numeric
language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'El cobro se hace desde la pantalla de caja';
end $$;

-- ---------- Permisos ----------
grant execute on function public.is_cashier() to authenticated;
grant execute on function public.open_cash_session(numeric) to authenticated;
grant execute on function public.add_cash_movement(text, numeric, text, text) to authenticated;
grant execute on function public.register_payment(uuid, text, numeric, numeric, jsonb) to authenticated;
grant execute on function public.void_payment(bigint) to authenticated;
grant execute on function public.close_cash_session(numeric, jsonb, text) to authenticated;

-- ---------- Tiempo real ----------
alter publication supabase_realtime add table public.payments, public.cash_movements, public.cash_sessions;

-- Las funciones nuevas no se pueden llamar sin iniciar sesión
revoke execute on function public._open_session() from public, anon, authenticated;
revoke execute on function public.is_cashier(), public.open_cash_session(numeric),
  public.add_cash_movement(text, numeric, text, text),
  public.register_payment(uuid, text, numeric, numeric, jsonb),
  public.void_payment(bigint), public.close_cash_session(numeric, jsonb, text)
  from public, anon;
