// Generates fictional test résumés (PDF and DOCX) for the Prism AI end-to-end test.
// Every person, employer and number here is invented test data, not a real person.
// Run from a folder where `playwright` and `docx` resolve:  node tests/fixtures/make-resumes.cjs
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { Document, Packer, Paragraph, HeadingLevel, TextRun } = require("docx");

const out = path.join(__dirname, "resumes");
fs.mkdirSync(out, { recursive: true });

const people = [
  {
    file: "dev-arjun-nair.pdf", name: "Arjun Nair", title: "Software Engineer", email: "arjun.nair.test@example.com",
    summary: "Backend-leaning full-stack engineer who builds APIs and internal tools.",
    experience: [["Software Engineer", "Kestrel Labs", "Jul 2024", "Present", "Built a payments reconciliation service in Go and PostgreSQL; moved nightly batch jobs to AWS Lambda."], ["Engineering Intern", "Bluefin Systems", "May 2023", "Jul 2023", "Wrote React dashboards for warehouse operations."]],
    education: [["B.Tech, Computer Science", "Coastal Institute of Technology", "2020", "2024"]],
    skills: ["Go", "TypeScript", "React", "PostgreSQL", "AWS Lambda", "Docker"],
    projects: [["ledger-diff", "Command-line tool that compares two CSV ledgers and reports mismatches. Written in Go."], ["StudyRoom", "Web app for booking library study rooms, built with Next.js."]],
    extra: [["Certifications", ["AWS Certified Developer – Associate (2025)"]]],
  },
  {
    file: "mech-kavya-reddy.pdf", name: "Kavya Reddy", title: "Mechanical Design Engineer", email: "kavya.reddy.test@example.com",
    summary: "Mechanical design engineer focused on fixtures, sheet-metal enclosures and design for manufacturing.",
    experience: [["Design Engineer", "Torque Forge Pvt Ltd", "Aug 2023", "Present", "Designed welding fixtures and sheet-metal enclosures in SolidWorks; released 2D drawings with GD&T."], ["Graduate Trainee", "Arcline Motors", "Jun 2022", "Jul 2023", "Supported tolerance stack-up studies for a gearbox housing."]],
    education: [["B.E., Mechanical Engineering", "Deccan College of Engineering", "2018", "2022"]],
    skills: ["SolidWorks", "ANSYS Mechanical", "GD&T", "Sheet metal design", "DFM"],
    projects: [["Modular welding fixture", "Fixture for three bracket variants with quick-change locating pins."], ["Battery enclosure", "IP54 sheet-metal enclosure for a 48 V battery pack."]],
    extra: [["Achievements", ["Best Final-Year Project, Mechanical Department (2022)"]]],
  },
  {
    file: "teach-meera-joshi.docx", name: "Meera Joshi", title: "Mathematics Teacher", email: "meera.joshi.test@example.com",
    summary: "Secondary-school mathematics teacher who uses puzzles and real data in lessons.",
    experience: [["Mathematics Teacher (Grades 8–10)", "Greenfield Public School", "Jun 2019", "Present", "Teaches algebra and geometry; started the school's maths puzzle club."], ["Tutor", "Self-employed", "2017", "2019", "Tutored board-exam students in mathematics."]],
    education: [["B.Ed.", "Pune Teachers College", "2018", "2019"], ["M.Sc., Mathematics", "Savitri University", "2015", "2017"]],
    skills: ["Algebra", "Geometry", "Lesson planning", "GeoGebra", "Classroom assessment"],
    projects: [["Maths in the Market", "A lesson series where students analyse vegetable prices from a local market."]],
    extra: [["Certifications", ["CTET Paper II (2019)"]]],
  },
  {
    file: "research-sameer-khan.docx", name: "Dr. Sameer Khan", title: "Postdoctoral Researcher, Climate Science", email: "sameer.khan.test@example.com",
    summary: "Researcher studying monsoon rainfall variability with statistical downscaling.",
    experience: [["Postdoctoral Researcher", "Institute for Earth Systems", "2024", "Present", "Downscaling of regional monsoon rainfall projections."]],
    education: [["PhD, Atmospheric Science", "Himalayan University", "2019", "2024"], ["M.Sc., Physics", "Lakeview University", "2017", "2019"]],
    skills: ["Python", "xarray", "Statistical downscaling", "Climate model evaluation"],
    projects: [],
    extra: [["Publications", ["S. Khan, R. Iyer. Statistical downscaling of monsoon onset dates. Journal of Regional Climate (test entry), 2025. DOI 10.5555/test.2025.001"]]],
  },
];

function html(p) {
  const sec = (t, body) => `<h2>${t}</h2>${body}`;
  return `<html><body style="font-family:Arial;font-size:11pt;margin:36px">
<h1 style="margin:0">${p.name}</h1><p>${p.title} · ${p.email}</p><p>${p.summary}</p>
${sec("Experience", p.experience.map(([r, o, s, e, d]) => `<p><b>${r}</b>, ${o} (${s} – ${e})<br>${d}</p>`).join(""))}
${sec("Education", p.education.map(([d, i, s, e]) => `<p>${d}, ${i} (${s} – ${e})</p>`).join(""))}
${sec("Skills", `<p>${p.skills.join(", ")}</p>`)}
${p.projects.length ? sec("Projects", p.projects.map(([t, d]) => `<p><b>${t}</b>: ${d}</p>`).join("")) : ""}
${p.extra.map(([t, items]) => sec(t, items.map((x) => `<p>${x}</p>`).join(""))).join("")}
<p style="color:#888;font-size:8pt">Fictional test résumé for software testing.</p></body></html>`;
}

function docx(p) {
  const P = (text, bold) => new Paragraph({ children: [new TextRun({ text, bold })] });
  const H = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });
  const children = [new Paragraph({ text: p.name, heading: HeadingLevel.HEADING_1 }), P(`${p.title} · ${p.email}`), P(p.summary), H("Experience")];
  for (const [r, o, s, e, d] of p.experience) children.push(P(`${r}, ${o} (${s} – ${e})`, true), P(d));
  children.push(H("Education"), ...p.education.map(([d, i, s, e]) => P(`${d}, ${i} (${s} – ${e})`)));
  children.push(H("Skills"), P(p.skills.join(", ")));
  if (p.projects.length) children.push(H("Projects"), ...p.projects.map(([t, d]) => P(`${t}: ${d}`)));
  for (const [t, items] of p.extra) children.push(H(t), ...items.map((x) => P(x)));
  children.push(P("Fictional test résumé for software testing."));
  return new Document({ sections: [{ children }] });
}

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage();
  for (const p of people) {
    const target = path.join(out, p.file);
    if (p.file.endsWith(".pdf")) { await page.setContent(html(p)); fs.writeFileSync(target, await page.pdf({ format: "A4" })); }
    else fs.writeFileSync(target, await Packer.toBuffer(docx(p)));
    fs.writeFileSync(target.replace(/\.(pdf|docx)$/, ".json"), JSON.stringify(p, null, 2));
    console.log("wrote", p.file);
  }
  await b.close();
})();
