/**
 * How a Prism is built, from docs/DESIGN.md: one validated document holds profile, facets and theme,
 * and both the preview and the public page read it. Flat boxes and hairlines, no shadows.
 * The single violet path is the theme, because it is the one input you can swap without touching content.
 */
const box = "flex min-h-[5.5rem] flex-col justify-center rounded-xl border-[1.5px] border-foreground bg-card px-4 py-3";

function Rail({ accent }: { accent?: boolean }) {
  return (
    <div className="flex h-[5.5rem] items-center" aria-hidden="true">
      <div className={`h-[2px] w-full ${accent ? "bg-[var(--pig-1)] h-[3px]" : "bg-foreground"}`} />
    </div>
  );
}

export function StructureDiagram() {
  return (
    <figure aria-label="Diagram: profile, facets and theme feed one document, which feeds Prism Builder and the Prism Profile">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1fr)_3.5rem_minmax(0,1fr)] md:gap-0">
        <div className="flex flex-col gap-3 md:gap-3">
          <div className={box}>
            <p className="font-heading font-semibold">Profile</p>
            <p className="text-sm text-muted-foreground">Name, headline, bio, links</p>
          </div>
          <div className={box}>
            <p className="font-heading font-semibold">Facets</p>
            <p className="text-sm text-muted-foreground">Models, drawings, papers, repos, charts</p>
          </div>
          <div className={`${box} !border-[var(--pig-1)] !border-2`}>
            <p className="font-heading font-semibold">Theme <span className="ml-1 text-sm font-medium text-[var(--pig-1)]">look only</span></p>
            <p className="text-sm text-muted-foreground">Fonts, colors, spacing. Never touches content.</p>
          </div>
        </div>

        <div className="hidden flex-col gap-3 md:flex" aria-hidden="true">
          <Rail />
          <Rail />
          <Rail accent />
        </div>
        <div className="mx-auto h-6 w-[2px] bg-foreground md:hidden" aria-hidden="true" />

        <div className="flex items-stretch">
          <div className="flex w-full flex-col justify-center rounded-xl border-[1.5px] border-foreground bg-foreground p-5 text-background">
            <p className="font-heading text-xl font-bold">One document</p>
            <p className="mt-2 text-sm text-background/85">One versioned JSON file. Each facet is checked against its own schema.</p>
          </div>
        </div>

        <div className="hidden flex-col justify-center gap-3 md:flex" aria-hidden="true">
          <Rail />
          <Rail />
        </div>
        <div className="mx-auto h-6 w-[2px] bg-foreground md:hidden" aria-hidden="true" />

        <div className="flex flex-col justify-center gap-3">
          <div className={box}>
            <p className="font-heading font-semibold">Prism Builder preview</p>
            <p className="text-sm text-muted-foreground">Live, with a phone-width frame</p>
          </div>
          <div className={box}>
            <p className="font-heading font-semibold">Prism Profile</p>
            <p className="text-sm text-muted-foreground">Public page at /p/your-name</p>
          </div>
        </div>
      </div>
    </figure>
  );
}
