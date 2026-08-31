-- Orden manual para productos, combos y promociones. Permite al admin definir
-- un orden de visualización explícito (menor valor = aparece antes), en vez de
-- depender siempre de la fecha de creación. Los registros existentes y los
-- nuevos sin valor asignado quedan en 0, y se desempatan por created_at desc.

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.combos
ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.promotions
ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_products_display_order ON public.products (display_order);
CREATE INDEX IF NOT EXISTS idx_combos_display_order ON public.combos (display_order);
CREATE INDEX IF NOT EXISTS idx_promotions_display_order ON public.promotions (display_order);

COMMENT ON COLUMN public.products.display_order IS 'Orden manual de visualización (asc). Desempate por created_at desc.';
COMMENT ON COLUMN public.combos.display_order IS 'Orden manual de visualización (asc). Desempate por created_at desc.';
COMMENT ON COLUMN public.promotions.display_order IS 'Orden manual de visualización (asc). Desempate por created_at desc.';
