import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { CTASection } from "@/components/sections/cta-section";
import { fechaLarga, getNoticias } from "@/lib/noticias";

const BASE_URL = "https://www.deltakilo.com.mx";

export const metadata: Metadata = {
  title: "AK Bot Noticias",
  description:
    "Cambios en pagos con tarjeta, plataformas de cobro, regulación y tecnología que afectan a comercios y pymes en México, explicados en claro y con la fuente oficial.",
  alternates: { canonical: "/noticias" },
  openGraph: {
    title: "AK Bot Noticias | Delta Kilo Soluciones",
    description: "Lo que cambia para tu negocio en México: qué pasó, a quién le afecta, desde cuándo aplica y qué revisar.",
    url: "/noticias",
    siteName: "Delta Kilo Soluciones",
    locale: "es_MX",
    type: "website",
  },
};

export default function NoticiasPage() {
  const noticias = getNoticias();
  const [principal, ...resto] = noticias;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: BASE_URL },
      { "@type": "ListItem", position: 2, name: "Noticias", item: `${BASE_URL}/noticias` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />

      <section className="relative bg-[#080808] pt-32 sm:pt-40 pb-10 sm:pb-14 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(13,207,207,0.12),transparent_70%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 text-center">
          <p className="eyebrow text-[#0dcfcf] mb-4">AK Bot Noticias</p>
          <h1 className="text-heading gradient-text mb-5">Lo que cambia para tu negocio, explicado en claro.</h1>
          <p className="text-white/45 max-w-2xl mx-auto text-base leading-relaxed">
            Pagos con tarjeta, plataformas de cobro, regulación y tecnología para comercios y pymes en México. Cada nota
            responde qué pasó, a quién le afecta, desde cuándo aplica y qué puedes revisar, siempre con la fuente oficial.
          </p>
        </div>
      </section>

      <section className="relative bg-[#0a0a0a] py-14 sm:py-20">
        <div className="divider-line absolute top-0 left-0 right-0" />
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          {!principal && <p className="text-center text-white/45">Muy pronto, las primeras noticias.</p>}

          {principal && (
            <Link
              href={`/noticias/${principal.slug}`}
              className="group grid md:grid-cols-2 gap-6 md:gap-10 items-center rounded-3xl border border-white/10 bg-white/[0.02] p-4 sm:p-6
                         hover:border-[#0dcfcf]/40 transition-colors"
            >
              <div className="relative aspect-[16/9] overflow-hidden rounded-2xl">
                <Image src={principal.portada.src} alt={principal.portada.alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover group-hover:scale-[1.02] transition-transform duration-500" priority />
              </div>
              <div>
                <p className="eyebrow text-[#0dcfcf] mb-3">
                  {principal.categoria} · {fechaLarga(principal.fecha)}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 leading-tight">{principal.titulo}</h2>
                <p className="text-white/50 text-sm sm:text-base leading-relaxed">{principal.resumen}</p>
                <p className="mt-5 text-sm font-semibold text-[#0dcfcf]">Leer la nota →</p>
              </div>
            </Link>
          )}

          {resto.length > 0 && (
            <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {resto.map((n) => (
                <Link
                  key={n.slug}
                  href={`/noticias/${n.slug}`}
                  className="group rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden hover:border-[#0dcfcf]/40 transition-colors"
                >
                  <div className="relative aspect-[16/9]">
                    <Image src={n.portada.src} alt={n.portada.alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                  </div>
                  <div className="p-5">
                    <p className="eyebrow text-[#0dcfcf] mb-2">{fechaLarga(n.fecha)}</p>
                    <h3 className="text-lg font-bold text-white leading-snug mb-2">{n.titulo}</h3>
                    <p className="text-white/45 text-sm leading-relaxed line-clamp-3">{n.resumen}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <CTASection
        eyebrow="¿Tu negocio necesita adaptarse?"
        headline="Te ayudamos a ordenar cobros, clientes y seguimiento."
        subtext="Si un cambio te obliga a ajustar cómo vendes o cobras, platiquemos: te proponemos un sistema que funcione para tu negocio."
        primaryLabel="Hablar por WhatsApp"
        primaryHref="https://wa.me/5215663864984?text=Hola,%20leí%20AK%20Bot%20Noticias%20y%20quiero%20platicar%20sobre%20mi%20negocio"
        secondaryLabel="Ver servicios"
        secondaryHref="/servicios"
      />
    </>
  );
}
