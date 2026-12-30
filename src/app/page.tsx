import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { PrismMark } from "@/components/brand/prism-mark";
import { WordmarkHero } from "@/components/landing/wordmark-hero";
import { Ticker } from "@/components/landing/ticker";
import { StructureDiagram } from "@/components/landing/structure-diagram";
import { presets } from "@/lib/presets";
import { themeMap } from "@/lib/themes";

const facets = [
  { name: "3D models", types: "GLB · STL", text: "Visitors rotate, zoom, explode an assembly part by part and go full screen." },
  { name: "Drawings and documents", types: "PDF", text: "Multi-page drawings, reports, lesson plans and papers, readable inside the page." },
  { name: "Charts and KPIs", types: "CSV", text: "Type values or paste a CSV. Bar, line or pie, in the colors of your theme." },
  { name: "GitHub projects", types: "github.com", text: "Pull public repositories by username, then choose what shows." },
  { name: "Publications", types: "DOI", text: "Authors, venue and year, with a link to the paper." },
  { name: "Galleries", types: "PNG · JPEG · WebP", text: "Render sets, site photos or drawings with captions." },
];

const steps = [
  { verb: "Pick", text: "A Prism Template for your profession, or the Winter Wrap." },
  { verb: "Add", text: "Models, drawings, papers and projects in Prism Builder. Reorder by drag or keyboard." },
  { verb: "Switch", text: "Themes as often as you like. Your content never changes." },
  { verb: "Publish", text: "To a Prism Profile at /p/your-name." },
];

const btn = "inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold transition-colors";
const btnWhiteLine = `${btn} border-2 border-white text-white hover:bg-white hover:text-[var(--ink)]`;

export default function Home() {
  const wrap = presets.find((p) => p.id === "winter-wrap")!;
  const blank = presets.find((p) => p.id === "blank");
  const list = [...presets.filter((p) => p.id !== "winter-wrap" && p.id !== "blank"), ...(blank ? [blank] : [])];
  return (
    <div className="min-h-dvh">
      {/* Top of the page, after the Tigranz reference: near-black nav, one big wordmark, a ticker, then the reel area for the headline. */}
      <div className="bg-[#090a0c] text-white">
        <SiteHeader tone="dark" />
        <section
          id="home"
          aria-label="Prism"
          className="scroll-mt-[200px] px-5 pb-8 pt-[72px] min-[809px]:px-[60px] min-[809px]:pb-10 min-[1024px]:px-[120px] min-[1024px]:pb-[55px] min-[1024px]:pt-[72px] min-[1280px]:px-[140px] min-[1280px]:pb-20"
        >
          <div className="relative mx-auto aspect-[1.85529] w-full max-w-[1200px] overflow-hidden">
            <WordmarkHero className="absolute left-1/2 top-1/2 w-[91%] -translate-x-1/2 -translate-y-1/2 min-[1024px]:max-[1279px]:w-[87%]" />
          </div>
        </section>
        <Ticker />        <section className="bg-black px-4 py-20 text-center sm:py-28">
          <h1 className="font-heading mx-auto max-w-4xl text-[2.6rem] font-medium leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
            Your work has a <em className="font-medium italic text-[var(--pig-4)]">spectrum.</em> Let it show.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white sm:text-lg">
            Prism is a no-code portfolio platform for people whose work does not fit a résumé: a developer&apos;s repositories, an engineer&apos;s CAD assembly
            you can pull apart, a teacher&apos;s lessons, a researcher&apos;s papers. One page, one link.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/editor" className={`${btn} btn-accent`}>Build your Prism</Link>
            <Link href="/examples/mechanical" className={btnWhiteLine}>Open a CAD engineer&apos;s Prism Profile</Link>
          </div>
          <p className="mt-4 text-sm text-white">Prism Builder works without an account. Sign up only to save and publish.</p>
        </section>
      </div>

      <main>        {/* Steps: four pigment panels, each rising in on scroll. */}
        <section aria-labelledby="steps-h" className="mt-16 sm:mt-24">
          <div className="mx-auto max-w-6xl px-4 pb-8">
            <h2 id="steps-h" className="font-heading max-w-2xl text-4xl font-medium tracking-tight sm:text-5xl">From a blank page to a link <em className="italic">you can send</em></h2>
          </div>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.verb} data-p={i + 1} className="pig-panel grain reveal flex min-h-64 flex-col justify-between gap-10 p-6 sm:p-8 lg:min-h-96">
                <h3 className="font-heading text-5xl font-medium sm:text-6xl">{s.verb}</h3>
                <p className="text-base leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Facets: a serif index, each row floods with a pigment on hover. */}
        <section aria-labelledby="facets-h" className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-end">
            <h2 id="facets-h" className="font-heading text-4xl font-medium tracking-tight sm:text-6xl">Facets show <em className="italic">the work itself</em></h2>
            <p className="max-w-md text-base leading-relaxed">
              A facet is one part of your Prism. Add the ones your work needs, in any order. Credentials show as self-reported unless you add a source link,
              and a link is shown as a source, never as verification.
            </p>
          </div>
          <ul className="-mx-4 mt-12 border-t-2 border-foreground">
            {facets.map((f, i) => (
              <li key={f.name} data-p={(i % 4) + 1} className="facet-row pig-flood grid gap-3 border-b border-foreground px-4 py-6 sm:grid-cols-[minmax(0,6fr)_minmax(0,5fr)_11rem] sm:items-center sm:gap-x-8">
                <h3 className="font-heading text-3xl font-medium sm:text-5xl">{f.name}</h3>
                <p className="text-sm leading-relaxed sm:text-base">{f.text}</p>
                <span data-p={((i + 1) % 4) + 1} className="pig-chip w-fit whitespace-nowrap rounded-md px-2.5 py-1 font-mono text-xs font-medium sm:justify-self-end">{f.types}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Structure: why switching a theme never changes content. */}
        <section aria-labelledby="doc-h" className="border-y bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
            <div className="max-w-2xl">
              <h2 id="doc-h" className="font-heading text-4xl font-medium tracking-tight sm:text-5xl">One document, <em className="italic">many looks</em></h2>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                Your Prism is one document with three parts. The theme only decides how it looks, so you can try every theme and nothing you wrote moves.
              </p>
            </div>
            <div className="reveal mt-12"><StructureDiagram /></div>
          </div>
        </section>

        {/* Templates: one pigment strip per template. */}
        <section id="templates" aria-labelledby="templates-h" className="scroll-mt-16 pt-16 sm:pt-24">
          <div className="mx-auto max-w-6xl px-4 pb-8">
            <h2 id="templates-h" className="font-heading text-4xl font-medium tracking-tight sm:text-6xl">Prism <em className="italic">Templates</em></h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed">Each template is a starting set of facets for one profession. Every facet works in every template, and every template works in every theme. The examples use fictional demo people.</p>
          </div>
          <ul>
            {list.map((p, i) => (
              <li key={p.id} data-p={(i % 4) + 1} className="strip pig">
                <div className="mx-auto grid max-w-6xl gap-x-8 gap-y-4 px-4 py-8 sm:py-10 md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_16rem] md:items-center">
                  <div>
                    <h3 className="strip-title font-heading text-3xl font-medium sm:text-5xl">{p.name}</h3>
                    <p className="mt-2 text-sm sm:text-base">{p.audience}</p>
                  </div>
                  <p className="text-sm leading-relaxed sm:text-base">
                    <span className="font-semibold">Signature facet.</span> {p.signature}
                    <span className="mt-1 block text-sm">{themeMap[p.theme.id].name} theme</span>
                  </p>
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <Link href={`/editor?preset=${p.id}`} className={`${btn} pig-solid`}>Use template</Link>
                    {p.id !== "blank" ? <Link href={`/examples/${p.id}`} className={`${btn} pig-ghost`}>View example</Link> : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Winter Wrap: the one ink band. */}
        <section aria-labelledby="wrap-h" className="ink-band">
          <div className="grid h-3 grid-cols-4" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => <div key={n} data-p={n} className="pig" />)}
          </div>
          <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
            <h2 id="wrap-h" className="font-heading max-w-3xl text-4xl font-medium leading-tight tracking-tight sm:text-6xl">{wrap.name}</h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-white">
              Close out the year with a Prism of what you made: highlights, your numbers month by month, milestones and plans for 2027.
              Share it over the holidays, then add profession facets when placement season starts. Same content, different template.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/editor?preset=winter-wrap" className={`${btn} btn-accent`}>Build my 2026 Prism</Link>
              <Link href="/examples/winter-wrap" className={btnWhiteLine}>See the Winter Wrap example</Link>
            </div>
          </div>
        </section>
      </main>
      <footer>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm">
          <span className="inline-flex items-center gap-2"><PrismMark size={22} /> Prism, built by DeadCode Labs. Runs on AWS: DynamoDB, Amazon S3 and Bedrock.</span>
          <span>MIT License</span>
        </div>
      </footer>
    </div>
  );
}
