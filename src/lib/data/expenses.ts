import { createClient } from "@/lib/supabase/server";
import type { Expense, ExpenseSource, ExpenseType } from "@/types/database";

const EXPENSE_ITEMS_SELECT = `
  id,
  expense_id,
  product_id,
  flavor_id,
  item_name,
  quantity,
  unit_cost,
  product:products(id, name, slug, price, active),
  flavor:product_flavors(id, name, active)
`;

export type GetExpensesFilters = {
  type?: ExpenseType;
  source?: ExpenseSource;
  category?: string;
  from?: string;
  to?: string;
};

export async function getExpenses(filters: GetExpensesFilters = {}): Promise<Expense[]> {
  const supabase = await createClient();

  let query = supabase
    .from("expenses")
    .select(
      `
        id,
        type,
        category,
        description,
        amount,
        source,
        created_at,
        items:expense_items(${EXPENSE_ITEMS_SELECT})
      `,
    )
    .order("created_at", { ascending: false });

  if (filters.type) {
    query = query.eq("type", filters.type);
  }

  if (filters.source) {
    query = query.eq("source", filters.source);
  }

  if (filters.category) {
    query = query.eq("category", filters.category);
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

  return (data as unknown as Expense[]) ?? [];
}

export async function getExpenseById(id: string): Promise<Expense | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("expenses")
    .select(
      `
        id,
        type,
        category,
        description,
        amount,
        source,
        created_at,
        items:expense_items(${EXPENSE_ITEMS_SELECT})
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

  return (data as unknown as Expense | null) ?? null;
}
