import Image from "next/image";

export default function HeroBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Ocupa todo el ancho; si sobra alto, se recorta desde abajo para que se vea "Felices Fiestas" */}
      <Image
        src="/hero/FelicesFiestas.jpg"
        alt=""
        fill
        priority
        className="object-cover object-top"
        sizes="100vw"
      />

      <div className="absolute inset-0 bg-black/60" />
    </div>
  );
}
