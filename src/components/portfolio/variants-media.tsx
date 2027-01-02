"use client";

/* Portfolio images are signed storage URLs or static sample files, which next/image is not set up for; the section renderers use a plain img for the same reason. */
/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import { FileText } from "lucide-react";
import dynamic from "next/dynamic";
import { useAsset } from "@/components/portfolio/assets";
import { Empty, Img, Paragraphs, Section, type D, type RenderProps } from "@/components/portfolio/parts";
// The 3D viewer, the PDF reader and the chart are large. Each is fetched only when a page actually draws one, so a portfolio
// without them (most of them) downloads none of their code. They still render on the server, so the page does not jump.
const ModelViewer = dynamic(() => import("@/components/media/model-viewer").then((m) => m.ModelViewer));
const PdfViewer = dynamic(() => import("@/components/media/pdf-viewer").then((m) => m.PdfViewer));
const DataChart = dynamic(() => import("@/components/media/chart").then((m) => m.DataChart));

/**
 * Layouts of the sections built around a picture, a file, a model or a chart: equipment, 3D model, gallery, document and
 * chart. The first layout of each is the section's default and draws the markup it always had. The others arrange the
 * same content; the model, file and chart are drawn by the same viewers.
 */
type V = RenderProps & { variant?: string };

/* ---------- Equipment ---------- */

function EquipmentIntro({ data }: { data: D }) {
  return data.intro ? <p className="pf-muted mb-5 max-w-3xl">{data.intro}</p> : null;
}
function EquipmentGrid({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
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
  );
}
/** One row per machine: a small picture, the name and notes, and the specification at the end. */
function EquipmentList({ block, data, variant }: V) {
  const resolve = useAsset();
  return (
    <Section block={block} variant={variant}>
      <EquipmentIntro data={data} />
      {data.items?.length ? (
        <ul className="pfv-plain-list">
          {data.items.map((m: D, i: number) => {
            const src = resolve(m.image);
            return (
              <li key={i} className="pfv-plain-row pfv-equip-row">
                {src ? <img src={src} alt="" loading="lazy" className="pfv-equip-thumb" /> : null}
                <div className="pfv-plain-main">
                  <h3 className="pf-h3 pfv-title text-base">{m.name}</h3>
                  {m.notes ? <p className="pf-muted pfv-summary text-sm">{m.notes}</p> : null}
                </div>
                {m.spec ? <p className="pf-mono pf-accent pfv-equip-spec">{m.spec}</p> : null}
              </li>
            );
          })}
        </ul>
      ) : <Empty what="machines" />}
    </Section>
  );
}
/** A table with a column each for the machine, its specification and its notes. On a narrow page each row becomes a block. */
function EquipmentTable({ block, data, variant }: V) {
  const resolve = useAsset();
  return (
    <Section block={block} variant={variant}>
      <EquipmentIntro data={data} />
      {data.items?.length ? (
        <table className="pfv-table">
          <thead><tr><th scope="col">Machine</th><th scope="col">Specification</th><th scope="col">Notes</th></tr></thead>
          <tbody>
            {data.items.map((m: D, i: number) => {
              const src = resolve(m.image);
              return (
                <tr key={i}>
                  <th scope="row" data-label="Machine">
                    <span className="pfv-table-name">{src ? <img src={src} alt="" loading="lazy" className="pfv-equip-thumb" /> : null}<span className="pfv-title">{m.name}</span></span>
                  </th>
                  <td data-label="Specification" className="pf-mono">{m.spec}</td>
                  <td data-label="Notes" className="pf-muted">{m.notes}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : <Empty what="machines" />}
    </Section>
  );
}

/* ---------- 3D model ---------- */

function ModelStage({ block, data }: { block: RenderProps["block"]; data: D }) {
  const resolve = useAsset();
  const url = resolve(data.model);
  return url ? (
    <ModelViewer url={url} mime={data.model?.mime ?? ""} fileName={data.model?.name ?? ""} posterUrl={resolve(data.poster)} color={data.color} autoRotate={data.autoRotate} alt={block.title || "3D model"} />
  ) : <div className="pf-card pf-muted flex aspect-[16/10] items-center justify-center text-sm">Upload a .glb or .stl model to show it here.</div>;
}
function ModelSpecs({ specs }: { specs?: D[] }) {
  if (!specs?.length) return null;
  return (
    <dl className="pf-card text-sm">
      {specs.map((s, i) => (
        <div key={i} className="flex justify-between gap-4 px-4 py-2.5" style={{ borderTop: i ? "1px solid var(--pf-border)" : 0 }}>
          <dt className="pf-muted pf-mono text-xs uppercase">{s.label}</dt><dd className="text-right font-medium">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
function ModelSide({ block, data, variant }: V) {
  return (
    <Section block={block} wide variant={variant}>
      <div className="grid gap-6 @3xl:grid-cols-[2fr_1fr] pf-split">
        <ModelStage block={block} data={data} />
        <div className="space-y-4">
          {data.caption ? <Paragraphs text={data.caption} /> : null}
          <ModelSpecs specs={data.specs} />
          {data.model?.name ? <p className="pf-muted pf-mono text-xs">{data.model.name}</p> : null}
        </div>
      </div>
    </Section>
  );
}
/** The model across the full width, with the caption and the specifications side by side under it. */
function ModelStacked({ block, data, variant }: V) {
  const hasBelow = data.caption || data.specs?.length;
  return (
    <Section block={block} wide variant={variant}>
      <div className="pfv-model">
        <ModelStage block={block} data={data} />
        {hasBelow ? (
          <div className="pfv-model-below">
            {data.caption ? <Paragraphs text={data.caption} /> : null}
            <ModelSpecs specs={data.specs} />
          </div>
        ) : null}
        {data.model?.name ? <p className="pf-muted pf-mono text-xs">{data.model.name}</p> : null}
      </div>
    </Section>
  );
}
/** The caption above the model, and the specifications as a strip of tiles under it. */
function ModelStrip({ block, data, variant }: V) {
  return (
    <Section block={block} wide variant={variant}>
      <div className="pfv-model">
        {data.caption ? <div className="max-w-3xl"><Paragraphs text={data.caption} /></div> : null}
        <ModelStage block={block} data={data} />
        {data.specs?.length ? (
          <dl className="pfv-spec-strip">
            {data.specs.map((s: D, i: number) => <div key={i} className="pf-card pfv-spec-tile"><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
          </dl>
        ) : null}
        {data.model?.name ? <p className="pf-muted pf-mono text-xs">{data.model.name}</p> : null}
      </div>
    </Section>
  );
}

/* ---------- Gallery ---------- */

function GalleryGrid({ block, data, variant }: V) {
  return (
    <Section block={block} wide variant={variant}>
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
  );
}
/** Images keep their own proportions and pack into columns, so tall and wide pictures sit together without cropping. */
function GalleryMasonry({ block, data, variant }: V) {
  return (
    <Section block={block} wide variant={variant}>
      {data.items?.length ? (
        <div className={`pfv-masonry${data.columns === "2" ? " is-two" : ""}`}>
          {data.items.map((g: D, i: number) => (
            <figure key={i} className="pf-card pfv-masonry-item">
              <Img asset={g.image} alt={g.caption || ""} className="block h-auto w-full" />
              {g.caption ? <figcaption className="pf-muted px-3 py-2 text-sm">{g.caption}</figcaption> : null}
            </figure>
          ))}
        </div>
      ) : <Empty what="images" />}
    </Section>
  );
}
/** The first image wide across the top and the rest in a grid under it. The order is the person's own. */
function GalleryLead({ block, data, variant }: V) {
  const [first, ...rest] = (data.items ?? []) as D[];
  return (
    <Section block={block} wide variant={variant}>
      {first ? (
        <div className="pfv-gallery-lead">
          <figure className="pf-card">
            <Img asset={first.image} alt={first.caption || ""} className="pfv-lead-image" />
            {first.caption ? <figcaption className="pf-muted px-3 py-2 text-sm">{first.caption}</figcaption> : null}
          </figure>
          {rest.length ? (
            <div className={`pfv-gallery-rest${data.columns === "2" ? " is-two" : ""}`}>
              {rest.map((g, i) => (
                <figure key={i} className="pf-card">
                  <Img asset={g.image} alt={g.caption || ""} className="aspect-[4/3] w-full object-cover" />
                  {g.caption ? <figcaption className="pf-muted px-3 py-2 text-sm">{g.caption}</figcaption> : null}
                </figure>
              ))}
            </div>
          ) : null}
        </div>
      ) : <Empty what="images" />}
    </Section>
  );
}

/* ---------- Document ---------- */

function DocViewer({ data }: { data: D }) {
  const url = useAsset()(data.file);
  return url ? <PdfViewer url={url} fileName={data.file?.name || "document.pdf"} allowDownload={data.allowDownload} /> : <div className="pf-card pf-muted p-8 text-center text-sm">Upload a PDF to preview it here.</div>;
}
function DocumentViewer({ block, data, variant }: V) {
  const url = useAsset()(data.file);
  return (
    <Section block={block} variant={variant}>
      {data.description ? <p className="pf-muted mb-4">{data.description}</p> : null}
      {url ? <PdfViewer url={url} fileName={data.file?.name || "document.pdf"} allowDownload={data.allowDownload} /> : <div className="pf-card pf-muted p-8 text-center text-sm">Upload a PDF to preview it here.</div>}
    </Section>
  );
}
/** No embedded viewer: a card with the file name, the description and a button that opens the PDF. */
function DocumentCard({ block, data, variant }: V) {
  const url = useAsset()(data.file);
  const name = data.file?.name || "document.pdf";
  return (
    <Section block={block} variant={variant}>
      {url ? (
        <div className="pf-card pfv-doc-card">
          <span className="pfv-doc-icon" aria-hidden="true"><FileText size={28} /></span>
          <div className="pfv-doc-body">
            <h3 className="pf-h3 pfv-title">{name}</h3>
            {data.description ? <p className="pf-muted pfv-summary">{data.description}</p> : null}
            <div className="pfv-actions">
              <a href={url} target="_blank" rel="noopener noreferrer" className="pf-btn" aria-label={`Open ${name}`}>Open PDF</a>
              {data.allowDownload ? <a href={url} download={name} className="pf-btn-ghost" aria-label={`Download ${name}`}>Download</a> : null}
            </div>
          </div>
        </div>
      ) : <div className="pf-card pf-muted p-8 text-center text-sm">Upload a PDF to preview it here.</div>}
    </Section>
  );
}
/** The description in a narrow column beside the viewer. */
function DocumentSplit({ block, data, variant }: V) {
  return (
    <Section block={block} wide variant={variant}>
      <div className={`pfv-doc-split${data.description ? " has-text" : ""}`}>
        {data.description ? <p className="pf-muted pfv-summary pfv-doc-text">{data.description}</p> : null}
        <DocViewer data={data} />
      </div>
    </Section>
  );
}

/* ---------- Chart ---------- */

function ChartStacked({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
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
  );
}
/** The chart on one side and the key numbers stacked on the other. */
function ChartSide({ block, data, variant }: V) {
  const hasKpis = Boolean(data.kpis?.length);
  return (
    <Section block={block} variant={variant}>
      <div className={`pfv-chart-side${hasKpis ? " has-kpis" : ""}`}>
        <div className="pfv-chart-main">
          <DataChart type={data.chartType} points={data.points ?? []} unit={data.unit} title={data.chartTitle} />
          {data.source ? <p className="pf-muted mt-2 text-xs">Source: {data.source}</p> : null}
        </div>
        {hasKpis ? (
          <dl className="pfv-kpi-column">
            {data.kpis.map((k: D, i: number) => (
              <div key={i} className="pf-card pfv-kpi"><dt>{k.label}</dt><dd className="pfv-kpi-value">{k.value}</dd>{k.note ? <dd className="pfv-kpi-note">{k.note}</dd> : null}</div>
            ))}
          </dl>
        ) : null}
      </div>
    </Section>
  );
}
/** The key numbers large in a row, separated by rules and not boxed, with the chart under them. */
function ChartStrip({ block, data, variant }: V) {
  return (
    <Section block={block} variant={variant}>
      {data.kpis?.length ? (
        <dl className="pfv-kpi-strip">
          {data.kpis.map((k: D, i: number) => (
            <div key={i}><dt>{k.label}</dt><dd className="pfv-kpi-value">{k.value}</dd>{k.note ? <dd className="pfv-kpi-note">{k.note}</dd> : null}</div>
          ))}
        </dl>
      ) : null}
      <DataChart type={data.chartType} points={data.points ?? []} unit={data.unit} title={data.chartTitle} />
      {data.source ? <p className="pf-muted mt-2 text-xs">Source: {data.source}</p> : null}
    </Section>
  );
}

export const MEDIA_VARIANTS: Record<string, Record<string, (p: V) => ReactNode>> = {
  equipment: { "equipment.grid": EquipmentGrid, "equipment.list": EquipmentList, "equipment.table": EquipmentTable },
  model3d: { "model3d.side": ModelSide, "model3d.stacked": ModelStacked, "model3d.strip": ModelStrip },
  gallery: { "gallery.grid": GalleryGrid, "gallery.masonry": GalleryMasonry, "gallery.lead": GalleryLead },
  document: { "document.viewer": DocumentViewer, "document.card": DocumentCard, "document.split": DocumentSplit },
  chart: { "chart.stacked": ChartStacked, "chart.side": ChartSide, "chart.strip": ChartStrip },
};
