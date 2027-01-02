"use client";

/* Portfolio images are signed storage URLs or static sample files, which next/image is not set up for; the section renderers use a plain img for the same reason. */
/* eslint-disable @next/next/no-img-element */

import type { ReactNode } from "react";
import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { useAsset } from "@/components/portfolio/assets";
import { Empty, ExtLink, Img, Section, displayUrl, type D, type RenderProps } from "@/components/portfolio/parts";
import { HERO_VARIANTS } from "@/components/portfolio/variants-hero";
import { LIST_VARIANTS } from "@/components/portfolio/variants-lists";
import { MEDIA_VARIANTS } from "@/components/portfolio/variants-media";
import { TEXT_VARIANTS } from "@/components/portfolio/variants-text";
import { variantIndex } from "@/lib/skills/generated/variants.generated";
import { resolveVariantId } from "@/lib/skills/resolve-variant";

/**
 * The predesigned layouts of the Projects and Contact sections. Each one is a different structure, not a different colour:
 * they use the page's theme tokens and the shared pieces in parts.tsx, and add no colours of their own. The layouts are
 * registered in VARIANT_COMPONENTS under the ids in skills/manifest.json; a test checks the two lists are the same.
 *
 * A section draws its default layout (the look every portfolio already has) unless `design.variant` names another
 * layout registered for that section. An id that is missing, malformed, unregistered or meant for another section is
 * ignored, and the section is drawn the default way.
 */

type VariantProps = RenderProps & { variant?: string };
export { displayUrl };

/** The project shown large in the featured layout, and the rest. The person's own order decides: the first project leads. */
export function splitFeatured<T>(items: readonly T[], selected?: number | null): { featured: T; rest: T[] } {
  // `selected` is where a future "feature this one" choice would plug in. Nothing passes one today, so the first project is
  // featured. Projects are never ranked, scored or reordered here.
  const i = typeof selected === "number" && Number.isInteger(selected) && selected >= 0 && selected < items.length ? selected : 0;
  return { featured: items[i], rest: items.filter((_, n) => n !== i) };
}

const short = (s: string) => (s.length > 70 ? `${s.slice(0, 67)}...` : s);

/* ---------- Projects ---------- */

/** The default layout, and the look every projects section had before layouts existed. Its markup is unchanged. */
function ProjectsCardGrid({ block, data, variant }: VariantProps) {
  return (
    <Section block={block} variant={variant}>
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
  );
}

/** What a project holds besides its title and image. Anything missing is left out. */
function Facts({ p }: { p: D }) {
  return (
    <>
      {p.role ? <p className="pf-accent text-sm font-medium">{p.role}</p> : null}
      {p.summary ? <p className="pf-muted pfv-summary">{p.summary}</p> : null}
      {p.outcome ? <p className="text-sm"><strong>Outcome:</strong> {p.outcome}</p> : null}
      {p.methods?.length ? <div className="pf-chips flex flex-wrap gap-1.5">{p.methods.map((m: string, j: number) => <span key={j} className="pf-chip">{m}</span>)}</div> : null}
    </>
  );
}

/** Live and source links as buttons, each named after its project so a screen reader can tell them apart. */
function Actions({ p, primary }: { p: D; primary?: boolean }) {
  if (!p.url && !p.repoUrl) return null;
  const title = short(p.title || "this project");
  return (
    <div className="pfv-actions">
      <ExtLink href={p.url} className={primary ? "pf-btn" : "pf-btn-ghost"} label={`View live: ${title}`}>View live</ExtLink>
      <ExtLink href={p.repoUrl} className="pf-btn-ghost" label={`View source: ${title}`}>View source</ExtLink>
    </div>
  );
}

function CompactCard({ p, src }: { p: D; src: string | null }) {
  return (
    <article className="pf-card pfv-compact-card">
      {src ? <img src={src} alt="" loading="lazy" className="pfv-compact-media" /> : null}
      <div className="pfv-compact-body">
        <h3 className="pf-h3 pfv-title">{p.title || "Untitled project"}</h3>
        <Facts p={p} />
        <Actions p={p} />
      </div>
    </article>
  );
}

/** One project shown large, the others in a grid of smaller cards beside or below it. */
function ProjectsFeatured({ block, data, variant }: VariantProps) {
  const resolve = useAsset();
  const items: D[] = data.items ?? [];
  if (!items.length) return <Section block={block} variant={variant}><Empty what="projects" /></Section>;
  const { featured, rest } = splitFeatured(items);
  const src = resolve(featured.image);
  return (
    <Section block={block} variant={variant}>
      <div className="pfv-stack">
        <article className={`pf-card pfv-feature${src ? " has-media" : ""}`}>
          {src ? <div className="pfv-feature-media"><img src={src} alt="" loading="lazy" /></div> : null}
          <div className="pfv-feature-body">
            <h3 className="pf-h3 pfv-feature-title pfv-title">{featured.title || "Untitled project"}</h3>
            <Facts p={featured} />
            <Actions p={featured} primary />
          </div>
        </article>
        {rest.length ? (
          <div className="pfv-compact">
            {rest.map((p, i) => <CompactCard key={i} p={p} src={resolve(p.image)} />)}
          </div>
        ) : null}
      </div>
    </Section>
  );
}

/** Each project is a full row: the image on one side and the text on the other, swapping sides from row to row. */
function ProjectsAlternating({ block, data, variant }: VariantProps) {
  const resolve = useAsset();
  const items: D[] = data.items ?? [];
  if (!items.length) return <Section block={block} variant={variant}><Empty what="projects" /></Section>;
  const sources = items.map((p) => resolve(p.image));
  // Sides alternate between the rows that have an image, so a row without one does not break the rhythm.
  const flipped = sources.map((s, i) => !!s && sources.slice(0, i).filter(Boolean).length % 2 === 1);
  return (
    <Section block={block} variant={variant}>
      <div className="pfv-rows">
        {items.map((p, i) => (
          <article key={i} className={`pfv-row${sources[i] ? " has-media" : ""}${flipped[i] ? " is-flipped" : ""}`}>
            {sources[i] ? <div className="pfv-row-media"><img src={sources[i] as string} alt="" loading="lazy" /></div> : null}
            <div className="pfv-row-body">
              <h3 className="pf-h3 pfv-row-title pfv-title">{p.title || "Untitled project"}</h3>
              <Facts p={p} />
              <Actions p={p} />
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}

/* ---------- Contact ---------- */

/** What the contact section may show: the email only when the person chose to show it, and the links that have an address. */
function contactParts(data: D, profile: RenderProps["profile"]) {
  return {
    email: data.showEmail ? (profile.email ?? "").trim() : "",
    links: profile.links.filter((l) => l.url),
    place: (profile.location ?? "").trim(),
  };
}

/** The default layout, and the look every contact section had before layouts existed. Its markup is unchanged. */
function ContactMinimal({ block, data, profile, variant }: VariantProps) {
  return (
    <Section block={block} variant={variant}>
      <div className="max-w-2xl space-y-4">
        {data.message ? <p className="text-lg">{data.message}</p> : null}
        <div className="flex flex-wrap gap-2.5">
          {data.showEmail && profile.email ? <a href={`mailto:${profile.email}`} className="pf-btn"><Mail size={16} />{profile.email}</a> : null}
          {profile.links.filter((l) => l.url).map((l, i) => <ExtLink key={i} href={l.url} className="pf-btn-ghost">{l.label || l.url}</ExtLink>)}
        </div>
      </div>
    </Section>
  );
}

function ContactRow({ href, icon, label, value }: { href?: string; icon: ReactNode; label: string; value: string }) {
  const inner = (
    <>
      <span className="pfv-row-icon" aria-hidden="true">{icon}</span>
      <span className="pfv-row-text"><span className="pfv-row-label">{label}</span><span className="pfv-row-value">{value}</span></span>
      {href ? <ArrowUpRight size={16} className="pfv-row-arrow" aria-hidden="true" /> : null}
    </>
  );
  if (!href) return <li><div className="pfv-contact-row is-static">{inner}</div></li>;
  const external = /^https?:/i.test(href);
  return <li><a className="pfv-contact-row" href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{inner}</a></li>;
}

/** The message on one side, and the ways to reach the person listed in a card on the other. */
function ContactSplit({ block, data, profile, variant }: VariantProps) {
  const { email, links, place } = contactParts(data, profile);
  const hasDetails = Boolean(email || place || links.length);
  const hasLead = Boolean(data.message);
  if (!hasLead && !hasDetails) return <Section block={block} variant={variant}>{null}</Section>;
  return (
    <Section block={block} variant={variant}>
      <div className={`pfv-split${hasLead && hasDetails ? "" : " is-single"}`}>
        {hasLead ? <p className="pfv-split-message">{data.message}</p> : null}
        {hasDetails ? (
          <ul className="pf-card pfv-contact-list" aria-label="Ways to get in touch">
            {email ? <ContactRow href={`mailto:${email}`} icon={<Mail size={18} />} label="Email" value={email} /> : null}
            {place ? <ContactRow icon={<MapPin size={18} />} label="Based in" value={place} /> : null}
            {links.map((l, i) => <ContactRow key={i} href={l.url} icon={<ArrowUpRight size={18} />} label={l.label || "Link"} value={displayUrl(l.url)} />)}
          </ul>
        ) : null}
      </div>
    </Section>
  );
}

/** A full-width closing statement: the message large and centred, with the main action in the page's accent colour. */
function ContactBanner({ block, data, profile, variant }: VariantProps) {
  const { email, links } = contactParts(data, profile);
  return (
    <Section block={block} variant={variant}>
      <div className="pfv-banner">
        {data.message ? <p className="pfv-banner-message">{data.message}</p> : null}
        {email || links.length ? (
          <div className="pfv-banner-actions">
            {email ? <a href={`mailto:${email}`} className="pf-btn"><Mail size={18} />{email}</a> : null}
            {links.map((l, i) => <ExtLink key={i} href={l.url} className="pf-btn-ghost">{l.label || displayUrl(l.url)}</ExtLink>)}
          </div>
        ) : null}
      </div>
    </Section>
  );
}

/** Every layout by section and id. The ids are the ones in skills/manifest.json. */
export const VARIANT_COMPONENTS: Record<string, Record<string, (p: VariantProps) => ReactNode>> = {
  ...HERO_VARIANTS,
  ...TEXT_VARIANTS,
  ...LIST_VARIANTS,
  ...MEDIA_VARIANTS,
  projects: { "projects.card-grid": ProjectsCardGrid, "projects.featured": ProjectsFeatured, "projects.alternating": ProjectsAlternating },
  contact: { "contact.minimal-cta": ContactMinimal, "contact.split": ContactSplit, "contact.banner": ContactBanner },
};

/** Draws a section in the layout its design names, or in its default layout. */
export function VariantSection({ section, ...props }: RenderProps & { section: string }) {
  const fallback = Object.hasOwn(variantIndex, section) ? variantIndex[section].fallback : "";
  const components = VARIANT_COMPONENTS[section] ?? {};
  // resolveVariantId applies the precedence: design.variant, then a layout saved in the section's data (the hero's, for now), then the default.
  const id = resolveVariantId({ section, variantField: props.block.design?.variant, dataLayout: props.data?.layout });
  const chosen = id && components[id] ? id : fallback;
  const Component = components[chosen];
  if (!Component) return null;
  return <Component {...props} variant={chosen === fallback ? undefined : chosen} />;
}
