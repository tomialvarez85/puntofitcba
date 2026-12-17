"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, CreditCard, Lock, ShoppingCart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { slugify } from "@/lib/utils/slug";
import type { Category } from "@/types/database";

// Categoría de temporada: se crea desde el admin con este mismo nombre
const CHRISTMAS_CATEGORY_NAME = "Navidad puntofitcba";
const CHRISTMAS_CATEGORY_SLUG = slugify(CHRISTMAS_CATEGORY_NAME);

const navItems = [
  { label: "Combos", href: "/combos" },
  { label: "Proteína + Creatina", href: `/combos?tag=${slugify("Proteína + Creatina")}` },
  { label: "Promociones", href: "/promociones" },
];

type SiteHeaderProps = {
  categories: Category[];
};

export default function SiteHeader({ categories }: SiteHeaderProps) {
  const { totalItems, openCart } = useCart();
  const [isProductsOpen, setIsProductsOpen] = useState(false);
  const productsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (productsMenuRef.current && !productsMenuRef.current.contains(event.target as Node)) {
        setIsProductsOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsProductsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-700 bg-background text-zinc-100">
      {/* Barra de anuncio: queda fija con el header en todas las páginas */}
      <div className="flex items-center justify-center gap-2 bg-accent px-4 py-1.5 text-center text-xs font-extrabold uppercase tracking-wide text-black sm:text-sm">
        <CreditCard size={16} aria-hidden="true" className="flex-shrink-0" />
        <span>Ahora 3 cuotas sin interés</span>
      </div>

      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 leading-none">
          <Image src="/logo-icon.png" alt="Punto Fit CBA" width={40} height={40} className="h-10 w-10" priority />
          <span className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-accent">PUNTOFITCBA</span>
            <span className="text-[10px] font-medium uppercase tracking-[0.3em] text-zinc-400">Suplementos</span>
          </span>
        </Link>

        <nav className="order-3 flex w-full flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-zinc-300 sm:order-none sm:w-auto sm:flex-nowrap sm:gap-x-6">
          <Link
            href={`/productos?categoria=${CHRISTMAS_CATEGORY_SLUG}`}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-amber-400 bg-gradient-to-b from-red-600 to-red-800 px-3 py-1 font-bold text-white shadow-md shadow-red-900/40 transition hover:brightness-110"
          >
            <span aria-hidden="true">🎄</span>
            {CHRISTMAS_CATEGORY_NAME}
          </Link>

          <div ref={productsMenuRef} className="group relative">
            <div className="flex items-center gap-1">
              <Link href="/productos" className="whitespace-nowrap transition hover:text-accent">
                Productos
              </Link>
              <button
                type="button"
                onClick={() => setIsProductsOpen((open) => !open)}
                aria-expanded={isProductsOpen}
                aria-haspopup="true"
                aria-label="Mostrar categorías de productos"
                className="flex-shrink-0 text-zinc-400 transition hover:text-accent"
              >
                <ChevronDown
                  size={14}
                  className={`transition-transform duration-150 ${isProductsOpen ? "rotate-180" : ""}`}
                />
              </button>
            </div>

            <div
              role="menu"
              className={`absolute left-0 top-full z-50 mt-2 max-h-[70vh] w-56 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-zinc-700 bg-surface py-2 shadow-lg transition duration-150 ease-out ${
                isProductsOpen
                  ? "visible translate-y-0 opacity-100"
                  : "invisible -translate-y-1 opacity-0 sm:group-hover:visible sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
              }`}
            >
              <Link
                href="/productos"
                role="menuitem"
                onClick={() => setIsProductsOpen(false)}
                className="block whitespace-nowrap px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 hover:text-accent"
              >
                Ver todos los productos
              </Link>

              {categories.length > 0 ? (
                <>
                  <div className="my-1 border-t border-zinc-700" />
                  {categories.map((category) => (
                    <Link
                      key={category.id}
                      href={`/productos?categoria=${category.slug}`}
                      role="menuitem"
                      onClick={() => setIsProductsOpen(false)}
                      className="block whitespace-nowrap px-4 py-2 text-sm text-zinc-300 transition hover:bg-zinc-700 hover:text-accent"
                    >
                      {category.name}
                    </Link>
                  ))}
                </>
              ) : null}
            </div>
          </div>

          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="whitespace-nowrap transition hover:text-accent">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex flex-shrink-0 items-center gap-1">
          <Link
            href="/admin/login"
            aria-label="Acceso administrador"
            title="Acceso administrador"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-700 hover:text-zinc-300"
          >
            <Lock size={16} />
          </Link>

          <button
            type="button"
            onClick={openCart}
            aria-label={`Carrito de compras, ${totalItems} producto${totalItems === 1 ? "" : "s"}`}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-600 text-zinc-300 transition hover:bg-zinc-700"
          >
            <ShoppingCart size={18} />
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-black">
              {totalItems}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
