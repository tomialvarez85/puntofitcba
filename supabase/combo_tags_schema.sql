-- Etiqueta opcional para destacar combos de un tipo específico (ej: "Proteína + Creatina")
-- en secciones aparte del sitio. Texto libre, un combo tiene 0 o 1 etiqueta por ahora.

ALTER TABLE public.combos
ADD COLUMN IF NOT EXISTS tag TEXT;

COMMENT ON COLUMN public.combos.tag IS 'Etiqueta opcional para agrupar combos en secciones destacadas (ej: "Proteína + Creatina"). Texto libre definido por el admin.';
