export interface Category {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  stock: number;
  category_id: string | null;
  brand_id: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
  category?: Category | null;
  brand?: Brand | null;
  images?: ProductImage[];
  flavors?: ProductFlavor[];
}

export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  is_primary: boolean;
  sort_order: number;
}

export interface ProductFlavor {
  id: string;
  product_id: string;
  name: string;
  stock: number;
  active: boolean;
  created_at: string;
}

export interface ComboItemWithProduct {
  id: string;
  combo_id: string;
  product_id: string;
  quantity: number;
  allow_flavor_selection: boolean;
  product?: Product | null;
}

export interface Combo {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  image_url: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ComboWithItems extends Combo {
  items?: ComboItemWithProduct[];
  requiresFlavorSelection?: boolean;
}

export interface ComboItem {
  id: string;
  combo_id: string;
  product_id: string;
  quantity: number;
  allow_flavor_selection: boolean;
}

export interface Promotion {
  id: string;
  name: string;
  description: string | null;
  discount_type: "percentage" | "fixed_amount" | "2x1";
  discount_value: number | null;
  image_url: string | null;
  start_date: string;
  end_date: string;
  active: boolean;
  created_at: string;
}

export interface PromotionProduct {
  id: string;
  promotion_id: string;
  product_id: string | null;
  combo_id: string | null;
  product?: Product | null;
  combo?: Combo | null;
}

export interface PromotionWithLinks extends Promotion {
  links?: PromotionProduct[];
}

export interface PromotionTarget {
  id: string;
  name: string;
  type: "product" | "combo";
  price: number;
  active: boolean;
}

export interface Testimonial {
  id: string;
  customer_name: string;
  review_text: string;
  photo_url: string | null;
  display_order: number;
  active: boolean;
  created_at: string;
}

export type OrderSource = "web" | "telegram" | "presencial";

export type OrderStatus = "pending" | "confirmed" | "paid" | "cancelled";

export interface Order {
  id: string;
  source: OrderSource;
  customer_name: string | null;
  customer_phone: string | null;
  status: OrderStatus;
  total: number;
  notes: string | null;
  created_at: string;
  confirmed_at: string | null;
  paid_at: string | null;
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  combo_id: string | null;
  flavor_id: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  product?: Product | null;
  combo?: Combo | null;
  flavor?: ProductFlavor | null;
}

export type ExpenseType = "gasto" | "compra";

export type ExpenseSource = "telegram" | "web";

export interface Expense {
  id: string;
  type: ExpenseType;
  category: string | null;
  description: string;
  amount: number;
  source: ExpenseSource;
  created_at: string;
  items?: ExpenseItem[];
}

export interface ExpenseItem {
  id: string;
  expense_id: string;
  product_id: string | null;
  flavor_id: string | null;
  item_name: string;
  quantity: number;
  unit_cost: number | null;
  product?: Product | null;
  flavor?: ProductFlavor | null;
}
