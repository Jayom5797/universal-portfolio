"use client";

/* Portfolio images are signed storage URLs or static sample files, which next/image is not set up for; the section renderers use a plain img for the same reason. */
/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import { ExternalLink, Mail, MapPin } from "lucide-react";
import { useAsset } from "@/components/portfolio/assets";
import { ExtLink, useSectionDesign, type RenderProps } from "@/components/portfolio/parts";

/**
 * Layouts of the hero. `split` and `centered` draw the two layouts the hero has always had, with the same markup; a hero
 * that was saved with `data.layout` keeps looking the same (see resolveVariantId for the order the choice is made in).
 * `statement` is new. The hero is the only section that draws its own wrapper, because it carries `data-hero` and the
 * page's single h1.
 */
type V = RenderProps & { variant?: string };

function HeroBase({ block, data, profile, center }: RenderProps & { center: boolean }) {
  const resolve = useAsset();
  const avatar = resolve(profile.avatar);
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

const HeroSplit = (p: V) => <HeroBase block={p.block} data={p.data} profile={p.profile} center={false} />;
const HeroCentered = (p: V) => <HeroBase block={p.block} data={p.data} profile={p.profile} center />;

/** A very large name with a rule under it, then the bio on the left and the place and the links on the right. */
function HeroStatement({ block, data, profile }: V) {
  const resolve = useAsset();
  const avatar = resolve(profile.avatar);
  const design = useSectionDesign(block, true);
  const links = profile.links.filter((l) => l.url);
  const email = profile.email.trim();
  const cta = data.ctaLabel && data.ctaUrl ? <ExtLink href={data.ctaUrl} className="pf-btn">{data.ctaLabel}</ExtLink>
    : email ? <a href={`mailto:${email}`} className="pf-btn"><Mail size={16} />Email me</a> : null;
  const hasRest = Boolean(profile.bio || profile.location || cta || links.length);
  return (
    <section id={`s-${block.id}`} className="pf-section" data-hero="" data-variant="hero.statement" style={design.style} {...design.attrs}>
      <div className="pf-container pfv-statement">
        {avatar ? <img src={avatar} alt={profile.name} className="pfv-statement-avatar" /> : null}
        <h1 className="pf-h1 pfv-statement-name">{profile.name || "Your name"}</h1>
        {profile.headline ? <p className="pf-accent pfv-statement-headline">{profile.headline}</p> : null}
        {hasRest ? (
          <div className="pfv-statement-rest">
            {profile.bio ? <p className="pf-muted pfv-statement-bio">{profile.bio}</p> : null}
            <div className="pfv-statement-aside">
              {profile.location ? <p className="pf-muted inline-flex items-center gap-1 text-sm"><MapPin size={14} aria-hidden="true" />{profile.location}</p> : null}
              {cta || links.length ? (
                <div className="pfv-statement-actions">
                  {cta}
                  {links.map((l, i) => <ExtLink key={i} href={l.url} className="pf-btn-ghost">{l.label || l.url}<ExternalLink size={13} /></ExtLink>)}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export const HERO_VARIANTS: Record<string, Record<string, (p: V) => ReactNode>> = {
  hero: { "hero.split": HeroSplit, "hero.centered": HeroCentered, "hero.statement": HeroStatement },
};
