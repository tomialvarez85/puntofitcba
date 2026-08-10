-- =====================================================================
-- MIGRACIÓN COMPLETA CONSOLIDADA v2 - puntofitcba (e-commerce de suplementos)
-- =====================================================================
-- Generado auditando TODO el estado actual (agosto 2026):
--   schema.sql + auth_schema.sql + brands_schema.sql + testimonials_schema.sql
--   + product_flavors_schema.sql + combo_flavor_selection.sql + orders_schema.sql
-- más las policies de Storage del bucket "products", que se crearon a mano
-- en el dashboard de Supabase y nunca quedaron guardadas en ningún archivo
-- (mismo caso ya detectado antes; reconstruidas acá siguiendo el mismo
-- criterio ya aplicado y confirmado para "brands" y "testimonials").
--
-- Pensado para correr UNA sola vez contra un proyecto Supabase nuevo/vacío,
-- pero es idempotente (usa IF NOT EXISTS / DROP POLICY IF EXISTS / DROP
-- TRIGGER IF EXISTS / ON CONFLICT DO NOTHING), así que también se puede
-- re-correr sin romper nada ni duplicar objetos.
--
-- Estandariza TODAS las políticas de escritura admin sobre el patrón más
-- nuevo (chequeo contra public.profiles), reemplazando el patrón viejo
-- basado en auth.jwt() ->> 'role' que existía en el schema.sql original.
--
-- INCLUYE las tablas "orders" / "order_items" (sección H), agregadas para
-- que un bot de Telegram con IA (vía n8n) pueda registrar ventas
-- presenciales o manuales. La sección H va DESPUÉS de la G (product_flavors)
-- y no inmediatamente después de profiles, porque order_items tiene FKs a
-- products, combos Y product_flavors, y esta última recién existe a partir
-- de la sección G. RLS de orders/order_items es solo-admin (sin lectura
-- pública): son datos de ventas reales, no catálogo. El checkout web NO
-- fue tocado; estas tablas por ahora no tienen UI ni Server Actions de
-- escritura, solo la estructura y lectura desde src/lib/data/orders.ts.
-- =====================================================================


-- =====================================================================
-- A. EXTENSIONES
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


-- =====================================================================
-- B. TABLAS BASE
-- =====================================================================

-- ---------------------------------------------------------------------
-- TABLA: categories
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.categories IS 'Categorías de productos del e-commerce.';
COMMENT ON COLUMN public.categories.id IS 'Identificador único de la categoría.';
COMMENT ON COLUMN public.categories.name IS 'Nombre visible de la categoría.';
COMMENT ON COLUMN public.categories.slug IS 'Slug único usado para URLs amigables.';
COMMENT ON COLUMN public.categories.created_at IS 'Fecha de creación de la categoría.';

-- ---------------------------------------------------------------------
-- TABLA: products
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    price NUMERIC NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0,
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.products IS 'Productos disponibles para la tienda.';
COMMENT ON COLUMN public.products.id IS 'Identificador único del producto.';
COMMENT ON COLUMN public.products.name IS 'Nombre del producto.';
COMMENT ON COLUMN public.products.slug IS 'Slug único usado para URLs amigables.';
COMMENT ON COLUMN public.products.description IS 'Descripción del producto.';
COMMENT ON COLUMN public.products.price IS 'Precio del producto.';
COMMENT ON COLUMN public.products.stock IS 'Stock disponible del producto.';
COMMENT ON COLUMN public.products.category_id IS 'Categoría asociada al producto.';
COMMENT ON COLUMN public.products.active IS 'Indica si el producto está activo para la venta.';
COMMENT ON COLUMN public.products.created_at IS 'Fecha de creación del producto.';
COMMENT ON COLUMN public.products.updated_at IS 'Fecha de última modificación del producto.';

-- ---------------------------------------------------------------------
-- TABLA: product_images
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INTEGER NOT NULL DEFAULT 0
);

COMMENT ON TABLE public.product_images IS 'Imágenes asociadas a los productos.';
COMMENT ON COLUMN public.product_images.id IS 'Identificador único de la imagen.';
COMMENT ON COLUMN public.product_images.product_id IS 'Producto asociado a la imagen.';
COMMENT ON COLUMN public.product_images.url IS 'URL pública de la imagen.';
COMMENT ON COLUMN public.product_images.is_primary IS 'Indica si la imagen es la principal del producto.';
COMMENT ON COLUMN public.product_images.sort_order IS 'Orden de visualización de las imágenes.';

-- ---------------------------------------------------------------------
-- TABLA: combos
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.combos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    price NUMERIC NOT NULL,
    image_url TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.combos IS 'Combos o paquetes de productos.';
COMMENT ON COLUMN public.combos.id IS 'Identificador único del combo.';
COMMENT ON COLUMN public.combos.name IS 'Nombre del combo.';
COMMENT ON COLUMN public.combos.slug IS 'Slug único usado para URLs amigables.';
COMMENT ON COLUMN public.combos.description IS 'Descripción del combo.';
COMMENT ON COLUMN public.combos.price IS 'Precio del combo.';
COMMENT ON COLUMN public.combos.image_url IS 'URL de la imagen del combo.';
COMMENT ON COLUMN public.combos.active IS 'Indica si el combo está activo para la venta.';
COMMENT ON COLUMN public.combos.created_at IS 'Fecha de creación del combo.';
COMMENT ON COLUMN public.combos.updated_at IS 'Fecha de última modificación del combo.';

-- ---------------------------------------------------------------------
-- TABLA: combo_items (incluye allow_flavor_selection)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.combo_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    combo_id UUID NOT NULL REFERENCES public.combos(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL DEFAULT 1,
    allow_flavor_selection BOOLEAN NOT NULL DEFAULT FALSE
);

ALTER TABLE public.combo_items
ADD COLUMN IF NOT EXISTS allow_flavor_selection BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON TABLE public.combo_items IS 'Productos incluidos dentro de cada combo.';
COMMENT ON COLUMN public.combo_items.id IS 'Identificador único del item del combo.';
COMMENT ON COLUMN public.combo_items.combo_id IS 'Combo al que pertenece el item.';
COMMENT ON COLUMN public.combo_items.product_id IS 'Producto incluido en el combo.';
COMMENT ON COLUMN public.combo_items.quantity IS 'Cantidad del producto en el combo.';
COMMENT ON COLUMN public.combo_items.allow_flavor_selection IS 'Si es true, el cliente puede elegir el sabor de este producto dentro de este combo (solo tiene efecto si el producto tiene sabores activos cargados).';

-- ---------------------------------------------------------------------
-- TABLA: promotions
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.promotions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed_amount', '2x1')),
    discount_value NUMERIC,
    image_url TEXT,
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.promotions IS 'Promociones vigentes o futuras del e-commerce.';
COMMENT ON COLUMN public.promotions.id IS 'Identificador único de la promoción.';
COMMENT ON COLUMN public.promotions.name IS 'Nombre de la promoción.';
COMMENT ON COLUMN public.promotions.description IS 'Descripción de la promoción.';
COMMENT ON COLUMN public.promotions.discount_type IS 'Tipo de descuento aplicado.';
COMMENT ON COLUMN public.promotions.discount_value IS 'Valor del descuento según el tipo.';
COMMENT ON COLUMN public.promotions.image_url IS 'URL de la imagen de la promoción.';
COMMENT ON COLUMN public.promotions.start_date IS 'Fecha de inicio de vigencia.';
COMMENT ON COLUMN public.promotions.end_date IS 'Fecha de fin de vigencia.';
COMMENT ON COLUMN public.promotions.active IS 'Indica si la promoción está activa.';
COMMENT ON COLUMN public.promotions.created_at IS 'Fecha de creación de la promoción.';

-- ---------------------------------------------------------------------
-- TABLA: promotion_products
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.promotion_products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    promotion_id UUID NOT NULL REFERENCES public.promotions(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    combo_id UUID REFERENCES public.combos(id) ON DELETE CASCADE,
    CHECK (product_id IS NOT NULL OR combo_id IS NOT NULL)
);

COMMENT ON TABLE public.promotion_products IS 'Vinculación de promociones con productos o combos.';
COMMENT ON COLUMN public.promotion_products.id IS 'Identificador único del vínculo.';
COMMENT ON COLUMN public.promotion_products.promotion_id IS 'Promoción asociada.';
COMMENT ON COLUMN public.promotion_products.product_id IS 'Producto incluido en la promoción, si aplica.';
COMMENT ON COLUMN public.promotion_products.combo_id IS 'Combo incluido en la promoción, si aplica.';


-- =====================================================================
-- C. ÍNDICES, TRIGGERS, RLS Y POLÍTICAS DE LECTURA PÚBLICA
-- =====================================================================

-- Índices
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products(slug);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_combos_slug ON public.combos(slug);
CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);
CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON public.product_images(product_id);
CREATE INDEX IF NOT EXISTS idx_combo_items_combo_id ON public.combo_items(combo_id);
CREATE INDEX IF NOT EXISTS idx_combo_items_product_id ON public.combo_items(product_id);
CREATE INDEX IF NOT EXISTS idx_promotion_products_promotion_id ON public.promotion_products(promotion_id);
CREATE INDEX IF NOT EXISTS idx_promotion_products_product_id ON public.promotion_products(product_id);
CREATE INDEX IF NOT EXISTS idx_promotion_products_combo_id ON public.promotion_products(combo_id);

-- Trigger updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_set_updated_at ON public.products;
CREATE TRIGGER trg_products_set_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_combos_set_updated_at ON public.combos;
CREATE TRIGGER trg_combos_set_updated_at
BEFORE UPDATE ON public.combos
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- RLS
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.combos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.combo_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotion_products ENABLE ROW LEVEL SECURITY;

-- Lectura pública
DROP POLICY IF EXISTS categories_select_public ON public.categories;
CREATE POLICY categories_select_public
ON public.categories
FOR SELECT
USING (true);

DROP POLICY IF EXISTS products_select_public ON public.products;
CREATE POLICY products_select_public
ON public.products
FOR SELECT
USING (active = true);

DROP POLICY IF EXISTS product_images_select_public ON public.product_images;
CREATE POLICY product_images_select_public
ON public.product_images
FOR SELECT
USING (true);

DROP POLICY IF EXISTS combos_select_public ON public.combos;
CREATE POLICY combos_select_public
ON public.combos
FOR SELECT
USING (active = true);

DROP POLICY IF EXISTS combo_items_select_public ON public.combo_items;
CREATE POLICY combo_items_select_public
ON public.combo_items
FOR SELECT
USING (true);

DROP POLICY IF EXISTS promotions_select_public ON public.promotions;
CREATE POLICY promotions_select_public
ON public.promotions
FOR SELECT
USING (
    active = true
    AND start_date <= NOW()
    AND end_date >= NOW()
);

DROP POLICY IF EXISTS promotion_products_select_public ON public.promotion_products;
CREATE POLICY promotion_products_select_public
ON public.promotion_products
FOR SELECT
USING (true);


-- =====================================================================
-- D. TABLA profiles + TRIGGER DE ALTA DE USUARIO + POLÍTICAS ADMIN
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'customer')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS 'Perfiles de usuario para controlar roles del panel administrativo.';
COMMENT ON COLUMN public.profiles.id IS 'ID del usuario autenticado, vinculado a auth.users.';
COMMENT ON COLUMN public.profiles.email IS 'Correo electrónico del usuario.';
COMMENT ON COLUMN public.profiles.role IS 'Rol del usuario dentro del sistema.';
COMMENT ON COLUMN public.profiles.created_at IS 'Fecha de creación del perfil.';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, role)
    VALUES (NEW.id, NEW.email, 'customer');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
ON public.profiles
FOR SELECT
USING (id = auth.uid());

-- No se crean políticas de insert/update/delete para que el cliente no
-- pueda modificar perfiles directamente.

-- Políticas de escritura admin (patrón actualizado vía public.profiles,
-- reemplaza al patrón viejo basado en auth.jwt() ->> 'role' de schema.sql)
DROP POLICY IF EXISTS categories_write_admin ON public.categories;
CREATE POLICY categories_write_admin
ON public.categories
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS products_write_admin ON public.products;
CREATE POLICY products_write_admin
ON public.products
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS product_images_write_admin ON public.product_images;
CREATE POLICY product_images_write_admin
ON public.product_images
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS combos_write_admin ON public.combos;
CREATE POLICY combos_write_admin
ON public.combos
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS combo_items_write_admin ON public.combo_items;
CREATE POLICY combo_items_write_admin
ON public.combo_items
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS promotions_write_admin ON public.promotions;
CREATE POLICY promotions_write_admin
ON public.promotions
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS promotion_products_write_admin ON public.promotion_products;
CREATE POLICY promotion_products_write_admin
ON public.promotion_products
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);


-- =====================================================================
-- E. TABLA brands + products.brand_id
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.brands (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    logo_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.brands IS 'Marcas de los productos del e-commerce.';
COMMENT ON COLUMN public.brands.id IS 'Identificador único de la marca.';
COMMENT ON COLUMN public.brands.name IS 'Nombre visible de la marca.';
COMMENT ON COLUMN public.brands.slug IS 'Slug único usado para URLs amigables.';
COMMENT ON COLUMN public.brands.logo_url IS 'URL pública del logo de la marca.';
COMMENT ON COLUMN public.brands.created_at IS 'Fecha de creación de la marca.';

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.products.brand_id IS 'Marca asociada al producto.';

CREATE INDEX IF NOT EXISTS idx_brands_slug ON public.brands(slug);
CREATE INDEX IF NOT EXISTS idx_products_brand_id ON public.products(brand_id);

ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS brands_select_public ON public.brands;
CREATE POLICY brands_select_public
ON public.brands
FOR SELECT
USING (true);

DROP POLICY IF EXISTS brands_write_admin ON public.brands;
CREATE POLICY brands_write_admin
ON public.brands
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);


-- =====================================================================
-- F. TABLA testimonials
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.testimonials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_name TEXT NOT NULL,
    review_text TEXT NOT NULL,
    photo_url TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.testimonials IS 'Testimonios/reseñas de clientes para el storefront.';
COMMENT ON COLUMN public.testimonials.id IS 'Identificador único del testimonio.';
COMMENT ON COLUMN public.testimonials.customer_name IS 'Nombre del cliente que dejó la reseña.';
COMMENT ON COLUMN public.testimonials.review_text IS 'Texto de la reseña.';
COMMENT ON COLUMN public.testimonials.photo_url IS 'URL pública de la foto del cliente, si tiene.';
COMMENT ON COLUMN public.testimonials.display_order IS 'Orden manual de aparición (menor = primero).';
COMMENT ON COLUMN public.testimonials.active IS 'Indica si el testimonio se muestra públicamente.';
COMMENT ON COLUMN public.testimonials.created_at IS 'Fecha de creación del testimonio.';

CREATE INDEX IF NOT EXISTS idx_testimonials_display_order ON public.testimonials(display_order);

ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS testimonials_select_public ON public.testimonials;
CREATE POLICY testimonials_select_public
ON public.testimonials
FOR SELECT
USING (active = true);

DROP POLICY IF EXISTS testimonials_write_admin ON public.testimonials;
CREATE POLICY testimonials_write_admin
ON public.testimonials
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);


-- =====================================================================
-- G. TABLA product_flavors
-- =====================================================================

-- Opcional: si un producto no tiene filas acá, se comporta igual que hoy y
-- usa su stock general (products.stock). Si tiene filas, cada sabor maneja
-- su propio stock.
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

CREATE INDEX IF NOT EXISTS idx_product_flavors_product_id ON public.product_flavors(product_id);

ALTER TABLE public.product_flavors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS product_flavors_select_public ON public.product_flavors;
CREATE POLICY product_flavors_select_public
ON public.product_flavors
FOR SELECT
USING (active = true);

DROP POLICY IF EXISTS product_flavors_write_admin ON public.product_flavors;
CREATE POLICY product_flavors_write_admin
ON public.product_flavors
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);


-- =====================================================================
-- H. TABLAS orders / order_items (orders_schema.sql)
-- =====================================================================
-- Registra ventas reales del negocio (web, telegram o presencial). Pensado
-- para que un bot de Telegram con IA (vía n8n) cargue ventas presenciales
-- o manuales; el panel web y el checkout todavía no escriben acá.
--
-- Va después de profiles (para las policies admin) y después de
-- product_flavors (sección G), porque order_items tiene foreign keys a
-- products, combos Y product_flavors.

-- ---------------------------------------------------------------------
-- TABLA: orders
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- TABLA: order_items
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- ÍNDICES
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at);

-- ---------------------------------------------------------------------
-- RLS: solo admin (sin lectura pública, a diferencia del resto del catálogo)
-- ---------------------------------------------------------------------
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS orders_admin_all ON public.orders;
CREATE POLICY orders_admin_all
ON public.orders
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS order_items_admin_all ON public.order_items;
CREATE POLICY order_items_admin_all
ON public.order_items
FOR ALL
USING (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

-- NOTA: el bot de Telegram (n8n) no se autentica como usuario admin de
-- Supabase Auth, así que estas policies (basadas en auth.uid()/profiles)
-- no le dan acceso. Para que n8n pueda insertar ventas hace falta usar la
-- service_role key de Supabase (que bypassea RLS) desde el nodo HTTP/
-- Supabase de n8n, manteniendo esa key fuera del cliente web.


-- =====================================================================
-- I. STORAGE: BUCKETS Y POLÍTICAS
-- =====================================================================
-- Buckets usados actualmente por el código (src/lib/supabase/storage.ts):
-- "products", "brands", "testimonials". No se encontró ningún otro bucket
-- referenciado en el código.
--
-- Todas las políticas siguen el mismo criterio: lectura pública, escritura
-- (INSERT/UPDATE/DELETE) solo para usuarios autenticados con role = 'admin'
-- en public.profiles.

-- ---------------------------------------------------------------------
-- Bucket: products
-- Las policies de este bucket se habían creado a mano en el SQL Editor /
-- dashboard de Supabase y nunca quedaron guardadas en ningún archivo del
-- repo. Lo de abajo es una RECONSTRUCCIÓN siguiendo el mismo patrón ya
-- aplicado y confirmado para "brands" y "testimonials". Puede haber
-- configuraciones adicionales a nivel bucket (límite de tamaño de
-- archivo, MIME types permitidos) que se hayan seteado a mano en el
-- dashboard original y que este INSERT no reproduce. Ver resumen final.
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('products', 'products', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS products_storage_select_public ON storage.objects;
CREATE POLICY products_storage_select_public
ON storage.objects
FOR SELECT
USING (bucket_id = 'products');

DROP POLICY IF EXISTS products_storage_insert_admin ON storage.objects;
CREATE POLICY products_storage_insert_admin
ON storage.objects
FOR INSERT
WITH CHECK (
    bucket_id = 'products'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS products_storage_update_admin ON storage.objects;
CREATE POLICY products_storage_update_admin
ON storage.objects
FOR UPDATE
USING (
    bucket_id = 'products'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    bucket_id = 'products'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS products_storage_delete_admin ON storage.objects;
CREATE POLICY products_storage_delete_admin
ON storage.objects
FOR DELETE
USING (
    bucket_id = 'products'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

-- ---------------------------------------------------------------------
-- Bucket: brands
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('brands', 'brands', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS brands_storage_select_public ON storage.objects;
CREATE POLICY brands_storage_select_public
ON storage.objects
FOR SELECT
USING (bucket_id = 'brands');

DROP POLICY IF EXISTS brands_storage_insert_admin ON storage.objects;
CREATE POLICY brands_storage_insert_admin
ON storage.objects
FOR INSERT
WITH CHECK (
    bucket_id = 'brands'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS brands_storage_update_admin ON storage.objects;
CREATE POLICY brands_storage_update_admin
ON storage.objects
FOR UPDATE
USING (
    bucket_id = 'brands'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    bucket_id = 'brands'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS brands_storage_delete_admin ON storage.objects;
CREATE POLICY brands_storage_delete_admin
ON storage.objects
FOR DELETE
USING (
    bucket_id = 'brands'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

-- ---------------------------------------------------------------------
-- Bucket: testimonials
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('testimonials', 'testimonials', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS testimonials_storage_select_public ON storage.objects;
CREATE POLICY testimonials_storage_select_public
ON storage.objects
FOR SELECT
USING (bucket_id = 'testimonials');

DROP POLICY IF EXISTS testimonials_storage_insert_admin ON storage.objects;
CREATE POLICY testimonials_storage_insert_admin
ON storage.objects
FOR INSERT
WITH CHECK (
    bucket_id = 'testimonials'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS testimonials_storage_update_admin ON storage.objects;
CREATE POLICY testimonials_storage_update_admin
ON storage.objects
FOR UPDATE
USING (
    bucket_id = 'testimonials'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
)
WITH CHECK (
    bucket_id = 'testimonials'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

DROP POLICY IF EXISTS testimonials_storage_delete_admin ON storage.objects;
CREATE POLICY testimonials_storage_delete_admin
ON storage.objects
FOR DELETE
USING (
    bucket_id = 'testimonials'
    AND auth.role() = 'authenticated'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

-- =====================================================================
-- FIN DE LA MIGRACIÓN
-- =====================================================================
