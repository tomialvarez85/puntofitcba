import Image from "next/image";

export default function HeroBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Relleno: la misma imagen desenfocada cubre el espacio sobrante */}
      <Image
        src="/hero/FelicesFiestas.jpg"
        alt=""
        fill
        priority
        className="scale-110 object-cover blur-xl"
        sizes="100vw"
      />

      {/* Imagen principal: se achica para verse completa en cualquier pantalla */}
      <Image
        src="/hero/FelicesFiestas.jpg"
        alt=""
        fill
        priority
        className="object-contain"
        sizes="100vw"
      />

      <div className="absolute inset-0 bg-black/60" />
    </div>
  );
}
