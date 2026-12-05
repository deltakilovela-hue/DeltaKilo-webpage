// AK Bot Noticias: cada nota es un archivo Markdown con frontmatter en content/noticias/<slug>.md.
// Sus imágenes viven en public/noticias/<slug>/ (portada.jpg obligatoria; video.mp4, poster.jpg y laminas/ opcionales).
// Las genera y copia el comando de Proyectos DK: node scripts/noticia.mjs <slug> (caricaturas-toon).
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { marked } from "marked";

const DIR = path.join(process.cwd(), "content", "noticias");
const PUB = path.join(process.cwd(), "public", "noticias");

export type Noticia = {
  slug: string;
  titulo: string;
  resumen: string;
  fecha: string; // ISO yyyy-mm-dd
  categoria: string;
  fuentes: { nombre: string; url: string }[]; // la primera es la principal
  preguntas: { quePaso: string; aQuienAfecta: string; desdeCuando: string; queRevisar: string[] };
  portada: { src: string; alt: string; credito?: string };
  video?: { src: string; poster: string };
  html: string; // explicación práctica (Markdown → HTML)
};

const iso = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v));
const lista = (v: unknown) => (Array.isArray(v) ? v.map(String) : String(v ?? "").split(/\n+/).map((s) => s.replace(/^[-*]\s*/, "").trim()).filter(Boolean));

function leer(slug: string): Noticia | null {
  const file = path.join(DIR, `${slug}.md`);
  if (!fs.existsSync(file)) return null;
  const { data: d, content } = matter(fs.readFileSync(file, "utf8"));
  // borrador: se ve en local y en las vistas previas de Vercel, nunca en producción
  if (d.borrador === true && process.env.VERCEL_ENV === "production") return null;
  const p = d.preguntas ?? {};
  const tiene = (f: string) => fs.existsSync(path.join(PUB, slug, f));
  return {
    slug,
    titulo: d.titulo,
    resumen: d.resumen,
    fecha: iso(d.fecha),
    categoria: d.categoria ?? "Noticias para negocios",
    fuentes: (Array.isArray(d.fuentes) ? d.fuentes : [d.fuente]).filter((f: { url?: string } | undefined) => f?.url).map((f: { nombre: string; url: string }) => ({ nombre: f.nombre, url: f.url })),
    preguntas: { quePaso: p.quePaso, aQuienAfecta: p.aQuienAfecta, desdeCuando: p.desdeCuando, queRevisar: lista(p.queRevisar) },
    portada: { src: `/noticias/${slug}/portada.jpg`, alt: d.portada?.alt ?? d.titulo, credito: d.portada?.credito },
    video: tiene("video.mp4") ? { src: `/noticias/${slug}/video.mp4`, poster: `/noticias/${slug}/poster.jpg` } : undefined,
    html: marked.parse(content, { async: false }) as string,
  };
}

export function getNoticias(): Noticia[] {
  if (!fs.existsSync(DIR)) return [];
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => leer(f.replace(/\.md$/, "")))
    .filter((n): n is Noticia => !!n)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export const getNoticia = (slug: string) => (/^[a-z0-9-]+$/.test(slug) ? leer(slug) : null);

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export function fechaLarga(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${y}`;
}
