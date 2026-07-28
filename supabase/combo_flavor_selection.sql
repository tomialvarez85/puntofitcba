-- Permite decidir, para cada producto dentro de un combo específico, si el
-- cliente puede elegir el sabor de ese producto en ese combo puntual.
-- Es independiente de si el producto en general tiene sabores cargados
-- (product_flavors): esta es una decisión combo por combo.

ALTER TABLE public.combo_items
ADD COLUMN IF NOT EXISTS allow_flavor_selection BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.combo_items.allow_flavor_selection IS 'Si es true, el cliente puede elegir el sabor de este producto dentro de este combo (solo tiene efecto si el producto tiene sabores activos cargados).';
