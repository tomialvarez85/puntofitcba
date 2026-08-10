import { createClient } from "@/lib/supabase/server";
import type { Order, OrderSource, OrderStatus } from "@/types/database";

const ORDER_ITEMS_SELECT = `
  id,
  order_id,
  product_id,
  combo_id,
  flavor_id,
  item_name,
  quantity,
  unit_price,
  subtotal,
  product:products(id, name, slug, price, active),
  combo:combos(id, name, slug, price, active),
  flavor:product_flavors(id, name, active)
`;

export type GetOrdersFilters = {
  status?: OrderStatus;
  source?: OrderSource;
  from?: string;
  to?: string;
};

export async function getOrders(filters: GetOrdersFilters = {}): Promise<Order[]> {
  const supabase = await createClient();

  let query = supabase
    .from("orders")
    .select(
      `
        id,
        source,
        customer_name,
        customer_phone,
        status,
        total,
        notes,
        created_at,
        confirmed_at,
        paid_at,
        items:order_items(${ORDER_ITEMS_SELECT})
      `,
    )
    .order("created_at", { ascending: false });

  if (filters.status) {
    query = query.eq("status", filters.status);
  }

  if (filters.source) {
    query = query.eq("source", filters.source);
  }

  if (filters.from) {
    query = query.gte("created_at", filters.from);
  }

  if (filters.to) {
    query = query.lte("created_at", filters.to);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data as unknown as Order[]) ?? [];
}

export async function getOrderById(id: string): Promise<Order | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("orders")
    .select(
      `
        id,
        source,
        customer_name,
        customer_phone,
        status,
        total,
        notes,
        created_at,
        confirmed_at,
        paid_at,
        items:order_items(${ORDER_ITEMS_SELECT})
      `,
    )
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return null;
    }
    throw error;
  }

  return (data as unknown as Order | null) ?? null;
}
