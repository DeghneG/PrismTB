---
name: PrismTB website
description: Landing and download page where a live PrismTB bar is pinned to the viewport bottom and re-skins as sections scroll.
source: website/src/site.css, website/src/Site.jsx, website/src/site.config.js, src/theme.js, src/bar.css (as shipped)
colors:
  wallpaper-base: "#070b1a"
  wallpaper-blue: "rgba(42, 91, 255, .5)"
  wallpaper-violet: "rgba(154, 63, 252, .45)"
  wallpaper-teal: "rgba(25, 195, 216, .38)"
  ink: "#ffffff"
  ink-dim: "rgba(255, 255, 255, .8)"
  ink-mute: "rgba(255, 255, 255, .64)"
  line: "rgba(255, 255, 255, .14)"
  on-accent: "#0b1020"
  accent-sky: "#7cc4ff"
  accent-rose: "#ff8fb1"
  accent-lime: "#9be564"
  accent-amber: "#ffb454"
  glass-top: "rgba(48, 54, 76, .6)"
  glass-bottom: "rgba(22, 26, 42, .72)"
typography:
  display:
    fontFamily: "'Segoe UI Variable', 'Segoe UI', 'Selawik', system-ui, sans-serif"
    fontSize: "clamp(52px, 8.2vw, 96px)"
    fontWeight: 700
    lineHeight: 0.96
    letterSpacing: "-0.035em"
  headline:
    fontSize: "clamp(40px, 5.2vw, 72px)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.03em"
  title:
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontSize: "15px"
    fontWeight: 400
rounded:
  button: "16px"
  panel: "24px"
  control: "12px"
  pill: "999px"
spacing:
  page-pad: "clamp(20px, 4.4vw, 64px)"
  section-y: "clamp(64px, 10vh, 112px)"
  row-y: "28px"
components:
  button-primary:
    backgroundColor: "{colors.accent-sky}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.button}"
    height: "56px"
    padding: "0 24px"
  button-ghost:
    backgroundColor: "rgba(255,255,255,.08)"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    height: "56px"
  controls-panel:
    backgroundColor: "{colors.glass-top}"
    rounded: "{rounded.panel}"
    padding: "28px 36px"
---

# Design System: PrismTB website

## 1. Overview

**Creative North Star: "The bar is the page."** A working PrismTB bar is fixed to the bottom of the viewport and is the demonstration. The page is a dark desktop: a wallpaper glow on `#070b1a`, set text on hairlines, one frosted glass panel. It inherits the world of the desktop app (`design/DESIGN-SPEC.md`, not restated here): glow wallpaper, frosted glass islands, gradient app tiles, four accents, Segoe UI Variable. The site does not redefine that spec.

Shipped composition: no cards and no headline-beside-screenshot. Every section is a two-column split (heading left, hairline rows or one panel right). The only boxed surface is the looks control panel.

## 2. Colors

Dark only. The page never changes theme; only the live bar and the accent change.

- **Wallpaper** (`.s-wallpaper`, fixed, behind everything): `#070b1a` with three radial glows, blue top-left (6% 4%, 620px), violet right (96% 26%, 700px), teal rising from the bottom (44% 108%, 1100x520). Same glow as the app's demo wallpaper.
- **Ink**: `#fff` for headings and emphasis; `--ink-dim` rgba(255,255,255,.8) for body; `--ink-mute` rgba(255,255,255,.64) for fine print, captions and disabled; `--line` rgba(255,255,255,.14) for every hairline.
- **Accent** (`--accent`, read live): the page's single chromatic voice. Used for the `em` in the H1, the primary button fill, active segmented option, `.s-try` text, range fill, focus ring, text selection (45% mix). Text on accent fills is always `#0b1020`. Accent changes cross-fade over .4s.
- **Accent set** (four, from the app): `#7cc4ff` sky (base, default), `#ff8fb1` rose, `#9be564` lime, `#ffb454` amber (also Retro's accent).
- **Glass** (controls panel): linear 180deg rgba(48,54,76,.6) to rgba(22,26,42,.72), blur 30px, saturate 1.5.
- **Monitor diagram tiles** reuse the app's seven gradient tiles (amber, teal-to-blue, blue, violet, graphite, green, slate).

**The One Voice Rule.** Accent is the only chromatic color on the text layer. The wallpaper and tiles carry the rest of the hue.

## 3. Typography

One family. Stack: `'Segoe UI Variable', 'Segoe UI', 'Selawik', system-ui`. Selawik (SIL OFL, `website/src/fonts`, weights 400/600/700, woff2, `font-display: swap`, license in `OFL.txt`) is the open Segoe lookalike for visitors without Segoe. Mono only for the build-it-yourself `pre` (ui-monospace, Cascadia Mono, Consolas, 15px/1.6).

| Role | Size | Weight | Notes |
|---|---|---|---|
| H1 | clamp(52px, 8.2vw, 96px), 44px at <=640 | 700 | line-height .96, tracking -.035em, balanced; `em` in accent, not italic |
| H2 | clamp(40px, 5.2vw, 72px) | 700 | line-height 1, tracking -.03em, mb 22px |
| H3 | 20px | 600 | `.s-h3-big` clamp(28px, 3vw, 38px) for "The honest limits" |
| Lead | clamp(19px, 2vw, 23px) | 400 | white at .86 opacity, max 34em |
| Body | 17-18px / 1.55 | 400 | ink-dim, max 60ch |
| Fine / caption / nav | 14-16px | 400 | ink-mute or ink-dim |
| Buttons | 18px (17 at <=640) | 600 | |

Hierarchy comes from scale and weight, not from labels above headings. Sentence-case headings that end in a period ("Make it yours.").

## 4. Layout

- Page gutter `--pad` clamp(20px, 4.4vw, 64px); section padding clamp(64px, 10vh, 112px) vertical.
- **Hero**: min-height 100svh, grid `minmax(0,1fr) 300px`, copy left (max 880px), right the **looks rail**: a right-aligned vertical list of Islands / Bar / Clear / Retro where the active one is 30px/650 with a blurb, others 20px/500 in mute. It is a radiogroup that re-skins the live bar.
- **Sections**: `.s-two`, grid 5fr / 7fr, gap clamp(32px, 6vw, 96px), max 1280px. The heading column is sticky at top 56px (static in `.s-limits` and below 960px).
- **Hairline rows** (`.s-rows`, `.s-defs`, `.s-checks`, `.s-dl-row`, `.s-faq`): 1px `--line` top borders, 26-28px vertical rhythm, last row closes with a bottom border. Row = text left, optional `Try` action right.
- Section order: hero, taskbar, glance, looks, monitors, safe (plus limits), download, FAQ, footer (150px bottom padding clears the fixed bar).

## 5. Components

- **Primary button** `.s-btn-primary`: accent fill, `#0b1020` text, 56px tall, 16px radius, soft accent glow shadow (blurred, offset 12px, not hard), lifts 2px on hover.
- **Ghost button** `.s-btn-ghost`: rgba(255,255,255,.08) fill, 1px inset ring rgba(255,255,255,.2), hover .14.
- **Off button** `.s-btn-off`: ring only, mute text, `aria-disabled`, shown as "Not published yet" until `releasePublished` is true.
- **Try pill** `.s-try`: 42px, pill radius, accent text on faint fill; carries `data-keep-panel` and dispatches `prismtb:panel` to open the bar's Start, Search, Quick settings or Calendar.
- **Controls panel** `.s-controls`: the single glass surface (24px radius, inset top highlight, deep soft shadow). Rows are a 130px label + control grid. Segmented control `.s-seg` (3px padded, 12px radius, active segment = accent fill) is a `radiogroup` of `role="radio"` buttons; swatches are 30px circles with `aria-pressed`, active ring white; range is a 6px track with accent fill via `--pct`, 20px white thumb, value in tabular numerals.
- **Monitors diagram** `figure.s-monitors`: two 47%-wide screens (7px `#1d2238` bezel, 14px radius), staggered (second offset 58px down), each with a ghost window, a dashed 1.5px "reserved strip" line, and a minibar of seven gradient tiles. Caption explains the dashed line. Height 296px, 232px at <=640.
- **FAQ**: native `details/summary`, 20px/600 question, CSS chevron (rotates on open), no JS.
- **Checks list**: dash icon in mute, bold lead phrase in white.
- **Nav**: brand left (mark + wordmark 19px), links 15px dim, GitHub link as a faint pill. Page links hide below 960px, GitHub stays.
- **Skip link** `.s-skip` appears on focus.
- **Hint pill** `.s-hint`: glass pill above the bar, shown only near page top and until the visitor uses the bar; hidden at <=640 and `aria-hidden`.

## 6. The live bar and how site and bar relate

- `.bar-host` is `position: fixed; inset: 0; z-index: 40; pointer-events: none`; only `.island`, `.panel`, `.strip` take pointer events. It renders the real app (`@app/App.jsx` with `embedded`, `bar.css`) on sample data (`demo` prop); the footer states the data is made up. `zoom` on the host applies the Size setting to the bar only.
- The bar's look engine (`src/theme.js`, `applyLook`) writes `data-theme`, `data-style`, `data-reduce-motion`, `--accent`, `--glass`, `--blur` on `<html>`. **The page reads `--accent` only.** Everything else (`--ink-dim`, `--ink-mute`, `--line`, `--pad`) is the site's own and is scoped to `.site`. The bar's `--fg`, `--dim`, `--hair`, `--glass`, `--accent-ink` never style page text, so Light and Retro bar themes do not alter the page.
- Site classes are all `s-` prefixed to avoid collisions with bar.css.
- **Section-driven looks**: sections carry `data-look` JSON (hero/taskbar/download/FAQ islands sky; glance = bar; monitors = clear + lime; safe = retro + amber). An IntersectionObserver (rootMargin -45% 0 -50% 0) applies it while a section crosses mid-viewport. Once the visitor changes any look (page controls, rail, or the bar's own settings panel) `touched` locks and scrolling stops re-skinning.
- Below 1100px the bar's right island is hidden; at <=640 the dock's first group and its separator are hidden.

## 7. Motion and Accessibility

- Transitions only on accent-colored things (.4s color/background/shadow), button lift (.2s), FAQ chevron (.2s), rail size (.25s). Smooth scroll only under `prefers-reduced-motion: no-preference`.
- Reduced motion: `.site *` transitions removed, section-driven re-skinning and the simulated CPU/RAM drift disabled. Site also exposes its own Reduce motion control on the bar.
- Focus: `2px solid var(--accent)` ring, 3px offset on everything via `:focus-visible`; range uses 6px offset.
- Semantics: skip link, `main#main`, labeled nav landmarks, radiogroups for rail and segmented controls, `aria-pressed` swatches, decorative wallpaper `aria-hidden`, `noscript` fallback with the share image and a repository link.
- Share image `website/public/og.png` 1200x630 with alt text in `index.html`. Fonts and share image sources: Selawik under OFL; og.png is generated by `scripts/make-og.cjs`.

## 8. Responsive

- <=1100: bar right island hidden.
- <=960: hero single column (rail becomes a wrapped left-aligned row), `.s-two` single column, heads static, nav links collapse to GitHub.
- <=640: hero min-height 0, H1 44px, buttons 50px, lead 18px, rows and download rows stack, controls stack label above control, rail does not wrap and hides blurbs, a phone note appears ("you are seeing a preview of its dock"), hint hidden.

## 9. Rules

- **Set text on hairlines; one glass panel.** New content is a row on `--line`, not a card. Glass is reserved for the looks panel and the bar.
- **Accent is live.** Never hardcode a hue for emphasis; use `var(--accent)` and `#0b1020` on top of it.
- **The page stays dark** whatever theme the bar wears.
- **Facts live in `site.config.js`** (version, file names, sizes, `releasePublished`); markup does not repeat them.
- **Say it plainly.** Limits (unsigned, Windows 10 tested, memory) are stated as peer content, with the same weight as the benefits.

## 10. Not canonized (defects and drift the build carries)

- `.s-lead`, `.s-fine`, `.s-smart` use `!important` to beat the `main p` rule; a specificity fix, not a pattern to extend.
- `.s-phone-note` is declared twice in the <=640 block with overlapping margins.
- `.s-dl-row:nth-of-type(3)` closing border depends on source order and the `.s-dl-src` row; the SmartScreen paragraph follows it.
- The `.s-hint` pill sits at a fixed `bottom: 74px`, tuned by eye to the bar's height and not derived from it, so it can drift if the bar's size changes.

## 11. Gaps

- `reference/document.md` was not present in the repo, so section order and token schema follow the common DESIGN.md convention (frontmatter tokens plus Overview, Colors, Typography, and so on), not the skill's spec.
- Provenance of the og.png artwork is inferred from `scripts/make-og.cjs`; no separate provenance record was found.
