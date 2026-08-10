-- Esquema de ventas (orders) para el e-commerce de suplementos
-- Correr en el SQL Editor de Supabase después de schema.sql, auth_schema.sql,
-- brands_schema.sql y product_flavors_schema.sql (order_items referencia
-- products, combos y product_flavors).
--
-- Pensado para que un bot de Telegram con IA (vía n8n) cargue ventas
-- presenciales o manuales, y en el futuro también el panel web. Por ahora
-- es solo la estructura de datos: no hay UI ni Server Actions de creación
-- todavía, y el checkout web no toca estas tablas.

-- =====================================================
-- TABLA: orders
-- =====================================================
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source TEXT NOT NULL CHECK (source IN ('web', 'telegram', 'presencial')),
    customer_name TEXT,
    customer_phone TEXT,
    status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('pending', 'confirmed', 'paid', 'cancelled')),
    total NUMERIC NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confirmed_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ
);

COMMENT ON TABLE public.orders IS 'Ventas registradas del negocio (web, telegram o presencial).';
COMMENT ON COLUMN public.orders.id IS 'Identificador único de la venta.';
COMMENT ON COLUMN public.orders.source IS 'Origen de la venta: web, telegram o presencial.';
COMMENT ON COLUMN public.orders.customer_name IS 'Nombre del cliente, si se conoce.';
COMMENT ON COLUMN public.orders.customer_phone IS 'Teléfono del cliente, si se conoce.';
COMMENT ON COLUMN public.orders.status IS 'Estado de la venta.';
COMMENT ON COLUMN public.orders.total IS 'Total de la venta.';
COMMENT ON COLUMN public.orders.notes IS 'Notas u observaciones sobre la venta.';
COMMENT ON COLUMN public.orders.created_at IS 'Fecha de creación del registro.';
COMMENT ON COLUMN public.orders.confirmed_at IS 'Fecha en que la venta fue confirmada, si aplica.';
COMMENT ON COLUMN public.orders.paid_at IS 'Fecha en que la venta fue pagada, si aplica.';

-- =====================================================
-- TABLA: order_items
-- =====================================================
CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id),
    combo_id UUID REFERENCES public.combos(id),
    flavor_id UUID REFERENCES public.product_flavors(id),
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price NUMERIC NOT NULL,
    subtotal NUMERIC NOT NULL,
    CHECK (product_id IS NOT NULL OR combo_id IS NOT NULL)
);

COMMENT ON TABLE public.order_items IS 'Items (productos o combos) incluidos en cada venta.';
COMMENT ON COLUMN public.order_items.id IS 'Identificador único del item.';
COMMENT ON COLUMN public.order_items.order_id IS 'Venta a la que pertenece el item.';
COMMENT ON COLUMN public.order_items.product_id IS 'Producto vendido, si aplica.';
COMMENT ON COLUMN public.order_items.combo_id IS 'Combo vendido, si aplica.';
COMMENT ON COLUMN public.order_items.flavor_id IS 'Sabor elegido, si aplica.';
COMMENT ON COLUMN public.order_items.item_name IS 'Nombre del item al momento de la venta (snapshot, no depende de products/combos).';
COMMENT ON COLUMN public.order_items.quantity IS 'Cantidad vendida.';
COMMENT ON COLUMN public.order_items.unit_price IS 'Precio unitario al momento de la venta.';
COMMENT ON COLUMN public.order_items.subtotal IS 'Subtotal del item (quantity * unit_price).';

-- =====================================================
-- ÍNDICES
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at);

-- =====================================================
-- RLS (ROW LEVEL SECURITY)
-- =====================================================
-- Estas tablas registran ventas reales: a diferencia del resto del catálogo,
-- NO hay lectura pública. Solo usuarios autenticados con role = 'admin' en
-- public.profiles pueden leer o escribir (mismo patrón que el resto del
-- panel admin, ver auth_schema.sql).
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS orders_admin_all ON public.orders;
CREATE POLICY orders_admin_all
ON public.orders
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

DROP POLICY IF EXISTS order_items_admin_all ON public.order_items;
CREATE POLICY order_items_admin_all
ON public.order_items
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

-- =====================================================
-- NOTA: acceso desde el bot de Telegram (n8n)
-- =====================================================
-- El bot de Telegram no va a autenticarse como un usuario admin de
-- Supabase Auth, así que estas policies (basadas en auth.uid()/profiles)
-- no le van a dar acceso. Para que n8n pueda insertar ventas hace falta
-- usar la service_role key de Supabase (que bypassea RLS) desde el nodo
-- HTTP/Supabase de n8n, manteniendo esa key fuera del cliente web. Esto
-- no requiere cambios en este archivo, solo es una aclaración para cuando
-- se conecte el bot.
