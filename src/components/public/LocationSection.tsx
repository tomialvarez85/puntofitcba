import { MapPin, Truck } from "lucide-react";

const ADDRESS = "Av. Vélez Sarsfield 372, Córdoba, Argentina";
const MAP_QUERY = encodeURIComponent(ADDRESS);
const WHATSAPP_SHIPPING_MESSAGE = "Hola! Quiero consultar el costo de envío a mi zona.";

export default function LocationSection() {
  const phoneNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";
  const whatsappHref = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(WHATSAPP_SHIPPING_MESSAGE)}`;
  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${MAP_QUERY}`;
  const mapEmbedSrc = `https://www.google.com/maps?q=${MAP_QUERY}&output=embed`;

  return (
    <section className="bg-navy-light py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-12">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-brand-tint">
              <span className="h-px w-8 bg-brand-tint" aria-hidden="true" />
              Ubicación + envíos a todo el país
            </p>

            <h2 className="mt-4 text-3xl font-bold leading-tight text-white sm:text-4xl">
              Estamos en el centro de <span className="text-brand-tint">Córdoba.</span>
            </h2>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-300 sm:text-base">
              Vení a conocernos o pedí y te lo mandamos. Atención personalizada, asesoramiento real y los precios más
              competitivos de Córdoba.
            </p>

            <div className="mt-8 space-y-5">
              <div className="flex gap-3">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand-tint">
                  <MapPin size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Dirección</p>
                  <p className="mt-1 text-sm font-medium text-white">Av. Vélez Sarsfield 372 — Córdoba Capital</p>
                  <p className="mt-0.5 text-xs text-zinc-400">Punto de retiro frente al Patio Olmos</p>
                </div>
              </div>

              <div className="flex gap-3">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand-tint">
                  <Truck size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Envíos</p>
                  <p className="mt-1 text-sm text-zinc-300">
                    Despachamos por correo y moto a todo el país. Consultá costo por WhatsApp según tu CP.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-brand px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-brand-dark"
              >
                Consultar envío
              </a>
              <a
                href={directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-zinc-600 px-6 py-3 text-center text-sm font-semibold text-zinc-100 transition hover:bg-zinc-700"
              >
                Cómo llegar
              </a>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-zinc-700">
            <iframe
              src={mapEmbedSrc}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="Ubicación de Punto Fit CBA en el mapa"
              className="h-64 w-full sm:h-80 lg:h-[420px]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
