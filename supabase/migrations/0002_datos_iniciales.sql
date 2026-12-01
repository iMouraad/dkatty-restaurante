-- Datos iniciales de ejemplo (el admin los puede cambiar desde el panel)
insert into public.dining_tables (number, name, seats, pos_x, pos_y) values
  (1, 'Mesa 1', 4, 10, 10),
  (2, 'Mesa 2', 4, 40, 10),
  (3, 'Mesa 3', 6, 70, 10);

with c as (
  insert into public.categories (name, sort_order) values
    ('Platos fuertes', 1), ('Entradas', 2), ('Bebidas', 3), ('Postres', 4)
  returning id, name
)
insert into public.products (category_id, name, description, price, sort_order)
select c.id, p.name, p.description, p.price, p.sort_order
from c join (values
  ('Platos fuertes', 'Asado de carne', 'Carne asada con arroz, menestra y patacones', 8.50, 1),
  ('Platos fuertes', 'Seco de pollo', 'Pollo guisado con arroz, maduro y aguacate', 6.00, 2),
  ('Platos fuertes', 'Churrasco', 'Carne, huevo frito, papas fritas, arroz y ensalada', 7.50, 3),
  ('Platos fuertes', 'Encebollado', 'Caldo de pescado con yuca, cebolla y chifles', 5.00, 4),
  ('Entradas', 'Empanadas de viento', 'Porción de 2 unidades', 2.50, 1),
  ('Entradas', 'Bolón de verde', 'Con queso o chicharrón', 2.75, 2),
  ('Bebidas', 'Coca-Cola', 'Botella personal', 1.25, 1),
  ('Bebidas', 'Jugo natural', 'Naranja, mora o maracuyá', 1.75, 2),
  ('Bebidas', 'Agua sin gas', 'Botella 500 ml', 0.75, 3),
  ('Bebidas', 'Cerveza', 'Botella 600 ml', 2.50, 4),
  ('Postres', 'Flan de la casa', 'Flan casero con caramelo', 2.00, 1),
  ('Postres', 'Helado', 'Dos bolas, sabor a elección', 1.80, 2)
) as p(category, name, description, price, sort_order) on p.category = c.name;
