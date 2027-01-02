"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, ExternalLink, FileText, Star } from "lucide-react";
import { useAsset } from "@/components/portfolio/assets";
import { Empty, ExtLink, Section, dateSpan, displayUrl, groupBy, type D, type RenderProps } from "@/components/portfolio/parts";

/**
 * Layouts of the sections that are lists of entries: experience, education, achievements, repositories, publications,
 * resources, testimonials and links. The first layout of each is the section's default and draws the markup it always
 * had. The others arrange the same entries differently. Grouping layouts group by a value the person wrote, keep the
 * order the entries were given in, and never sort or rank.
 */
type V = RenderProps & { variant?: string };
const DOT = " \u00b7 ";

/* ---------- Experience ---------- */

function ExperienceTimeline({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <ol className="space-y-6" style={{ borderLeft: "2px solid var(--pf-border)", paddingLeft: "1.25rem" }}>
          {data.items.map((e: D, i: number) => (
            <li key={i} className="relative">
              <span className="absolute -left-[1.6rem] top-2 h-2.5 w-2.5 rounded-full" style={{ background: "var(--pf-accent)" }} />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="pf-h3">{e.role}{e.org ? <span className="pf-muted font-normal"> {"\u00b7"} {e.org}</span> : null}</h3>
                <span className="pf-muted pf-mono text-xs">{dateSpan(e)}</span>
              </div>
              {e.summary ? <p className="pf-muted mt-1 text-sm">{e.summary}</p> : null}
            </li>
          ))}
        </ol>
      ) : <Empty what="experience" />}
    </Section>
  );
}
/** The dates in a column on the left and the role, organisation and summary beside them. */
function ExperienceRows({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <ol className="pfv-dated-list">
          {data.items.map((e: D, i: number) => (
            <li key={i} className="pfv-dated">
              <p className="pfv-dated-when pf-mono">{dateSpan(e)}</p>
              <div className="pfv-dated-body">
                <h3 className="pf-h3 pfv-title">{e.role}</h3>
                {e.org ? <p className="pf-accent text-sm font-medium">{e.org}</p> : null}
                {e.summary ? <p className="pf-muted pfv-summary">{e.summary}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : <Empty what="experience" />}
    </Section>
  );
}
function ExperienceCards({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <div className="pfv-entry-cards">
          {data.items.map((e: D, i: number) => (
            <article key={i} className="pf-card pfv-entry-card">
              <h3 className="pf-h3 pfv-title">{e.role}</h3>
              {e.org ? <p className="pf-accent text-sm font-medium">{e.org}</p> : null}
              {dateSpan(e) ? <p className="pf-muted pf-mono text-xs">{dateSpan(e)}</p> : null}
              {e.summary ? <p className="pf-muted pfv-summary">{e.summary}</p> : null}
            </article>
          ))}
        </div>
      ) : <Empty what="experience" />}
    </Section>
  );
}

/* ---------- Education ---------- */

function EducationList({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <div className="space-y-4">
          {data.items.map((e: D, i: number) => (
            <div key={i} className="flex flex-wrap items-baseline justify-between gap-2">
              <div><h3 className="pf-h3">{e.degree}</h3><p className="pf-muted text-sm">{e.institution}</p>{e.notes ? <p className="pf-muted text-sm">{e.notes}</p> : null}</div>
              <span className="pf-muted pf-mono text-xs">{dateSpan(e)}</span>
            </div>
          ))}
        </div>
      ) : <Empty what="education entries" />}
    </Section>
  );
}
function EducationCards({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <div className="pfv-entry-cards">
          {data.items.map((e: D, i: number) => (
            <article key={i} className="pf-card pfv-entry-card">
              <h3 className="pf-h3 pfv-title">{e.degree}</h3>
              {e.institution ? <p className="pf-accent text-sm font-medium">{e.institution}</p> : null}
              {dateSpan(e) ? <p className="pf-muted pf-mono text-xs">{dateSpan(e)}</p> : null}
              {e.notes ? <p className="pf-muted pfv-summary">{e.notes}</p> : null}
            </article>
          ))}
        </div>
      ) : <Empty what="education entries" />}
    </Section>
  );
}
/** The same line-and-dot timeline as experience. */
function EducationTimeline({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <ol className="space-y-6" style={{ borderLeft: "2px solid var(--pf-border)", paddingLeft: "1.25rem" }}>
          {data.items.map((e: D, i: number) => (
            <li key={i} className="relative">
              <span className="absolute -left-[1.6rem] top-2 h-2.5 w-2.5 rounded-full" style={{ background: "var(--pf-accent)" }} />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="pf-h3 pfv-title">{e.degree}</h3>
                <span className="pf-muted pf-mono text-xs">{dateSpan(e)}</span>
              </div>
              {e.institution ? <p className="pf-accent text-sm font-medium">{e.institution}</p> : null}
              {e.notes ? <p className="pf-muted pfv-summary mt-1">{e.notes}</p> : null}
            </li>
          ))}
        </ol>
      ) : <Empty what="education entries" />}
    </Section>
  );
}

/* ---------- Achievements ---------- */

function AchievementsCards({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <ul className="grid gap-3 @2xl:grid-cols-2">
          {data.items.map((a: D, i: number) => (
            <li key={i} className="pf-card p-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="pf-h3 text-base">{a.title}</h3>
                <span className="pf-chip shrink-0 capitalize">{a.kind}</span>
              </div>
              <p className="pf-muted mt-1 text-sm">{[a.issuer, a.date].filter(Boolean).join(DOT)}</p>
              <p className="mt-2 text-xs">
                {a.url ? <ExtLink href={a.url} className="pf-link">Source-linked{DOT}view source</ExtLink> : <span className="pf-muted">Self-reported</span>}
              </p>
            </li>
          ))}
        </ul>
      ) : <Empty what="credentials" />}
    </Section>
  );
}
function AchievementRow({ a }: { a: D }) {
  const meta = [a.issuer, a.date].filter(Boolean).join(DOT);
  return (
    <li className="pfv-plain-row">
      <div className="pfv-plain-main">
        <h3 className="pf-h3 pfv-title text-base">{a.title}</h3>
        {meta ? <p className="pf-muted text-sm">{meta}</p> : null}
        <p className="text-xs">{a.url ? <ExtLink href={a.url} className="pf-link">Source-linked{DOT}view source</ExtLink> : <span className="pf-muted">Self-reported</span>}</p>
      </div>
      <span className="pf-chip shrink-0 capitalize">{a.kind}</span>
    </li>
  );
}
/** Compact rows with the kind of credential at the end of each. */
function AchievementsList({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? <ul className="pfv-plain-list">{data.items.map((a: D, i: number) => <AchievementRow key={i} a={a} />)}</ul> : <Empty what="credentials" />}
    </Section>
  );
}
const KIND_HEADING: Record<string, string> = { certification: "Certifications", award: "Awards", achievement: "Achievements" };
/** One list per kind (certifications, awards, achievements), in the order the first of each kind appears. */
function AchievementsGrouped({ block, data, variant }: V) {
  const groups = groupBy<D>(data.items ?? [], (a) => a.kind, "achievement");
  return (
    <Section block={block} variant={variant}>
      {groups.length ? (
        <div className="pfv-groups">
          {groups.map((g) => (
            <section key={g.name} className="pfv-group">
              <h3 className="pfv-group-title">{KIND_HEADING[g.name] ?? g.name}</h3>
              <ul className="pfv-plain-list">{g.items.map((a, i) => <AchievementRow key={i} a={a} />)}</ul>
            </section>
          ))}
        </div>
      ) : <Empty what="credentials" />}
    </Section>
  );
}

/* ---------- Repositories ---------- */

function RepoNote({ data }: { data: D }) {
  return data.importedAt ? <p className="pf-muted mt-3 text-xs">Imported from GitHub user {data.username} on {data.importedAt.slice(0, 10)}.</p> : null;
}
function ReposGrid({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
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
          <RepoNote data={data} />
        </>
      ) : <Empty what="repositories" />}
    </Section>
  );
}
function RepoRow({ r }: { r: D }) {
  const inner = (
    <>
      <span className="pfv-plain-main">
        <span className="pf-mono pf-accent block font-semibold pfv-title">{r.name}</span>
        {r.description ? <span className="pf-muted block text-sm">{r.description}</span> : null}
      </span>
      <span className="pf-muted pfv-repo-meta">{r.language ? <span>{r.language}</span> : null}{r.stars ? <span className="inline-flex items-center gap-1"><Star size={12} aria-hidden="true" />{r.stars}</span> : null}</span>
    </>
  );
  return <li>{r.url ? <ExtLink href={r.url} className="pfv-plain-row pfv-link-row">{inner}</ExtLink> : <div className="pfv-plain-row">{inner}</div>}</li>;
}
/** One row per repository: its name and description, and its language and stars at the end. */
function ReposList({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? <><ul className="pfv-plain-list">{data.items.map((r: D, i: number) => <RepoRow key={i} r={r} />)}</ul><RepoNote data={data} /></> : <Empty what="repositories" />}
    </Section>
  );
}
/** Repositories under the language they are written in. Those with no language are together under "Other". */
function ReposByLanguage({ block, data, variant }: V) {
  const groups = groupBy<D>(data.items ?? [], (r) => r.language, "Other");
  return (
    <Section block={block} variant={variant}>
      {groups.length ? (
        <>
          <div className="pfv-groups">
            {groups.map((g) => (
              <section key={g.name} className="pfv-group">
                <h3 className="pfv-group-title">{g.name}</h3>
                <ul className="pfv-plain-list">{g.items.map((r, i) => <RepoRow key={i} r={r} />)}</ul>
              </section>
            ))}
          </div>
          <RepoNote data={data} />
        </>
      ) : <Empty what="repositories" />}
    </Section>
  );
}

/* ---------- Publications ---------- */

const pubMeta = (p: D) => [p.authors, p.venue, p.year].filter(Boolean).join(DOT);
function PubLinks({ p }: { p: D }) {
  if (!p.doi && !p.url) return null;
  return (
    <p className="mt-1.5 flex flex-wrap gap-4 text-sm">
      {p.doi ? <ExtLink href={`https://doi.org/${p.doi}`} className="pf-link">doi:{p.doi}</ExtLink> : null}
      <ExtLink href={p.url} className="pf-link">Read</ExtLink>
    </p>
  );
}
function PublicationsList({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <ol className="space-y-6">
          {data.items.map((p: D, i: number) => (
            <li key={i}>
              <h3 className="pf-h3">{p.title}</h3>
              <p className="pf-muted text-sm">{pubMeta(p)}</p>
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
  );
}
/** Publications under their year, with the year in a column on the left. Those with no year are under "Undated". */
function PublicationsByYear({ block, data, variant }: V) {
  const groups = groupBy<D>(data.items ?? [], (p) => p.year, "Undated");
  return (
    <Section block={block} variant={variant}>
      {groups.length ? (
        <div className="pfv-dated-list">
          {groups.map((g) => (
            <section key={g.name} className="pfv-dated">
              <h3 className="pfv-dated-when pf-mono">{g.name}</h3>
              <ul className="pfv-dated-body pfv-stack-list">
                {g.items.map((p, i) => (
                  <li key={i}>
                    <h4 className="pf-h3 pfv-title">{p.title}</h4>
                    <p className="pf-muted text-sm">{[p.authors, p.venue].filter(Boolean).join(DOT)}</p>
                    {p.summary ? <p className="mt-1.5 text-sm">{p.summary}</p> : null}
                    <PubLinks p={p} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : <Empty what="publications" />}
    </Section>
  );
}
function PublicationsCards({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <div className="pfv-entry-cards">
          {data.items.map((p: D, i: number) => (
            <article key={i} className="pf-card pfv-entry-card">
              <h3 className="pf-h3 pfv-title">{p.title}</h3>
              {pubMeta(p) ? <p className="pf-muted text-sm">{pubMeta(p)}</p> : null}
              {p.summary ? <p className="text-sm">{p.summary}</p> : null}
              <PubLinks p={p} />
            </article>
          ))}
        </div>
      ) : <Empty what="publications" />}
    </Section>
  );
}

/* ---------- Resources ---------- */

/** The file and the link of a resource, whichever it has. */
function ResourceLinks({ r }: { r: D }) {
  const file = useAsset()(r.file);
  if (!file && !r.url) return null;
  return (
    <div className="flex flex-wrap gap-3 pt-2 text-sm">
      {file ? <a href={file} target="_blank" rel="noopener noreferrer" className="pf-link inline-flex items-center gap-1"><FileText size={14} />{r.file?.name || "Open PDF"}</a> : null}
      <ExtLink href={r.url} className="pf-link">Open link</ExtLink>
    </div>
  );
}
function ResourcesGrid({ block, data, variant }: V) {
  const resolve = useAsset();
  return (
    <Section block={block} variant={variant}>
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
}
function ResourceRow({ r, links, audience = true }: { r: D; links: ReactNode; audience?: boolean }) {
  return (
    <li className="pfv-plain-row">
      <div className="pfv-plain-main">
        <h3 className="pf-h3 pfv-title text-base">{r.title}</h3>
        {r.description ? <p className="pf-muted pfv-summary">{r.description}</p> : null}
        {links}
      </div>
      {audience && r.audience ? <span className="pf-chip shrink-0">{r.audience}</span> : null}
    </li>
  );
}
function ResourcesList({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? <ul className="pfv-plain-list">{data.items.map((r: D, i: number) => <ResourceRow key={i} r={r} links={<ResourceLinks r={r} />} />)}</ul> : <Empty what="resources" />}
    </Section>
  );
}
/** Resources under the audience they are for. Those with no audience are together under "Other". */
function ResourcesByAudience({ block, data, variant }: V) {
  const groups = groupBy<D>(data.items ?? [], (r) => r.audience, "Other");
  return (
    <Section block={block} variant={variant}>
      {groups.length ? (
        <div className="pfv-groups">
          {groups.map((g) => (
            <section key={g.name} className="pfv-group">
              <h3 className="pfv-group-title">{g.name}</h3>
              <ul className="pfv-plain-list">{g.items.map((r, i) => <ResourceRow key={i} r={r} links={<ResourceLinks r={r} />} audience={false} />)}</ul>
            </section>
          ))}
        </div>
      ) : <Empty what="resources" />}
    </Section>
  );
}

/* ---------- Testimonials ---------- */

function Quote({ t, className = "" }: { t: D; className?: string }) {
  return (
    <blockquote className={className}>
      <p className="pfv-quote-text">{"\u201c"}{t.quote}{"\u201d"}</p>
      <footer className="pf-muted mt-3 text-sm">{"\u2014"} {t.author}{t.role ? `, ${t.role}` : ""}</footer>
    </blockquote>
  );
}
function TestimonialsGrid({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? (
        <div className="grid gap-4 @3xl:grid-cols-2">
          {data.items.map((t: D, i: number) => (
            <blockquote key={i} className="pf-card p-5">
              <p className="text-[1.02rem]">{"\u201c"}{t.quote}{"\u201d"}</p>
              <footer className="pf-muted mt-3 text-sm">{"\u2014"} {t.author}{t.role ? `, ${t.role}` : ""}</footer>
            </blockquote>
          ))}
        </div>
      ) : <Empty what="testimonials" />}
    </Section>
  );
}
/** One quote per row, large, with an accent edge. */
function TestimonialsStacked({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.items?.length ? <div className="pfv-quotes">{data.items.map((t: D, i: number) => <Quote key={i} t={t} className="pfv-quote" />)}</div> : <Empty what="testimonials" />}
    </Section>
  );
}
/** The first quote large across the top, the others in a grid under it. The order is the person's own. */
function TestimonialsLead({ block, data, variant }: V) {
  const [first, ...rest] = (data.items ?? []) as D[];
  return (
    <Section block={block} variant={variant}>
      {first ? (
        <div className="pfv-quotes">
          <Quote t={first} className="pfv-quote pfv-quote-lead" />
          {rest.length ? <div className="pfv-quote-grid">{rest.map((t, i) => <Quote key={i} t={t} className="pf-card pfv-quote-card" />)}</div> : null}
        </div>
      ) : <Empty what="testimonials" />}
    </Section>
  );
}

/* ---------- Links ---------- */

function LinksGrid({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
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
  );
}
/** One row per link: the name and description, the address in small type and an arrow. */
function LinksList({ block, data, variant }: V) {
  const items = ((data.items ?? []) as D[]).filter((l) => l.url);
  return (
    <Section block={block} variant={variant}>
      {items.length ? (
        <ul className="pfv-plain-list">
          {items.map((l, i) => (
            <li key={i}>
              <ExtLink href={l.url} className="pfv-plain-row pfv-link-row">
                <span className="pfv-plain-main">
                  <span className="block font-semibold pfv-title">{l.label || displayUrl(l.url)}</span>
                  {l.description ? <span className="pf-muted block text-sm">{l.description}</span> : null}
                  <span className="pf-muted pf-mono block text-xs pfv-title">{displayUrl(l.url)}</span>
                </span>
                <ArrowUpRight size={18} className="pfv-row-arrow" aria-hidden="true" />
              </ExtLink>
            </li>
          ))}
        </ul>
      ) : <Empty what="links" />}
    </Section>
  );
}
/** Every link as a button in a wrapping row, with its description in small type inside it. */
function LinksButtons({ block, data, variant }: V) {
  const items = ((data.items ?? []) as D[]).filter((l) => l.url);
  return (
    <Section block={block} variant={variant}>
      {items.length ? (
        <div className="pfv-button-row">
          {items.map((l, i) => (
            <ExtLink key={i} href={l.url} className="pf-btn-ghost pfv-link-button">
              <span className="font-semibold">{l.label || displayUrl(l.url)}</span>
              {l.description ? <span className="pfv-link-note">{l.description}</span> : null}
            </ExtLink>
          ))}
        </div>
      ) : <Empty what="links" />}
    </Section>
  );
}

export const LIST_VARIANTS: Record<string, Record<string, (p: V) => ReactNode>> = {
  experience: { "experience.timeline": ExperienceTimeline, "experience.rows": ExperienceRows, "experience.cards": ExperienceCards },
  education: { "education.list": EducationList, "education.cards": EducationCards, "education.timeline": EducationTimeline },
  achievements: { "achievements.cards": AchievementsCards, "achievements.list": AchievementsList, "achievements.grouped": AchievementsGrouped },
  repos: { "repos.grid": ReposGrid, "repos.list": ReposList, "repos.by-language": ReposByLanguage },
  publications: { "publications.list": PublicationsList, "publications.by-year": PublicationsByYear, "publications.cards": PublicationsCards },
  resources: { "resources.grid": ResourcesGrid, "resources.list": ResourcesList, "resources.by-audience": ResourcesByAudience },
  testimonials: { "testimonials.grid": TestimonialsGrid, "testimonials.stacked": TestimonialsStacked, "testimonials.lead": TestimonialsLead },
  links: { "links.grid": LinksGrid, "links.list": LinksList, "links.buttons": LinksButtons },
};
