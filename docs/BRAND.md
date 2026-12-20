# Prism · Brand

## Name and lines

| Item | Text |
|---|---|
| Product and platform | **Prism** |
| Primary tagline | **Your work has a spectrum. Let it show.** |
| Supporting statement | **One identity. Your complete professional spectrum.** |
| Description | Prism is a universal no-code portfolio platform that enables people from any profession to bring their work, credentials and accomplishments together into one interactive professional identity. |
| Concept | A prism reveals the full spectrum inside one beam of light; Prism reveals the full professional spectrum inside one person: skills, projects, experience, credentials and achievements. |

## Terminology

| Thing | Name used in the product |
|---|---|
| A user's portfolio | Prism Portfolio |
| The editor | Prism Builder |
| Templates | Prism Templates |
| The public page | Prism Profile |
| Content sections | Facets |
| Start CTA | Build your Prism |
| Publish CTA | Publish your Prism |

"Universal portfolio platform" stays as a description, not a name. Infrastructure identifiers keep the old name (`universal-portfolio` Amplify app, URL, S3 bucket, GitHub repo, localStorage key) because renaming them would create new resources or lose data.

## Visual tokens

Defined in `src/app/globals.css`.

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0d0d14` | Dark hero foundation |
| `--primary` | `oklch(0.22 0.03 275)` | Buttons and text accents on light surfaces |
| `--spectrum-1` | `#7c5cff` violet | Spectrum start |
| `--spectrum-2` | `#3b82f6` blue | |
| `--spectrum-3` | `#14b8c6` cyan | |
| `--spectrum-4` | `#f2a93b` amber | Spectrum end |
| `--spectrum` | `linear-gradient(100deg, 1 0%, 2 38%, 3 70%, 4 100%)` | The only gradient |

Rules: the spectrum appears as one word of gradient text, 2 px rules (`.spectrum-rule`), hairline borders on highlighted cards (`.spectrum-border`), step numbers and the mark. Never as a full background or on body text. The landing hero is the multi-material PRISM wordmark (`src/components/landing/wordmark-hero.tsx`) and ticker (`src/components/landing/ticker.tsx`); see `DESIGN.md` for its layout. Its motion runs only under `prefers-reduced-motion: no-preference`.

## Mark

The logo is the owner's file `prism logo.png`, processed into `public/brand/` (`prism-logo.png` full lockup, `prism-mark.png` the P, `prism-p.png` the P for the hero wordmark, `prism-wordmark.png` the PRISM letters) and `src/app/icon.png`, `apple-icon.png`, `opengraph-image.png`. `src/components/brand/prism-mark.tsx` renders it.

Portfolio themes (Minimal, Editorial, Technical, Showcase) are the user's choice and do not use the brand gradient; a Prism Profile carries only "Made with Prism" in its footer.
