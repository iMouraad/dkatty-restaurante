-- Carta real de D'Katty (tomada de la carta impresa del local) y las 19 mesas.
-- La carta de ejemplo se oculta, no se borra, para no perder el historial de pedidos.

update public.products set available = false;
update public.categories set active = false;

with cats as (
  insert into public.categories (name, sort_order) values
    ('Desayunos', 1),
    ('Platos a la carta', 2),
    ('Mariscos', 3)
  returning id, name
)
insert into public.products (category_id, name, price, sort_order, available)
select c.id, v.name, v.price, v.ord, v.available
from (values
  ('Desayunos', 'Guatita (desayuno)', 3.00, 1, true),
  ('Desayunos', 'Encocado', 3.00, 2, true),
  ('Desayunos', 'Pollo hornado (desayuno)', 3.00, 3, true),
  ('Desayunos', 'Chancho hornado (desayuno)', 3.00, 4, true),
  ('Desayunos', 'Pescado frito', 3.00, 5, true),
  ('Desayunos', 'Bistec de carne o hígado', 3.00, 6, true),
  ('Desayunos', 'Bolón con bistec y huevo', 4.00, 7, true),
  ('Desayunos', 'Bolones con huevo', 3.00, 8, true),
  ('Desayunos', 'Tigrillo con bistec', 5.00, 9, true),
  ('Desayunos', 'Patacones con huevos, queso y café', 3.00, 10, true),
  ('Desayunos', 'Ceviche (desayuno)', 4.00, 11, true),
  ('Desayunos', 'Bandera', 4.00, 12, true),

  ('Platos a la carta', 'Costillas ahumadas', 6.00, 1, true),
  ('Platos a la carta', 'Carne de chancho ahumada', 4.00, 2, true),
  ('Platos a la carta', 'Chuleta', 4.00, 3, true),
  ('Platos a la carta', 'Lomo fino asado', 6.00, 4, true),
  ('Platos a la carta', 'Pechuga asada', 4.00, 5, true),
  ('Platos a la carta', 'Chancho hornado', 4.00, 6, true),
  ('Platos a la carta', 'Pollo hornado', 4.00, 7, true),
  ('Platos a la carta', 'Guatita', 4.50, 8, true),
  ('Platos a la carta', 'Seco de gallina', 5.00, 9, true),
  ('Platos a la carta', 'Seco de pato', 6.00, 10, true),
  ('Platos a la carta', 'Caldo de gallina', 5.00, 11, true),
  ('Platos a la carta', 'Ubre asada', 4.00, 12, true),
  ('Platos a la carta', 'Mini parrillada', 10.00, 13, true),
  ('Platos a la carta', 'Longaniza', 5.00, 14, true),

  ('Mariscos', 'Conchas asadas', 10.00, 1, true),
  ('Mariscos', 'Arroz con camarón', 7.00, 2, true),
  -- Precio tapado en la carta impresa: queda oculto hasta confirmarlo
  ('Mariscos', 'Tilapia frita o sudada', 0.00, 3, false),
  -- Sin precio en la carta impresa: queda oculto hasta confirmarlo
  ('Mariscos', 'Corvina frita', 0.00, 4, false),
  ('Mariscos', 'Tortilla de camarón', 5.50, 5, true),
  ('Mariscos', 'Camarones reventados', 7.00, 6, true),
  ('Mariscos', 'Arroz marinero', 12.00, 7, true),
  ('Mariscos', 'Ceviche', 6.00, 8, true)
) as v(cat, name, price, ord, available)
join cats c on c.name = v.cat;

-- Mesas 1 a 19 (las que faltan)
insert into public.dining_tables (number, name)
select n, 'Mesa ' || n from generate_series(1, 19) n
where not exists (select 1 from public.dining_tables t where t.number = n);
