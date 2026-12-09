import Image from "next/image";

export default function HeroBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Image
        src="/hero/FelicesFiestas.jpg"
        alt=""
        fill
        priority
        className="object-cover"
        sizes="100vw"
      />

      {/* Oscurece la imagen solo cuando el texto va encima (desde md) */}
      <div className="absolute inset-0 hidden bg-black/60 md:block" />
    </div>
  );
}
