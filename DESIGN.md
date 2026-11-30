---
name: PrismTB website
description: Flat navy landing and download page built around working sample desktops, each wearing a real PrismTB bar, plus a live bar pinned to the viewport bottom that re-skins as sections scroll.
source: website/src/site.css, website/src/Site.jsx, website/src/Stage.jsx, website/src/Faux.jsx, website/src/icons.jsx, website/index.html, src/theme.js, src/skins.css, src/bar.css, src/App.jsx, logo/logo.svg (as shipped)
colors:
  ground: "#0b1020"
  surface: "#151b30"
  surface-2: "#1b2340"
  stage-wall-a: "#111936"
  stage-wall-b: "#0f1d2e"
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
  logo-navy: "#0B1F4B"
typography:
  display:
    fontFamily: "'Segoe UI Variable', 'Segoe UI', 'Selawik', system-ui, -apple-system, sans-serif"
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
  stage: "22px"
  window: "14px"
  control: "12px"
  pill: "999px"
spacing:
  page-pad: "clamp(20px, 4.4vw, 64px)"
  column: "1280px"
  section-y: "clamp(64px, 10vh, 112px)"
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
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "28px clamp(20px, 2.4vw, 32px)"
---

# Design System: PrismTB website

## 1. Overview

**Creative North Star: "The bar is the page."** Working PrismTB bars are the demonstration: one fixed to the bottom of the viewport, and more sitting at the foot of framed sample desktops down the page. The page itself is flat and quiet: one navy ground, a slightly lighter navy for surfaces, set text on hairlines. It inherits the world of the desktop app (`design/DESIGN-SPEC.md`, not restated here): frosted glass islands, gradient app tiles, four accents, Segoe UI Variable. The site does not redefine that spec.

Shipped composition: nav, hero, every section and the footer share one centred 1280px column. The hero is copy on the left with sample desktop windows behind it on the right. Sections are an intro (H2 plus one paragraph) over a framed stage, a two-column split, a flow, or an option row. There are no cards on the page itself; the framed stages and the controls panel are the only boxed surfaces.

## 2. Colors

Dark only. The page never changes theme; the live bars and the accent change.

- **Ground** `--ground` `#0b1020`: `html`, `body` and the fixed `.s-wallpaper`. No gradient, glow or image on the page, stages or panels.
- **Surface** `--surface` `#151b30`: the controls panel. `--surface-2` `#1b2340` is declared but not used by any rule.
- **Stage walls**: `.s-wall-a` `#111936`, `.s-wall-b` `#0f1d2e`, flat fills behind the sample desktop. The Glance collage uses `#111936`.
- **Sample windows** (`.s-fwin`): rgba(16,20,38,.86), front window rgba(24,29,52,.88), 1px inset white ring at .10/.16, deep soft shadow. Content is plain shapes: line bars in white at .16-.2, syntax stripes `#7aa2ff #d8b4fe #86efac #fde68a`, browser block `#1f6f86`, player art `#7c5cf0`, progress `#9be564`, file tiles in six flat hues. A mask fades the hero windows in from the left (`linear-gradient(90deg, transparent 28%, #000 54%)`).
- **Ink**: `#fff` for headings and emphasis; `--ink-dim` rgba(255,255,255,.8) for body; `--ink-mute` rgba(255,255,255,.64) for fine print, captions and disabled; `--line` rgba(255,255,255,.14) for every hairline.
- **Accent** (`--accent`, read live from the main bar): the page's single chromatic voice. Used for the `em` in the H1, primary button fill, active segment and active "Try a look" pill, active tab underline, bullet dashes, flow dots, range fill, focus ring, text selection (45% mix). Text on accent fills is always `#0b1020`. Accent changes cross-fade over .4s.
- **Accent set** (four, from the app): `#7cc4ff` sky (default), `#ff8fb1` rose, `#9be564` lime, `#ffb454` amber.
- **Glass** is the bar's own (`theme.js`, dark: rgba(48,54,76,.6) to rgba(22,26,42,.72); light: white .8 to rgba(238,243,255,.7)). The page has no glass of its own except the `.s-hint` pill (white .08 fill, blur 14px).
- **Logo** (`logo/logo.svg`, `PrismMark` in `icons.jsx`, `public/favicon.svg`): flat. Navy `#0B1F4B` rounded square (rx 112 of 512), prism halves `#8FB4FF` and `#FFFFFF`, a white beam in and five out in `#FF6B6B #FFB547 #4ADE9A #8FB4FF #A78BFA`, "TB" knocked out in navy. Brand mark only; those hues are not UI colors.

**The One Voice Rule.** Accent is the only chromatic color on the page's text layer. Hue elsewhere comes from the sample desktops, the logo and the bars' own tiles.

## 3. Typography

One family. Stack: `'Segoe UI Variable', 'Segoe UI', 'Selawik', system-ui, -apple-system, sans-serif`. Selawik (SIL OFL, `website/src/fonts`, weights 400/600/700, woff2, `font-display: swap`, license in `OFL.txt`) is the open Segoe lookalike for visitors without Segoe. Mono only for the build-it-yourself `pre` (ui-monospace, Cascadia Mono, Consolas, 15px/1.6). Skins bring their own faces inside the bar only (section 7).

| Role | Size | Weight | Notes |
|---|---|---|---|
| H1 | clamp(52px, 8.2vw, 96px), 44px at <=640 | 700 | line-height .96, tracking -.035em, balanced; `em` in accent, not italic |
| H2 | clamp(40px, 5.2vw, 72px) | 700 | line-height 1, tracking -.03em, mb 20px |
| H3 | 20px | 600 | `.s-h3-big` clamp(26px, 2.6vw, 34px) for the limits column; download option titles 24px |
| Lead | clamp(19px, 2vw, 23px), 18px at <=640 | 400 | white at .88 opacity, max 30em |
| Body | 18px / 1.55 (17px rows and bullets, 16.5px flow and download text) | 400 | ink-dim, max 60ch |
| Tab title / text | 17px 600 / 14.5px 400 | | |
| Fine / caption / nav / footer | 14-16px | 400 | ink-mute or ink-dim |
| Buttons | 18px (17 at <=640) | 600 | |

Hierarchy comes from scale and weight, not labels above headings. Sentence-case headings, ending in a period where a statement ("Make it yours.").

## 4. Layout

- **Column**: `--col` 1280px; `--edge` = max(`--pad`, (100% - col) / 2) lines nav, hero and footer up with the centred column. `--pad` clamp(20px, 4.4vw, 64px). Section padding clamp(64px, 10vh, 112px) vertical; every direct child of a section is capped at 1280px and centred.
- **Hero**: min-height 100svh, copy column max 640px (560px at <=1500). Behind and to its right, `.s-hero-desk` holds three sample windows (browser, code in front, player) at percent positions. Under the lead and buttons: fine print, then **Try a look**, a pill radiogroup of Islands / Bar / Clear (36px pills; active = accent fill) that re-skins the main bar. At <=1180 the windows drop to the lower half at .5 opacity with a vertical fade; at <=640 they are hidden.
- **A real taskbar** (`#taskbar`): intro, then four tabs (Hover for a live preview, Pin what you like, Its own Start menu, Search that does sums) above one full-width **stage**. Each tab remounts the stage with a held hover, right-click menu, Start or Search panel.
- **Everything at a glance** (`#glance`): `.s-two` 5fr / 7fr, heading and three bullets left sticky, right a 600px **collage**: the real left and right islands plus the Quick settings and Calendar panels laid out together (`LeftIsland`, `RightIsland`, `QuickPanel`, `CalendarPanel`).
- **Make it yours** (`#looks`): `.s-looks-grid` 8fr / 4fr, a stage left on its own look, the controls panel right.
- **A bar on every screen** (`#monitors`): two stages side by side (second offset 48px down), clear style with lime accent, a dashed reserved-strip line on each, one caption.
- **Safe to try** (`#safe`): four-step `.s-flow` (accent dots joined by a hairline; last dot hollow) then a `.s-two` of "Local, with one exception." and "The honest limits" dash checklist.
- **Download** (`#download`): centred intro, three options in columns (Installer, Portable, Build it yourself), each topped by a hairline; SmartScreen paragraph below.
- **FAQ**: 760px, three `details` items.
- Section order: hero, taskbar, glance, looks, monitors, safe, download, FAQ, footer (150px bottom padding clears the fixed bar).
- **Sticky heads** `.s-head` top 56px; static in `.s-limits` and below 960px.
- **Hairline rows**: `.s-checks`, `.s-dl-opt`, `.s-faq` use 1px `--line` top borders; last item closes with a bottom border where it is a list.

## 5. Components

- **Primary button** `.s-btn-primary`: accent fill, `#0b1020` text, 56px tall, 16px radius, soft accent glow shadow (blurred, offset 12px, not hard), lifts 2px on hover.
- **Ghost button** `.s-btn-ghost`: rgba(255,255,255,.08) fill, 1px inset ring .2, hover .14.
- **Off button** `.s-btn-off`: ring only, mute text, `aria-disabled`, "Not published yet" until `releasePublished` is true.
- **Try-a-look pills** `.s-try-looks`: 36px, pill radius, faint fill with `--line` ring, active = accent fill with `#0b1020` text.
- **Stage** `Stage.jsx` / `.s-stage`: a figure framing a sample desktop drawn at a fixed 1280x680, scaled to the measured width (`transform: scale`); below 600px wide it switches to a 760x560 desktop with the bar's side islands and the dock's first group hidden. Frame: 22px radius, inset 1px white ring .12, deep soft shadow. Inside: a flat wall (`a` or `b`), `Desk` windows (variants a, b, c), an optional dashed `.s-reserve-line` (2px, white .55, 52px above the bottom), and a scoped `App` (`embedded scoped intro={false}`) wearing its own look on `.bar-scope`. Inside a stage the left island and optional chips are forced visible (the desktop is always 1280 wide).
- **Tabs** `.s-tabs`: four equal tiles, 16px radius, hairline ring, active = brighter fill plus a 3px accent inset underline; title 17px/600 over 14.5px text. Two columns at <=1100, one at <=640. `role="tablist"`.
- **Controls panel** `.s-controls`: flat `--surface`, 24px radius, inset 1px ring, soft deep shadow. Rows are a 110px label + control grid. Rows: Style (Islands/Bar/Clear), Theme (Dark/Light), Accent (four swatches), Glass opacity, Glass blur, Size (Small .9 / Normal 1 / Large 1.15), Reduce motion. Segmented control `.s-seg` (3px padded, 12px radius, active = accent fill) is a `radiogroup` of `role="radio"` buttons; swatches are 30px circles with `aria-pressed`, active ring white; range is a 6px track with accent fill via `--pct`, 20px white thumb, value in tabular numerals.
- **Flow** `.s-flow`: four columns of H3 + text, accent dots 16px with a soft halo, joined by a 2px `--line`. Two columns at <=960, one at <=640.
- **Download option** `.s-dl-opt`: hairline top, H3 24px, text, filename and size from config in mute, button pinned to the bottom.
- **FAQ**: native `details/summary`, 20px/600 question, CSS chevron (rotates on open), no JS.
- **Checks list**: dash icon in mute, bold lead phrase in white.
- **Nav**: brand left (`PrismMark` 30px + wordmark 19px/650), links 15px dim, GitHub link as a faint 12px-radius pill. Page links hide below 960px, GitHub stays.
- **Skip link** `.s-skip` appears on focus.
- **Hint pill** `.s-hint`: blurred faint pill above the bar, shown only near page top and until the visitor uses the bar; hidden at <=640 and `aria-hidden`.

## 6. The live bar and how site and bar relate

- **Main bar**: `.bar-host` is `position: fixed; inset: 0; z-index: 40; pointer-events: none`; only `.island`, `.panel`, `.strip` take pointer events. It renders the real app (`@app/App.jsx` with `embedded`, `bar.css`, `skins.css`) on sample data (`demo`); the footer states the data is made up. `zoom` on the host applies Size to this bar only. On wide screens (>=1181px) it runs a self-playing hover preview of the browser.
- **Stage bars**: scoped. `applyLook(..., { target })` writes the look on the stage's own `.bar-scope`, so several bars with different looks coexist; the main bar writes on `<html>`.
- The look engine (`src/theme.js`, `applyLook`) writes `data-theme`, `data-skin`, `data-style`, `data-reduce-motion`, and unless a skin is on, `--accent`, `--glass`, `--blur`. **The page reads `--accent` only.** `--ink-dim`, `--ink-mute`, `--line`, `--pad`, `--col`, `--edge`, `--ground`, `--surface` are the site's own, scoped to `.site`. The bar's `--fg`, `--dim`, `--hair`, `--glass`, `--accent-ink` never style page text, so the Light theme and skins do not alter the page.
- Site classes are `s-` prefixed to avoid collisions with bar.css.
- **Section-driven looks**: sections carry `data-look` JSON (hero, taskbar, download: islands, dark, sky; glance: bar; monitors: clear, lime; safe: islands, amber). FAQ and Make it yours carry none. An IntersectionObserver (rootMargin -45% 0 -50% 0) applies it to the main bar while a section crosses mid-viewport. Once the visitor changes any look (Try a look, the controls panel, or the bar's own settings panel) `touched` locks and scrolling stops re-skinning. Reduced motion disables the observer. Picking a look from the hero resets theme to dark and accent to sky.
- **Themes are Dark and Light only.** `applyLook` falls back to dark for any unknown saved theme (the old Retro theme is gone).
- Below 1100px the main bar's right island is hidden; at <=640 the dock's first group and its separator are hidden.
- The website does not render a skin picker. Skins are reachable only through the embedded settings panel of the main bar (a 3-column `.skin-grid`: Default, Mono Black, Mono White, Camo, Retro 8-bit, Christmas), and the controls panel's Style/Theme/Accent/Opacity/Blur rows do not control them.

## 7. Bar skins (app system the site reuses)

Defined in `src/skins.css`, applied through `data-skin` on the bar root. A skin sets its own `--fg`, `--dim`, `--hair`, `--accent`, `--accent-ink`, `--glass`, and a readable `--on-accent`, so Theme, Accent, Opacity and Blur stop applying while one is on (the settings panel says so); Style still works. `theme.js` removes the inline `--accent/--glass/--blur` when a skin is active.

| Skin | Surface | Accent | `--on-accent` | Signature |
|---|---|---|---|---|
| Mono Black | near-black glass gradient | `#ffffff` | `#0b1020` | graphite tiles, white active glow |
| Mono White | white to `#f0f0f3` gradient | `#111111` | `#ffffff` | white tiles, dark ink, text shadow in Clear |
| Camo | olive-brown, tiled SVG camo image on strip or islands | `#e9dca0` | `#1d170f` | dashed top and bottom rules; no blur |
| Christmas | red `#b3202a` to `#7a1019` | `#f4c542` | `#2b0a0d` | candy-stripe separators and bottom edge, gold active ring |
| Retro 8-bit | flat `#054167` with scanlines | `#dce562` | `#021f33` | VT323 text, Press Start 2P clock, square corners, pixel icons (`pixel.js`, 11x11, shown only here), per-app flat tile colors, stepped hover, green/yellow top stripe |

- **How a skin paints each style**: Islands paint each `.island` with `--skin-bg` and `--skin-island-shadow`; Bar paints the full-width `.strip` with `--skin-bg` and `--skin-bar-shadow`; Clear paints nothing and leaves only tiles, text and separators.
- VT323 and Press Start 2P are bundled through `@fontsource` and used only inside the Retro 8-bit bar. Retro 8-bit's offset 5px black shadow and 2px green outline belong to that skin's pixel world only; they are not a site or default-bar shadow.
- The website imports `skins.css` but its own controls never set a skin.

## 8. Motion and Accessibility

- Transitions only on accent-colored things (.4s color/background/shadow), button lift (.2s), tab fill (.2s), FAQ chevron (.2s). Smooth scroll only under `prefers-reduced-motion: no-preference`.
- Reduced motion: `.site *` transitions removed, section-driven re-skinning and the simulated CPU/RAM drift disabled. The controls panel also has a Reduce motion row that sets the bar's own flag.
- Focus: `2px solid var(--accent)` ring, 3px offset via `:focus-visible`; range uses 6px offset.
- Semantics: skip link, `main#main`, labeled nav landmarks, radiogroups for Try a look and segmented controls, `tablist` for the taskbar tabs, `aria-pressed` swatches, `aria-hidden` on the wallpaper, sample windows and hint, stage figures labelled with `aria-label`, `noscript` fallback with the share image and a repository link.
- Share image `website/public/og.png` 1200x630 with alt text in `index.html`; generated by `scripts/make-og.cjs`.

## 9. Responsive

- <=1500: hero copy max 560px.
- <=1180: hero sample windows move below the copy at .5 opacity.
- <=1100: main bar's right island hidden; tabs two columns.
- <=960: `.s-two`, `.s-two-flip`, `.s-looks-grid` single column, heads static, nav links collapse to GitHub, flow two columns, downloads one column, collage 640px tall.
- <=640: hero min-height 0 with no sample windows, H1 44px, buttons 50px, lead 18px, tabs one column, controls stack label above control, monitors one column (no offset), flow one column without connectors, collage 700px with panels full-width and right island hidden, a phone note appears ("you are seeing a preview of its dock"), hint hidden.

## 10. Rules

- **Flat page, framed demos.** The page ground, surfaces and stages are flat fills. Depth comes from a hairline ring plus one soft deep shadow on framed objects only.
- **Set text on hairlines; boxes are stages.** New content is a row on `--line`. Boxed surfaces are reserved for stages and the controls panel.
- **Show the real bar.** Demonstrate a feature with a real `App`/island/panel component on sample data, never a redrawn picture of it.
- **Accent is live.** Never hardcode a hue for emphasis; use `var(--accent)` and `#0b1020` on top of it.
- **The page stays dark** whatever theme or skin the bars wear.
- **Everything shares the 1280px column** via `--col` / `--edge`.
- **Facts live in `site.config.js`** (version, file names, sizes, `releasePublished`); markup does not repeat them.
- **Say it plainly.** Limits (unsigned, Windows 10 tested, memory) are stated as peer content with the same weight as benefits.

## 11. Not canonized (defects and drift the build carries)

- `!important` in `site.css` remains on `.s-h3-big`, `.s-lead`, `.s-fine`, `.s-smart`, `.s-caption`, `.s-intro`, `.s-center`, `.s-limits-title`, `.s-faq`, the <=640 `.s-lead`/`.s-fine`/`.s-phone-note` overrides and the reduced-motion rule; a specificity fix against `main p`, not a pattern to extend.
- `--surface-2` is declared and unused.
- `website/index.html` still sets `theme-color` `#070b1a`, the old wallpaper base, not the shipped ground `#0b1020`.
- `.s-hint` sits at a fixed `bottom: 66px`, tuned by eye to the bar's height, not derived from it.
- `src/skins.css` header comment says a skin sets `data-style="bar"`; the shipped behavior (`theme.js`, the style rules at the end of the file) keeps the chosen style. The comment is stale.
- Retro 8-bit's pixel icons exist for built-in apps and system buttons only; Start keeps its line icon.

## 12. Gaps

- `reference/document.md` was not supplied for this pass, so section order and the token schema continue the existing file's convention, not the skill's spec.
- Provenance of the og.png artwork is inferred from `scripts/make-og.cjs`. The regenerated image was not checked against the flat navy page.
- Camo, Retro 8-bit and Christmas contrast of dim text on their surfaces was not measured.
