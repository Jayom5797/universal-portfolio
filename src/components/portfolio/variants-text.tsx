"use client";

/* Portfolio images are signed storage URLs or static sample files, which next/image is not set up for; the section renderers use a plain img for the same reason. */
/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import { useAsset } from "@/components/portfolio/assets";
import { Chips, Empty, Img, Paragraphs, Section, paragraphsOf, type D, type RenderProps } from "@/components/portfolio/parts";

/**
 * Layouts of the text sections: about, text, skills and the case study. The first layout of each is the section's default
 * and draws the markup it always had. The others only arrange what the person wrote; no text is added, cut or reordered.
 * See variants.tsx for how a layout is chosen.
 */
type V = RenderProps & { variant?: string };

/* ---------- About ---------- */

function AboutProse({ block, data, variant }: V) {
  return <Section block={block} variant={variant}><div className="max-w-3xl text-[1.05rem]"><Paragraphs text={data.body} /></div></Section>;
}
/** The heading sits in a narrow column beside the text (the arrangement is in the stylesheet). */
function AboutAside({ block, data, variant }: V) {
  return <Section block={block} variant={variant}><div className="pfv-aside-body text-[1.05rem]"><Paragraphs text={data.body} /></div></Section>;
}
/** The first paragraph is the lead, set large; the paragraphs after it run in columns on a wide page. */
function AboutLead({ block, data, variant }: V) {
  const [lead, ...rest] = paragraphsOf(data.body);
  return (
    <Section block={block} variant={variant}>
      {lead ? <p className="pfv-lead whitespace-pre-line">{lead}</p> : null}
      {rest.length ? <div className="pfv-columns pf-prose">{rest.map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div> : null}
    </Section>
  );
}

/* ---------- Text ---------- */

function TextProse({ block, data, variant }: V) {
  return <Section block={block} variant={variant}><div className="max-w-3xl"><Paragraphs text={data.body} /></div></Section>;
}
function TextColumns({ block, data, variant }: V) {
  return <Section block={block} variant={variant}><div className="pfv-columns pf-prose">{paragraphsOf(data.body).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div></Section>;
}
/** The text set apart in a panel with an accent edge, a little larger than body text. */
function TextCallout({ block, data, variant }: V) {
  return <Section block={block} variant={variant}>{data.body ? <div className="pfv-callout"><Paragraphs text={data.body} /></div> : null}</Section>;
}

/* ---------- Skills ---------- */

function SkillsGroups({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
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
  );
}
/** One row per group: the group's name in a column on the left and its skills beside it. */
function SkillsRows({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.groups?.length ? (
        <ul className="pfv-skill-rows">
          {data.groups.map((g: D, i: number) => (
            <li key={i} className={`pfv-skill-row${g.name ? "" : " is-unnamed"}`}>
              {g.name ? <h3 className="pfv-skill-name">{g.name}</h3> : null}
              <Chips items={g.items} />
            </li>
          ))}
        </ul>
      ) : <Empty what="skills" />}
    </Section>
  );
}
/** Each group in its own card. */
function SkillsCards({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.groups?.length ? (
        <div className="pfv-skill-cards">
          {data.groups.map((g: D, i: number) => (
            <div key={i} className="pf-card pfv-skill-card">
              {g.name ? <h3 className="pf-h3 pfv-title">{g.name}</h3> : null}
              <Chips items={g.items} />
            </div>
          ))}
        </div>
      ) : <Empty what="skills" />}
    </Section>
  );
}

/* ---------- Case study ---------- */

/** The written parts of a case study that have text, in the order they are told. */
const told = (data: D): [string, string][] => ([["Context", data.context], ["Approach", data.approach], ["Outcome", data.outcome]] as [string, string][]).filter(([, text]) => text);

function CaseSplit({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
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
  );
}

function CaseFacts({ facts }: { facts?: D[] }) {
  if (!facts?.length) return null;
  return (
    <dl className="pfv-case-facts">
      {facts.map((f, i) => <div key={i}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
    </dl>
  );
}

/** The story told top to bottom: the image across the top, the key facts in a strip, then each part with its label beside it. */
function CaseNarrative({ block, data, variant }: V) {
  const resolve = useAsset();
  const src = resolve(data.image);
  return (
    <Section block={block} variant={variant}>
      <article className="pfv-case">
        {src ? <img src={src} alt={data.heading || ""} loading="lazy" className="pfv-case-image" /> : null}
        {data.heading ? <h3 className="pf-h3 pfv-case-title pfv-title">{data.heading}</h3> : null}
        {data.role ? <p className="pf-accent text-sm font-medium">Role: {data.role}</p> : null}
        <CaseFacts facts={data.facts} />
        {told(data).map(([label, text]) => (
          <div key={label} className="pfv-case-part"><h4 className="pfv-case-label">{label}</h4><Paragraphs text={text} /></div>
        ))}
        <Chips items={data.tools} />
      </article>
    </Section>
  );
}

/** The title and image first, then the parts side by side as three columns, with the facts and tools underneath. */
function CaseColumns({ block, data, variant }: V) {
  const resolve = useAsset();
  const src = resolve(data.image);
  const parts = told(data);
  return (
    <Section block={block} variant={variant}>
      <article className="pfv-case-cols">
        <header className={`pfv-case-head${src ? " has-media" : ""}`}>
          <div>
            {data.heading ? <h3 className="pf-h3 pfv-case-title pfv-title">{data.heading}</h3> : null}
            {data.role ? <p className="pf-accent mt-2 text-sm font-medium">Role: {data.role}</p> : null}
            <Chips items={data.tools} className="mt-3" />
          </div>
          {src ? <img src={src} alt="" loading="lazy" className="pfv-case-image" /> : null}
        </header>
        {parts.length ? (
          <div className="pfv-case-grid">
            {parts.map(([label, text]) => <section key={label} className="pf-card pfv-case-card"><h4 className="pfv-case-label">{label}</h4><Paragraphs text={text} /></section>)}
          </div>
        ) : null}
        <CaseFacts facts={data.facts} />
      </article>
    </Section>
  );
}

export const TEXT_VARIANTS: Record<string, Record<string, (p: V) => ReactNode>> = {
  about: { "about.prose": AboutProse, "about.aside": AboutAside, "about.lead": AboutLead },
  text: { "text.prose": TextProse, "text.columns": TextColumns, "text.callout": TextCallout },
  skills: { "skills.groups": SkillsGroups, "skills.rows": SkillsRows, "skills.cards": SkillsCards },
  caseStudy: { "case-study.split": CaseSplit, "case-study.narrative": CaseNarrative, "case-study.columns": CaseColumns },
};
