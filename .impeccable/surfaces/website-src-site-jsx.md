---
version: 1
slug: "website-src-site-jsx"
primary_target: "website/src/Site.jsx"
related_targets: ["website/src/site.css","website/index.html"]
---

## Surface

Persuade. PrismTB landing and download page for Windows customizers. Single page in website/ (Vite + React, deploys to Vercel). Primary action: get PrismTB (Download for Windows once a GitHub Release exists; until then it points at the repository and says so).

## Direction contract

THESIS: The bar is the page. A working PrismTB bar is pinned to the bottom of the viewport on every screen and re-skins itself as sections scroll, so the product demonstrates each claim on itself. Refuses the category arrangement: headline beside a screenshot, then a row of equal feature cards.

OWN-WORLD: PrismTB's own world, taken from the shipped app and design/DESIGN-SPEC.md: a desktop-wallpaper glow (blue top-left, violet right, teal rising from the bottom) on #070b1a, frosted glass islands, gradient app tiles, the four accents #7cc4ff #ff8fb1 #9be564 #ffb454, Segoe UI Variable. Page accent is the bar's live accent; sections are set text on hairlines, one glass panel (the looks controls), no cards.

STORY: A customizer understands in seconds that this is a real taskbar replacement, proves it by touching the live bar, trusts it because the safety and limits are stated plainly (unsigned installer, Windows 10 tested, reversible), and goes to GitHub or the download.

FIRST VIEWPORT: Nav top. Left: huge headline "Your taskbar, now floating glass." with "floating glass." in the live accent, a one-paragraph lead, primary and secondary buttons, fine print. Right: a quiet vertical list of looks (Islands, Bar, Clear, Retro) where the current one is large; clicking one re-skins the live bar. Bottom edge: the real clickable PrismTB bar (left island, dock, right island) with a small hint pill above it.

FORM: Option 1 of 3 dealt, "The bar is the page", structure chosen by the user from the roll (surface scope, persuade). seed:89b91f53dec5278c

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
