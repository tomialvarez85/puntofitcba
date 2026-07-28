"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import type { Category } from "@/types/database";

type ProductsFilterBarProps = {
  categories: Category[];
};

export default function ProductsFilterBar({ categories }: ProductsFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeCategory = searchParams.get("categoria") ?? "";
  const activeSearch = searchParams.get("buscar") ?? "";
  const [searchInput, setSearchInput] = useState(activeSearch);

  useEffect(() => {
    if (searchInput === (searchParams.get("buscar") ?? "")) {
      return;
    }

    const timeout = setTimeout(() => {
      updateParams({ buscar: searchInput || null });
    }, 400);

    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  function updateParams(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());

    Object.entries(next).forEach(([key, value]) => {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const hasActiveFilters = Boolean(activeCategory || activeSearch);

  const clearFilters = () => {
    setSearchInput("");
    router.replace(pathname, { scroll: false });
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 shadow-xl sm:flex-row sm:items-center">
      <div className="relative flex-1 sm:max-w-xs">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Buscar por nombre..."
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-2 pl-9 pr-3 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-brand-tint"
        />
      </div>

      <select
        value={activeCategory}
        onChange={(event) => updateParams({ categoria: event.target.value || null })}
        className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none sm:w-56"
      >
        <option value="">Todas las categorías</option>
        {categories.map((category) => (
          <option key={category.id} value={category.slug}>
            {category.name}
          </option>
        ))}
      </select>

      {hasActiveFilters ? (
        <button
          type="button"
          onClick={clearFilters}
          className="text-sm font-medium text-zinc-400 transition hover:text-brand-tint hover:underline sm:ml-auto"
        >
          Limpiar filtros
        </button>
      ) : null}
    </div>
  );
}
