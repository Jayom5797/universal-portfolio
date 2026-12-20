# Winter Hacks submission

## Write-up

**Prism: your work has a spectrum. Let it show.**

One identity. Your complete professional spectrum. Prism is a universal no-code portfolio platform that enables people from any profession to bring their work, credentials and accomplishments together into one interactive professional identity.

**Who it is for and why this season.** Students and early-career professionals in every field, at the moment their winter starts: the year is ending and placement and internship applications open around the winter break. A mechanical engineering student has CAD models but no way to show them on a web page; a teacher has lesson plans; a researcher has papers. Prism gives each of them facets for the work they actually have, and a Prism Profile link to send.

**The seasonal hook: Winter Wrap · My 2026.** A year-in-review template built from the same blocks: highlights, a month-by-month chart of anything you tracked, milestones and plans for 2027. Share it with friends over the holidays; when applications open, add a profession template's sections and change the theme. The content stays.

**What works today.**
- Templates for developers, CAD engineers, architects, researchers, teachers, analysts, Winter Wrap and a blank start, each with a fictional demo example.
- A no-code editor: add, edit, reorder (mouse or keyboard), hide, duplicate and delete sections; four themes with light and dark modes; desktop and phone preview.
- Interactive blocks: GLB and STL models visitors can rotate and zoom, PDF previews, charts from values or pasted CSV, GitHub repository import, publications with DOI links.
- Guest mode with no sign-up, then accounts, cloud drafts, uploads, and publishing to `/p/<name>`.

**Where AWS fits.**
- **AWS Amplify Gen 3 hosting** builds and serves the Next.js app, including the server-rendered public pages.
- **Amplify Gen 3 auth and managed Postgres** hold accounts and drafts. Row level security keeps drafts owner-only; published snapshots are a separate table anyone can read.
- **Amazon S3** stores uploads in a private bucket. Browsers upload directly with presigned POSTs whose policy fixes the file type and the size limit; the server checks each file's signature and deletes anything invalid; pages read files through short-lived signed URLs.

**Honest limits.** Email verification is off so judges can sign up instantly. Removed uploads are not yet deleted from S3. STEP and other native CAD formats are not converted; export GLB or STL.

## Demo video script (under 3 minutes)

| Time | Show | Say |
|---|---|---|
| 0:00–0:15 | Landing page | "Winter is placement season. Your work is in repos, CAD files and PDFs, and none of it fits a résumé. Prism puts it in one identity, for any profession, with no code. Your work has a spectrum. Let it show." |
| 0:15–0:35 | Templates grid, open the CAD example, rotate the gear model, scroll to the STL and PDF | "Templates choose what to show. This mechanical engineer's page has a model you can actually turn." |
| 0:35–1:05 | "Try the editor" as a guest, Developer template, edit name, GitHub import of a real username, reorder with the keyboard, hide a section | "No sign-up to try it. Import public repos, reorder sections, hide what you don't need." |
| 1:05–1:20 | Theme tab: Minimal → Editorial → dark | "Themes change the look only. Every word stays where it was." |
| 1:20–1:45 | Winter Wrap example, then the template in the editor | "For the season: Winter Wrap, your 2026 in one page. Share it over the holidays, turn it into a hiring page in January." |
| 1:45–2:25 | Sign up, create from the CAD template, upload a GLB, try a fake file (error), Publish, open `/p/<name>` in a private window | "Sign in to upload and publish. The file goes straight to Amazon S3, the server checks it's a real model, and nothing is public until you publish." |
| 2:25–2:50 | Architecture diagram from the README | "It runs on AWS Amplify Gen 3: hosting, sign-in and Postgres with row level security, plus a private S3 bucket with signed URLs." |
| 2:50–3:00 | Public page on a phone width | "One identity. Your complete professional spectrum. Prism, by DeadCode Labs." |

## Submission checklist

| Item | Status |
|---|---|
| Public GitHub repository | Not created yet: needs the owner's go-ahead to commit and publish |
| Write-up | This file |
| Demo video under 3 minutes | Script above; recording is a manual step |
| Live URL | See final report |
| Student verification on AWS Builder Center | Each team member, manual |
