-- Esquema de variantes de sabor (product_flavors) para productos del e-commerce
-- Correr en el SQL Editor de Supabase después de schema.sql y auth_schema.sql

-- =====================================================
-- TABLA: product_flavors
-- =====================================================
-- Opcional: si un producto no tiene filas acá, se comporta igual que hoy y usa
-- su stock general (products.stock). Si tiene filas, cada sabor maneja su propio stock.
CREATE TABLE IF NOT EXISTS public.product_flavors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (product_id, name)
);

COMMENT ON TABLE public.product_flavors IS 'Variantes de sabor de un producto, cada una con su propio stock. Es opcional: un producto sin filas acá usa su stock general.';

COMMENT ON COLUMN public.product_flavors.id IS 'Identificador único del sabor.';
COMMENT ON COLUMN public.product_flavors.product_id IS 'Producto al que pertenece el sabor.';
COMMENT ON COLUMN public.product_flavors.name IS 'Nombre del sabor (ej. Chocolate, Vainilla, Banana).';
COMMENT ON COLUMN public.product_flavors.stock IS 'Stock disponible de este sabor en particular.';
COMMENT ON COLUMN public.product_flavors.active IS 'Indica si el sabor está disponible para la venta.';
COMMENT ON COLUMN public.product_flavors.created_at IS 'Fecha de creación del sabor.';

-- =====================================================
-- ÍNDICES
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_product_flavors_product_id ON public.product_flavors(product_id);

-- =====================================================
-- RLS (ROW LEVEL SECURITY)
-- =====================================================
ALTER TABLE public.product_flavors ENABLE ROW LEVEL SECURITY;

-- Lectura pública solo de sabores activos
DROP POLICY IF EXISTS product_flavors_select_public ON public.product_flavors;
CREATE POLICY product_flavors_select_public
ON public.product_flavors
FOR SELECT
USING (active = true);

-- Escritura solo para usuarios autenticados con rol admin (mismo patrón que brands/testimonials, ver auth_schema.sql)
DROP POLICY IF EXISTS product_flavors_write_admin ON public.product_flavors;
CREATE POLICY product_flavors_write_admin
ON public.product_flavors
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid() AND p.role = 'admin'
    )
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid() AND p.role = 'admin'
    )
);
