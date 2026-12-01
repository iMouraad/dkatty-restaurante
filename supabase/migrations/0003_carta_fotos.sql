-- Fase 1.1: carta con fotos e ingredientes

-- Ingredientes separados por coma (ej: "Carne de res, arroz, menestra")
alter table public.products add column if not exists ingredients text;

-- Bucket público para las fotos de la carta (solo imágenes, máx. 5 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('carta', 'carta', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Cualquiera puede ver las fotos (el bucket es público); solo el admin sube, cambia o borra.
create policy "carta: admin sube fotos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'carta' and public.is_admin());

create policy "carta: admin cambia fotos" on storage.objects
  for update to authenticated
  using (bucket_id = 'carta' and public.is_admin())
  with check (bucket_id = 'carta' and public.is_admin());

create policy "carta: admin borra fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'carta' and public.is_admin());

-- Ingredientes de los productos de ejemplo
update public.products p set ingredients = v.ing, description = v.descr
from (values
  ('Asado de carne', 'Corte de res a la parrilla, jugoso y bien sazonado.', 'Carne de res, arroz blanco, menestra de lenteja, patacones, ensalada'),
  ('Seco de pollo', 'El clásico guiso de la costa, cocinado a fuego lento.', 'Pollo, naranjilla, cerveza, culantro, arroz, maduro frito, aguacate'),
  ('Churrasco', 'Plato completo para los de buen apetito.', 'Lomo de res, huevo frito, papas fritas, arroz, ensalada, aguacate'),
  ('Encebollado', 'Caldo de albacora para levantar el ánimo.', 'Albacora, yuca, cebolla encurtida, tomate, culantro, chifles'),
  ('Empanadas de viento', 'Porción de 2 empanadas recién fritas con azúcar por encima.', 'Masa de harina, queso fresco, cebolla, azúcar'),
  ('Bolón de verde', 'Bola de verde majado, dorada al sartén.', 'Plátano verde, queso o chicharrón, mantequilla, sal'),
  ('Coca-Cola', 'Botella personal bien fría.', null),
  ('Jugo natural', 'Hecho al momento con fruta fresca.', 'Naranja, mora o maracuyá, agua, azúcar al gusto'),
  ('Agua sin gas', 'Botella de 500 ml.', null),
  ('Cerveza', 'Botella de 600 ml, bien helada.', null),
  ('Flan de la casa', 'Receta de la casa, suave y cremoso.', 'Leche, huevos, azúcar, vainilla, caramelo'),
  ('Helado', 'Dos bolas, sabor a elección.', 'Vainilla, chocolate o mora')
) as v(name, descr, ing)
where p.name = v.name;
