# US1.2 record: fonts

Measured on 2026-12-17 with `build/fonts-check.mjs` (Chromium, Firefox, WebKit; Node 26 locally), written on Sonnet 5.5, reviewed by `sdd-reviewer` on Opus 5.5.

## Files

Taken once from `fonts.googleapis.com` css2 (`Geist:wght@400..700`, `Geist+Mono:wght@400..700`, a Safari user agent), the `latin` and `cyrillic` subsets, and `OFL.txt` from `github.com/google/fonts` (`ofl/geist`). The owner agreed to the one-time fetch on 2026-12-17.

| file                        | bytes | version          | source                             |
| --------------------------- | ----- | ---------------- | ---------------------------------- |
| `geist-latin.woff2`         | 29288 | Geist 1.800      | `fonts.gstatic.com/s/geist/v5`     |
| `geist-cyrillic.woff2`      | 14900 | Geist 1.800      | `fonts.gstatic.com/s/geist/v5`     |
| `geist-mono-latin.woff2`    | 23108 | Geist Mono 1.701 | `fonts.gstatic.com/s/geistmono/v6` |
| `geist-mono-cyrillic.woff2` | 12872 | Geist Mono 1.701 | `fonts.gstatic.com/s/geistmono/v6` |

Total 88168 bytes. The English home page downloads the two Latin files (52396 bytes), the Russian one all four. The SHA-256 of each file is pinned in `packages/site/tests/app/theme.test.ts`.

## Size against `redesign` (`9f3587f`)

Site CSS: 17349 to 18348 bytes (+999), gzip 4369 to 4588 (+219). Script: unchanged. Library rows of `npm run size`: unchanged.

## Layout shift (AC-04)

Chromium only (the other two engines do not report `layout-shift`), the home page at 1280x800, no input: font requests blocked 0.0000; each font request delayed by 4 s 0.0004. Raw: `captures/us1.2/layout-shift.json`. P03 can use 0.0004 as the measured value of the swap with the system stack.

## Decisions

- Geist Mono is declared for weights 400 to 700, not 400 and 500: the file is one variable `wght` file, and the site sets mono text at 650 (`.eyebrow`, `th`, `.callout strong`), which a 400 to 500 face would have synthesised in bold. No extra bytes. The owner may reverse it.
- The pager arrows `←` and `→` are in neither subset; the system stack draws them (checked on the real pager at weight 650 in the three engines).
- The scan for other origins exempts only the repository link written as text in `<noscript>`; the badges of the readme are images from another origin and are not fonts or stylesheets (F02).
