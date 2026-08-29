import { createClient } from "@/lib/supabase/server";
import type { Category } from "@/types/database";

function logSupabaseError(functionName: string, table: string, error: unknown, context?: Record<string, unknown>) {
  const err = error as { message?: string; code?: string; details?: string; hint?: string } | null;
  console.error(`[categories.ts] ${functionName} failed querying "${table}"`, {
    message: err?.message ?? String(error),
    code: err?.code ?? null,
    details: err?.details ?? null,
    hint: err?.hint ?? null,
    ...context,
  });
}

export async function getCategories(): Promise<Category[]> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase.from("categories").select("*").order("name", { ascending: true });

    if (error) {
      throw error;
    }

    return (data as Category[]) ?? [];
  } catch (error) {
    logSupabaseError("getCategories", "categories", error);
    return [];
  }
}

export async function getCategoryById(id: string): Promise<Category | null> {
  const supabase = await createClient();

  const { data, error } = await supabase.from("categories").select("*").eq("id", id).single();

  if (error) {
    if (error.code === "PGRST116") {
      return null;
    }
    throw error;
  }

  return (data as Category | null) ?? null;
}

export async function getCategoryProductCount(categoryId: string): Promise<number> {
  const supabase = await createClient();

  const { count, error } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", categoryId);

  if (error) {
    throw error;
  }

  return count ?? 0;
}
