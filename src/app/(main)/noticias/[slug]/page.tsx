import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ExternalLink, FileText, ListChecks, Users } from "lucide-react";

import { CTASection } from "@/components/sections/cta-section";
import { fechaLarga, getNoticia, getNoticias } from "@/lib/noticias";

const BASE_URL = "https://www.deltakilo.com.mx";

export function generateStaticParams() {
  return getNoticias().map((n) => ({ slug: n.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const n = getNoticia((await params).slug);
  if (!n) return {};
  return {
    title: n.titulo,
    description: n.resumen,
    alternates: { canonical: `/noticias/${n.slug}` },
    openGraph: {
      title: `${n.titulo} | AK Bot Noticias`,
      description: n.resumen,
      url: `/noticias/${n.slug}`,
      siteName: "Delta Kilo Soluciones",
      locale: "es_MX",
      type: "article",
      publishedTime: n.fecha,
      images: [{ url: `${BASE_URL}${n.portada.src}`, alt: n.portada.alt }],
    },
  };
}

export default async function NoticiaPage({ params }: { params: Promise<{ slug: string }> }) {
  const n = getNoticia((await params).slug);
  if (!n) notFound();

  const preguntas = [
    { icon: FileText, titulo: "Qué pasó", texto: n.preguntas.quePaso },
    { icon: Users, titulo: "A quién le afecta", texto: n.preguntas.aQuienAfecta },
    { icon: CalendarDays, titulo: "Desde cuándo aplica", texto: n.preguntas.desdeCuando },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: n.titulo,
    description: n.resumen,
    datePublished: n.fecha,
    image: [`${BASE_URL}${n.portada.src}`],
    author: { "@type": "Organization", name: "Delta Kilo Soluciones", url: BASE_URL },
    publisher: { "@type": "Organization", name: "Delta Kilo Soluciones", logo: { "@type": "ImageObject", url: `${BASE_URL}/logo-dk.png` } },
    mainEntityOfPage: `${BASE_URL}/noticias/${n.slug}`,
    isBasedOn: n.fuentes.map((f) => f.url),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <article className="bg-[#080808]">
        {/* Encabezado */}
        <header className="relative pt-32 sm:pt-40 pb-8 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(13,207,207,0.12),transparent_70%)] pointer-events-none" />
          <div className="relative max-w-3xl mx-auto px-6 sm:px-8">
            <nav aria-label="Ruta" className="mb-6 text-xs text-white/40">
              <Link href="/noticias" className="hover:text-white transition-colors">AK Bot Noticias</Link>
              <span className="mx-2">/</span>
              <span className="text-white/60">{n.categoria}</span>
            </nav>
            <p className="eyebrow text-[#0dcfcf] mb-4">
              <time dateTime={n.fecha}>{fechaLarga(n.fecha)}</time>
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold text-white leading-[1.1] tracking-tight mb-5">{n.titulo}</h1>
            <p className="text-white/55 text-base sm:text-lg leading-relaxed">{n.resumen}</p>
            <a
              href="#fuentes"
              className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#0dcfcf]/30 bg-[#0dcfcf]/[0.06] px-4 py-2 text-xs sm:text-sm text-white/80 hover:border-[#0dcfcf]/60 hover:text-white transition-colors"
            >
              {n.fuentes.length > 1 ? `Ver las ${n.fuentes.length} fuentes oficiales` : "Ver la fuente oficial"}
              <ExternalLink className="h-3.5 w-3.5 text-[#0dcfcf]" aria-hidden />
            </a>
          </div>
        </header>

        {/* Portada */}
        <figure className="max-w-4xl mx-auto px-6 sm:px-8">
          <div className="relative aspect-[16/9] overflow-hidden rounded-2xl sm:rounded-3xl border border-white/10">
            <Image src={n.portada.src} alt={n.portada.alt} fill priority sizes="(min-width: 896px) 896px, 100vw" className="object-cover" />
          </div>
          {n.portada.credito && <figcaption className="mt-2 text-[11px] text-white/30">{n.portada.credito}</figcaption>}
        </figure>

        {/* Las 4 preguntas */}
        <section aria-labelledby="lo-esencial" className="max-w-3xl mx-auto px-6 sm:px-8 pt-12">
          <h2 id="lo-esencial" className="eyebrow text-[#0dcfcf] mb-5">Lo esencial</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {preguntas.map(({ icon: Icon, titulo, texto }) => (
              <div key={titulo} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center gap-2 mb-2">
                  <Icon className="h-4 w-4 text-[#0dcfcf]" aria-hidden />
                  <h3 className="text-sm font-bold text-white">{titulo}</h3>
                </div>
                <p className="text-sm text-white/60 leading-relaxed">{texto}</p>
              </div>
            ))}
            <div className="rounded-2xl border border-[#0dcfcf]/30 bg-[#0dcfcf]/[0.05] p-5 sm:col-span-2">
              <div className="flex items-center gap-2 mb-2">
                <ListChecks className="h-4 w-4 text-[#0dcfcf]" aria-hidden />
                <h3 className="text-sm font-bold text-white">Qué puede revisar tu negocio</h3>
              </div>
              <ul className="space-y-1.5 text-sm text-white/70 leading-relaxed">
                {n.preguntas.queRevisar.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span className="text-[#0dcfcf]">✓</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Explicación práctica + video */}
        <section className="max-w-3xl mx-auto px-6 sm:px-8 py-12">
          {n.video && (
            <aside className="mb-10 flex flex-col sm:flex-row gap-5 items-center rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5">
              <video
                src={n.video.src}
                poster={n.video.poster}
                controls
                playsInline
                preload="none"
                className="w-[220px] aspect-[9/16] rounded-xl bg-black shrink-0"
              />
              <div className="text-center sm:text-left">
                <p className="eyebrow text-[#0dcfcf] mb-2">En video</p>
                <p className="text-white font-semibold mb-1">AK Bot te lo explica en menos de un minuto.</p>
                <p className="text-white/45 text-sm">Las mismas láminas, con la fuente oficial al final.</p>
              </div>
            </aside>
          )}
          <h2 className="text-2xl font-bold text-white mb-4">Explicación práctica</h2>
          <div className="noticia-prose" dangerouslySetInnerHTML={{ __html: n.html }} />

          <div id="fuentes" className="mt-12 scroll-mt-24 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
            <p className="eyebrow text-[#0dcfcf] mb-3">{n.fuentes.length > 1 ? "Fuentes oficiales" : "Fuente oficial"}</p>
            <ul className="space-y-4">
              {n.fuentes.map((f) => (
                <li key={f.url}>
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-2 text-sm sm:text-base text-white font-semibold hover:text-[#0dcfcf] transition-colors break-words">
                    {f.nombre}
                    <ExternalLink className="h-4 w-4 mt-1 shrink-0" aria-hidden />
                  </a>
                  <p className="mt-1 text-xs text-white/35 break-all line-clamp-2">{f.url}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-white/40 leading-relaxed">
              Nota informativa preparada por Delta Kilo Soluciones. Para decisiones legales, fiscales o contractuales, consulta
              el documento oficial y a tu asesor o proveedor de cobro.
            </p>
          </div>

          <p className="mt-8">
            <Link href="/noticias" className="text-sm font-semibold text-[#0dcfcf] hover:text-white transition-colors">← Todas las noticias</Link>
          </p>
        </section>
      </article>

      <CTASection
        eyebrow="AK Bot Noticias"
        headline="¿Quieres que tu negocio esté listo para estos cambios?"
        subtext="Platiquemos de cómo cobras y das seguimiento a tus clientes. Te proponemos un sistema que se adapte a lo que viene."
        primaryLabel="Hablar por WhatsApp"
        primaryHref="https://wa.me/5215663864984?text=Hola,%20leí%20una%20nota%20de%20AK%20Bot%20Noticias%20y%20quiero%20platicar"
        secondaryLabel="Más noticias"
        secondaryHref="/noticias"
      />
    </>
  );
}
