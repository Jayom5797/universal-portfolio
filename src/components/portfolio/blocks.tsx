"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { ExternalLink, FileText, Mail, MapPin, Star } from "lucide-react";
import { ModelViewer } from "@/components/media/model-viewer";
import { PdfViewer } from "@/components/media/pdf-viewer";
import { DataChart } from "@/components/media/chart";
import { useAsset } from "@/components/portfolio/assets";
import { ctaHref, designAttrs, designOf } from "@/lib/design";
import type { AssetRef, Block, Profile, ThemeSettings } from "@/lib/schema";
import { bandPalette } from "@/lib/themes";

/* eslint-disable @typescript-eslint/no-explicit-any */
type D = Record<string, any>;
type RenderProps = { block: Block; data: D; profile: Profile };

/** What a section needs from the page to draw its design: the theme (for its band colours) and the profile (for its button). */
const PageCtx = createContext<{ theme: ThemeSettings; profile: Profile } | null>(null);

/** The attributes and inline colours that carry a section's design. A section with no design gets none. */
function useSectionDesign(block: Block, hero = false): { attrs: Record<string, string>; style: CSSProperties | undefined; cta: { label: string; href: string } | null } {
  const page = useContext(PageCtx);
  const d = designOf(block);
  const band = page ? bandPalette(page.theme, d.background) : null;
  const href = page ? ctaHref(d.cta, page.profile) : null;
  return { attrs: designAttrs(block, hero), style: band ? (band as CSSProperties) : undefined, cta: d.cta && href ? { label: d.cta.label, href } : null };
}

function Section({ block, children, wide }: { block: Block; children: ReactNode; wide?: boolean }) {
  const design = useSectionDesign(block);
  return (
    <section id={`s-${block.id}`} className="pf-section" style={design.style} {...design.attrs} aria-labelledby={block.title ? `h-${block.id}` : undefined}>
      <div className="pf-container" style={wide ? { maxWidth: "calc(var(--pf-width) + 8rem)" } : undefined}>
        {block.title ? <h2 id={`h-${block.id}`} className="pf-h2">{block.title}</h2> : null}
        {children}
        {design.cta ? <div className="pf-cta"><ExtLink href={design.cta.href} className="pf-btn">{design.cta.label}</ExtLink></div> : null}
      </div>
    </section>
  );
}

function Paragraphs({ text }: { text: string }) {
  if (!text) return null;
  return <div className="pf-prose">{text.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>;
}

function Img({ asset, alt, className, style }: { asset: AssetRef | null; alt: string; className?: string; style?: React.CSSProperties }) {
  const url = useAsset()(asset);
  if (!url) return null;
  return <img src={url} alt={alt} className={className} style={style} loading="lazy" />;
}

function ExtLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  if (!href) return null;
  const external = /^https?:/i.test(href);
  return <a href={href} className={className} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{children}</a>;
}

function Empty({ what }: { what: string }) {
  return <p className="pf-muted text-sm italic">No {what} yet.</p>;
}

function Hero({ block, data, profile }: RenderProps) {
  const resolve = useAsset();
  const avatar = resolve(profile.avatar);
  const center = data.layout === "center";
  // Without a photo, a left-aligned hero would leave its right side empty on a wide screen. It uses two columns instead:
  // the name and headline on the left, the bio, place and links on the right. Narrow screens stack them as before.
  const columns = !center && !avatar;
  const design = useSectionDesign(block, true);
  const title = (
    <>
      {avatar && center ? <img src={avatar} alt="" className="mx-auto mb-6 h-28 w-28 rounded-full object-cover" /> : null}
      <h1 className="pf-h1">{profile.name || "Your name"}</h1>
      {profile.headline ? <p className="pf-accent mt-3 text-lg font-medium">{profile.headline}</p> : null}
    </>
  );
  const details = (
    <>
      {profile.bio ? <p className={`pf-muted max-w-2xl text-base ${columns ? "mt-0" : "mt-4"}`} style={center ? { marginInline: "auto" } : undefined}>{profile.bio}</p> : null}
      {profile.location ? <p className="pf-muted mt-3 inline-flex items-center gap-1 text-sm"><MapPin size={14} />{profile.location}</p> : null}
      <div className={`mt-6 flex flex-wrap gap-2.5 ${center ? "justify-center" : ""}`}>
        {data.ctaLabel && data.ctaUrl ? <ExtLink href={data.ctaUrl} className="pf-btn">{data.ctaLabel}</ExtLink>
          : profile.email.trim() ? <a href={`mailto:${profile.email.trim()}`} className="pf-btn"><Mail size={16} />Email me</a> : null}
        {profile.links.filter((l) => l.url).map((l, i) => <ExtLink key={i} href={l.url} className="pf-btn-ghost">{l.label || l.url}<ExternalLink size={13} /></ExtLink>)}
      </div>
    </>
  );
  return (
    <section id={`s-${block.id}`} className="pf-section" data-hero="" style={design.style} {...design.attrs}>
      {columns ? (
        <div className="pf-container pf-split grid items-start gap-x-14 gap-y-5 @3xl:grid-cols-[1.15fr_1fr]">
          <div>{title}</div>
          <div className="@3xl:pt-2">{details}</div>
        </div>
      ) : (
        <div className={`pf-container ${center ? "text-center" : "pf-split grid items-center gap-10 @3xl:grid-cols-[1fr_auto]"}`}>
          <div className={center ? "mx-auto max-w-3xl" : ""}>{title}{details}</div>
          {avatar && !center ? <img src={avatar} alt={profile.name} className="h-40 w-40 rounded-[var(--pf-radius)] object-cover @3xl:h-52 @3xl:w-52" /> : null}
        </div>
      )}
    </section>
  );
}
const renderers: Record<string, (p: RenderProps) => ReactNode> = {
  hero: Hero,
  about: ({ block, data }) => <Section block={block}><div className="max-w-3xl text-[1.05rem]"><Paragraphs text={data.body} /></div></Section>,
  text: ({ block, data }) => <Section block={block}><div className="max-w-3xl"><Paragraphs text={data.body} /></div></Section>,
  skills: ({ block, data }) => (
    <Section block={block}>
      {data.groups?.length ? (
        <div className="grid gap-5 @2xl:grid-cols-2">
          {data.groups.map((g: D, i: number) => (
            <div key={i}>
              {g.name ? <h3 className="pf-muted pf-mono mb-2 text-xs uppercase tracking-wider">{g.name}</h3> : null}
              <div className="pf-chips flex flex-wrap gap-1.5">{(g.items ?? []).map((s: string, j: number) => <span key={j} className="pf-chip">{s}</span>)}</div>
            </div>
          ))}
        </div>
      ) : <Empty what="skills" />}
    </Section>
  ),
  projects: ({ block, data }) => (
    <Section block={block}>
      {data.items?.length ? (
        <div className="pf-grid">
          {data.items.map((p: D, i: number) => (
            <article key={i} className="pf-card flex flex-col">
              <Img asset={p.image} alt="" className="aspect-[16/9] w-full object-cover" />
              <div className="flex flex-1 flex-col gap-2 p-5">
                <h3 className="pf-h3">{p.title || "Untitled project"}</h3>
                {p.role ? <p className="pf-accent text-sm font-medium">{p.role}</p> : null}
                {p.summary ? <p className="pf-muted text-sm">{p.summary}</p> : null}
                {p.outcome ? <p className="text-sm"><strong>Outcome:</strong> {p.outcome}</p> : null}
                {p.methods?.length ? <div className="pf-chips mt-1 flex flex-wrap gap-1.5">{p.methods.map((m: string, j: number) => <span key={j} className="pf-chip">{m}</span>)}</div> : null}
                <div className="mt-auto flex gap-4 pt-2 text-sm">
                  <ExtLink href={p.url} className="pf-link">Live</ExtLink>
                  <ExtLink href={p.repoUrl} className="pf-link">Source</ExtLink>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : <Empty what="projects" />}
    </Section>
  ),
  caseStudy: ({ block, data }) => (
    <Section block={block}>
      <article className="grid gap-8 @3xl:grid-cols-[1.4fr_1fr] pf-split">
        <div className="space-y-5">
          {data.heading ? <h3 className="pf-h3" style={{ fontSize: "1.6rem" }}>{data.heading}</h3> : null}
          {data.role ? <p className="pf-accent text-sm font-medium">Role: {data.role}</p> : null}
          {[["Context", data.context], ["Approach", data.approach], ["Outcome", data.outcome]].map(([label, text]) => text ? (
            <div key={label}><h4 className="pf-muted pf-mono mb-1 text-xs uppercase tracking-wider">{label}</h4><Paragraphs text={text} /></div>
          ) : null)}
          {data.tools?.length ? <div className="pf-chips flex flex-wrap gap-1.5">{data.tools.map((t: string, i: number) => <span key={i} className="pf-chip">{t}</span>)}</div> : null}
        </div>
        <div className="space-y-4">
          <Img asset={data.image} alt={data.heading} className="pf-card w-full object-cover" />
          {data.facts?.length ? (
            <dl className="pf-card divide-y text-sm" style={{ borderColor: "var(--pf-border)" }}>
              {data.facts.map((f: D, i: number) => (
                <div key={i} className="flex justify-between gap-4 px-4 py-2.5" style={{ borderColor: "var(--pf-border)" }}>
                  <dt className="pf-muted">{f.label}</dt><dd className="text-right font-medium">{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </article>
    </Section>
  ),
  experience: ({ block, data }) => (
    <Section block={block}>
      {data.items?.length ? (
        <ol className="space-y-6" style={{ borderLeft: "2px solid var(--pf-border)", paddingLeft: "1.25rem" }}>
          {data.items.map((e: D, i: number) => (
            <li key={i} className="relative">
              <span className="absolute -left-[1.6rem] top-2 h-2.5 w-2.5 rounded-full" style={{ background: "var(--pf-accent)" }} />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="pf-h3">{e.role}{e.org ? <span className="pf-muted font-normal"> · {e.org}</span> : null}</h3>
                <span className="pf-muted pf-mono text-xs">{[e.start, e.end].filter(Boolean).join(" – ")}</span>
              </div>
              {e.summary ? <p className="pf-muted mt-1 text-sm">{e.summary}</p> : null}
            </li>
          ))}
        </ol>
      ) : <Empty what="experience" />}
    </Section>
  ),
  education: ({ block, data }) => (
    <Section block={block}>
      {data.items?.length ? (
        <div className="space-y-4">
          {data.items.map((e: D, i: number) => (
            <div key={i} className="flex flex-wrap items-baseline justify-between gap-2">
              <div><h3 className="pf-h3">{e.degree}</h3><p className="pf-muted text-sm">{e.institution}</p>{e.notes ? <p className="pf-muted text-sm">{e.notes}</p> : null}</div>
              <span className="pf-muted pf-mono text-xs">{[e.start, e.end].filter(Boolean).join(" – ")}</span>
            </div>
          ))}
        </div>
      ) : <Empty what="education entries" />}
    </Section>
  ),
  achievements: ({ block, data }) => (
    <Section block={block}>
      {data.items?.length ? (
        <ul className="grid gap-3 @2xl:grid-cols-2">
          {data.items.map((a: D, i: number) => (
            <li key={i} className="pf-card p-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="pf-h3 text-base">{a.title}</h3>
                <span className="pf-chip shrink-0 capitalize">{a.kind}</span>
              </div>
              <p className="pf-muted mt-1 text-sm">{[a.issuer, a.date].filter(Boolean).join(" · ")}</p>
              <p className="mt-2 text-xs">
                {a.url ? <ExtLink href={a.url} className="pf-link">Source-linked · view source</ExtLink> : <span className="pf-muted">Self-reported</span>}
              </p>
            </li>
          ))}
        </ul>
      ) : <Empty what="credentials" />}
    </Section>
  ),
  repos: ({ block, data }) => (
    <Section block={block}>
      {data.items?.length ? (
        <>
          <div className="pf-grid">
            {data.items.map((r: D, i: number) => (
              <ExtLink key={i} href={r.url || "#"} className="pf-card block p-4 no-underline transition hover:opacity-90">
                <h3 className="pf-mono pf-accent text-[0.95rem] font-semibold">{r.name}</h3>
                {r.description ? <p className="pf-muted mt-1.5 text-sm">{r.description}</p> : null}
                <p className="pf-muted mt-3 flex gap-3 text-xs">{r.language ? <span>{r.language}</span> : null}{r.stars ? <span className="inline-flex items-center gap-1"><Star size={12} />{r.stars}</span> : null}</p>
              </ExtLink>
            ))}
          </div>
          {data.importedAt ? <p className="pf-muted mt-3 text-xs">Imported from GitHub user {data.username} on {data.importedAt.slice(0, 10)}.</p> : null}
        </>
      ) : <Empty what="repositories" />}
    </Section>
  ),
  model3d: function Model3d({ block, data }) {
    const resolve = useAsset();
    const url = resolve(data.model);
    return (
      <Section block={block} wide>
        <div className="grid gap-6 @3xl:grid-cols-[2fr_1fr] pf-split">
          {url ? (
            <ModelViewer url={url} mime={data.model?.mime ?? ""} fileName={data.model?.name ?? ""} posterUrl={resolve(data.poster)} color={data.color} autoRotate={data.autoRotate} alt={block.title || "3D model"} />
          ) : <div className="pf-card pf-muted flex aspect-[16/10] items-center justify-center text-sm">Upload a .glb or .stl model to show it here.</div>}
          <div className="space-y-4">
            {data.caption ? <Paragraphs text={data.caption} /> : null}
            {data.specs?.length ? (
              <dl className="pf-card text-sm">
                {data.specs.map((s: D, i: number) => (
                  <div key={i} className="flex justify-between gap-4 px-4 py-2.5" style={{ borderTop: i ? "1px solid var(--pf-border)" : 0 }}>
                    <dt className="pf-muted pf-mono text-xs uppercase">{s.label}</dt><dd className="text-right font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {data.model?.name ? <p className="pf-muted pf-mono text-xs">{data.model.name}</p> : null}
          </div>
        </div>
      </Section>
    );
  },
  equipment: ({ block, data }) => (
    <Section block={block}>
      {data.intro ? <p className="pf-muted mb-5 max-w-3xl">{data.intro}</p> : null}
      {data.items?.length ? (
        <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-3 @5xl:grid-cols-4">
          {data.items.map((m: D, i: number) => (
            <div key={i} className="pf-card flex flex-col">
              <Img asset={m.image} alt={m.name || ""} className="aspect-[4/3] w-full object-cover" />
              <div className="flex flex-1 flex-col gap-1 p-4">
                <h3 className="pf-h3 text-base">{m.name}</h3>
                {m.spec ? <p className="pf-mono pf-accent text-xs">{m.spec}</p> : null}
                {m.notes ? <p className="pf-muted text-sm">{m.notes}</p> : null}
              </div>
            </div>
          ))}
        </div>
      ) : <Empty what="machines" />}
    </Section>
  ),
  gallery: ({ block, data }) => (
    <Section block={block} wide>
      {data.items?.length ? (
        <div className={`grid gap-4 ${data.columns === "2" ? "@2xl:grid-cols-2" : "@2xl:grid-cols-2 @5xl:grid-cols-3"}`}>
          {data.items.map((g: D, i: number) => (
            <figure key={i} className="pf-card">
              <Img asset={g.image} alt={g.caption || ""} className="aspect-[4/3] w-full object-cover" />
              {g.caption ? <figcaption className="pf-muted px-3 py-2 text-sm">{g.caption}</figcaption> : null}
            </figure>
          ))}
        </div>
      ) : <Empty what="images" />}
    </Section>
  ),
  document: function Doc({ block, data }) {
    const url = useAsset()(data.file);
    return (
      <Section block={block}>
        {data.description ? <p className="pf-muted mb-4">{data.description}</p> : null}
        {url ? <PdfViewer url={url} fileName={data.file?.name || "document.pdf"} allowDownload={data.allowDownload} /> : <div className="pf-card pf-muted p-8 text-center text-sm">Upload a PDF to preview it here.</div>}
      </Section>
    );
  },
  chart: ({ block, data }) => (
    <Section block={block}>
      {data.kpis?.length ? (
        <div className="pf-stats mb-6">
          {data.kpis.map((k: D, i: number) => (
            <div key={i} className="pf-card p-4">
              <p className="pf-muted text-xs uppercase tracking-wide">{k.label}</p>
              <p className="pf-h1 mt-1" style={{ fontSize: "2.2rem" }}>{k.value}</p>
              {k.note ? <p className="pf-muted mt-1 text-xs">{k.note}</p> : null}
            </div>
          ))}
        </div>
      ) : null}
      <DataChart type={data.chartType} points={data.points ?? []} unit={data.unit} title={data.chartTitle} />
      {data.source ? <p className="pf-muted mt-2 text-xs">Source: {data.source}</p> : null}
    </Section>
  ),
  publications: ({ block, data }) => (
    <Section block={block}>
      {data.items?.length ? (
        <ol className="space-y-6">
          {data.items.map((p: D, i: number) => (
            <li key={i}>
              <h3 className="pf-h3">{p.title}</h3>
              <p className="pf-muted text-sm">{[p.authors, p.venue, p.year].filter(Boolean).join(" · ")}</p>
              {p.summary ? <p className="mt-1.5 text-sm">{p.summary}</p> : null}
              <p className="mt-1.5 flex flex-wrap gap-4 text-sm">
                {p.doi ? <ExtLink href={`https://doi.org/${p.doi}`} className="pf-link">doi:{p.doi}</ExtLink> : null}
                <ExtLink href={p.url} className="pf-link">Read</ExtLink>
              </p>
            </li>
          ))}
        </ol>
      ) : <Empty what="publications" />}
    </Section>
  ),
  resources: function Resources({ block, data }) {
    const resolve = useAsset();
    return (
      <Section block={block}>
        {data.items?.length ? (
          <div className="pf-grid">
            {data.items.map((r: D, i: number) => {
              const file = resolve(r.file);
              return (
                <article key={i} className="pf-card flex flex-col gap-2 p-5">
                  <div className="flex items-start justify-between gap-2"><h3 className="pf-h3">{r.title}</h3>{r.audience ? <span className="pf-chip shrink-0">{r.audience}</span> : null}</div>
                  {r.description ? <p className="pf-muted text-sm">{r.description}</p> : null}
                  <div className="mt-auto flex flex-wrap gap-3 pt-2 text-sm">
                    {file ? <a href={file} target="_blank" rel="noopener noreferrer" className="pf-link inline-flex items-center gap-1"><FileText size={14} />{r.file?.name || "Open PDF"}</a> : null}
                    <ExtLink href={r.url} className="pf-link">Open link</ExtLink>
                  </div>
                </article>
              );
            })}
          </div>
        ) : <Empty what="resources" />}
      </Section>
    );
  },
  testimonials: ({ block, data }) => (
    <Section block={block}>
      {data.items?.length ? (
        <div className="grid gap-4 @3xl:grid-cols-2">
          {data.items.map((t: D, i: number) => (
            <blockquote key={i} className="pf-card p-5">
              <p className="text-[1.02rem]">“{t.quote}”</p>
              <footer className="pf-muted mt-3 text-sm">— {t.author}{t.role ? `, ${t.role}` : ""}</footer>
            </blockquote>
          ))}
        </div>
      ) : <Empty what="testimonials" />}
    </Section>
  ),
  links: ({ block, data }) => (
    <Section block={block}>
      {data.items?.length ? (
        <div className="pf-grid">
          {data.items.map((l: D, i: number) => (
            <ExtLink key={i} href={l.url} className="pf-card block p-4 no-underline">
              <p className="font-semibold">{l.label || l.url} <ExternalLink size={13} className="inline" /></p>
              {l.description ? <p className="pf-muted mt-1 text-sm">{l.description}</p> : null}
            </ExtLink>
          ))}
        </div>
      ) : <Empty what="links" />}
    </Section>
  ),
  contact: ({ block, data, profile }) => (
    <Section block={block}>
      <div className="max-w-2xl space-y-4">
        {data.message ? <p className="text-lg">{data.message}</p> : null}
        <div className="flex flex-wrap gap-2.5">
          {data.showEmail && profile.email ? <a href={`mailto:${profile.email}`} className="pf-btn"><Mail size={16} />{profile.email}</a> : null}
          {profile.links.filter((l) => l.url).map((l, i) => <ExtLink key={i} href={l.url} className="pf-btn-ghost">{l.label || l.url}</ExtLink>)}
        </div>
      </div>
    </Section>
  ),
};

export function BlockView({ block, profile, theme }: { block: Block; profile: Profile; theme: ThemeSettings }) {
  const R = renderers[block.type];
  if (!R) return null;
  return (
    <PageCtx.Provider value={{ theme, profile }}>
      <R block={block} data={block.data as D} profile={profile} />
    </PageCtx.Provider>
  );
}
