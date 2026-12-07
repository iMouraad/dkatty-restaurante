-- Foto general de cada tipo de comida (Desayunos, Almuerzos...) para la portada de la carta
alter table public.categories add column if not exists image_url text;
