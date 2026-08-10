-- Esquema de gastos y compras de mercadería (expenses) para el e-commerce
-- Correr en el SQL Editor de Supabase después de schema.sql, auth_schema.sql
-- y product_flavors_schema.sql (expense_items referencia products y
-- product_flavors).
--
-- Mismo patrón que orders_schema.sql: pensado para que un bot de Telegram
-- con IA (vía n8n) registre gastos y compras de mercadería. Por ahora es
-- solo la estructura de datos: no hay UI ni Server Actions de creación
-- todavía, y no toca nada del checkout web ni de orders/order_items.

-- =====================================================
-- TABLA: expenses
-- =====================================================
CREATE TABLE IF NOT EXISTS public.expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type TEXT NOT NULL CHECK (type IN ('gasto', 'compra')),
    category TEXT,
    description TEXT NOT NULL,
    amount NUMERIC NOT NULL,
    source TEXT NOT NULL DEFAULT 'telegram' CHECK (source IN ('telegram', 'web')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.expenses IS 'Gastos y compras de mercadería del negocio.';
COMMENT ON COLUMN public.expenses.id IS 'Identificador único del gasto/compra.';
COMMENT ON COLUMN public.expenses.type IS 'Tipo de registro: gasto (sin reposición de stock) o compra (repone stock, ver expense_items).';
COMMENT ON COLUMN public.expenses.category IS 'Categoría del gasto (ej. alquiler, flete, servicios, mercadería, otro).';
COMMENT ON COLUMN public.expenses.description IS 'Descripción del gasto o compra.';
COMMENT ON COLUMN public.expenses.amount IS 'Monto total del gasto o compra.';
COMMENT ON COLUMN public.expenses.source IS 'Origen del registro: telegram o web.';
COMMENT ON COLUMN public.expenses.created_at IS 'Fecha de creación del registro.';

-- =====================================================
-- TABLA: expense_items
-- =====================================================
-- Solo aplica para expenses.type = 'compra', donde se repone stock de
-- productos/sabores específicos. Para expenses.type = 'gasto' no hay items.
CREATE TABLE IF NOT EXISTS public.expense_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    expense_id UUID NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id),
    flavor_id UUID REFERENCES public.product_flavors(id),
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_cost NUMERIC
);

COMMENT ON TABLE public.expense_items IS 'Items de mercadería repuestos en una compra (expenses.type = ''compra'').';
COMMENT ON COLUMN public.expense_items.id IS 'Identificador único del item.';
COMMENT ON COLUMN public.expense_items.expense_id IS 'Gasto/compra al que pertenece el item.';
COMMENT ON COLUMN public.expense_items.product_id IS 'Producto repuesto, si aplica.';
COMMENT ON COLUMN public.expense_items.flavor_id IS 'Sabor repuesto, si aplica.';
COMMENT ON COLUMN public.expense_items.item_name IS 'Nombre del item al momento de la compra (snapshot, no depende de products).';
COMMENT ON COLUMN public.expense_items.quantity IS 'Cantidad repuesta.';
COMMENT ON COLUMN public.expense_items.unit_cost IS 'Costo unitario, si se conoce.';

-- =====================================================
-- ÍNDICES
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_expense_items_expense_id ON public.expense_items(expense_id);
CREATE INDEX IF NOT EXISTS idx_expense_items_product_id ON public.expense_items(product_id);
CREATE INDEX IF NOT EXISTS idx_expenses_created_at ON public.expenses(created_at);

-- =====================================================
-- RLS (ROW LEVEL SECURITY)
-- =====================================================
-- Mismo patrón que orders/order_items: son datos financieros del negocio,
-- sin lectura pública. Solo usuarios autenticados con role = 'admin' en
-- public.profiles pueden leer o escribir.
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS expenses_admin_all ON public.expenses;
CREATE POLICY expenses_admin_all
ON public.expenses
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

DROP POLICY IF EXISTS expense_items_admin_all ON public.expense_items;
CREATE POLICY expense_items_admin_all
ON public.expense_items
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
-- Igual que con orders/order_items: el bot de Telegram no se autentica
-- como un usuario admin de Supabase Auth, así que estas policies (basadas
-- en auth.uid()/profiles) no le dan acceso. Para que n8n pueda insertar
-- gastos/compras hace falta usar la service_role key de Supabase (que
-- bypassea RLS) desde el nodo HTTP/Supabase de n8n, manteniendo esa key
-- fuera del cliente web.
