import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";

const img = (name: string) => ({ key: `samples/${name}.svg`, name: `${name}.svg`, mime: "image/svg+xml", size: 1000 });

/**
 * Documents whose default projects and contact sections were rendered by the code before layouts existed, and saved to
 * tests/fixtures/golden/default-sections.json. A test compares today's markup to that file, so the default look of
 * every existing portfolio is checked against what it was, not against what the code now says it is.
 */
export function goldenDocs(): Record<string, PortfolioDoc> {
  const base = docFromPreset("blank", false);
  const profile = { ...base.profile, name: "Aarav Mehta", email: "aarav@example.com", location: "Pune, India", links: [{ label: "GitHub", url: "https://github.com/example" }, { label: "Site", url: "https://aarav.example.com/about" }] };
  const projects = (items: Record<string, unknown>[]) => createBlock("projects", "Projects", { items });
  const contact = (data: Record<string, unknown>) => createBlock("contact", "Contact", data);
  const four = [
    { title: "Lab booking app", summary: "A web app students use to book lab slots.\n\nSecond paragraph.", role: "Lead developer", methods: ["Next.js", "PostgreSQL"], outcome: "Used by 4 labs", image: img("project-lab"), url: "https://lab.example.com", repoUrl: "https://github.com/example/lab" },
    { title: "Mess feedback", summary: "Rate meals.", role: "", methods: [], outcome: "", image: null, url: "", repoUrl: "https://github.com/example/mess" },
    { title: "No links at all", summary: "", role: "Solo", methods: ["Go"], outcome: "", image: img("project-mess"), url: "", repoUrl: "" },
    { title: "Fourth", summary: "Short.", role: "", methods: [], outcome: "", image: null, url: "https://x.example.com", repoUrl: "" },
  ];
  const mk = (blocks: ReturnType<typeof createBlock>[]): PortfolioDoc => ({ ...base, profile, blocks });
  return {
    projectsFour: mk([projects(four)]),
    projectsOne: mk([projects([four[0]])]),
    projectsNone: mk([projects([])]),
    contactFull: mk([contact({ message: "Open to internships.", showEmail: true })]),
    contactNoEmail: mk([contact({ message: "Write to me on GitHub.", showEmail: false })]),
    contactEmpty: mk([contact({ message: "", showEmail: false })]),
    contactNoLinks: { ...mk([contact({ message: "Hello.", showEmail: true })]), profile: { ...profile, links: [] } },
  };
}
