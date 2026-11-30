# PrismTB: Design Spec

A custom Windows 11-style taskbar. Floating glass "islands" instead of one flat bar.
Planned stack: Electron + React + Vite + Tailwind (GSAP optional for extra animation).

## Compact sizing (current build)

The build is deliberately smaller than the reference below so it matches the stock Windows taskbar (40-48px): dock 44px tall (bottom 4px), side islands 40px (bottom 6px), slot 34px, tile 30px / radius 9px, glyph 16px, divider 22px tall. The reserved screen strip is 52px.

## Layout (1440 x 810 reference screen)

Three floating islands, all anchored to the bottom of the screen:

| Island | Position | Height | Radius | Contents |
|---|---|---|---|---|
| Left | left 14px, bottom 15px | 48px | 18px | Weather, CPU/RAM rings, now playing |
| Center dock | centered, bottom 12px | 54px | 19px | Start, Search, Task View, Widgets, divider, 7 app icons |
| Right | right 14px, bottom 15px | 48px | 18px | Hidden icons chevron, wifi/volume/battery, clock, notifications |

Keep the center dock at least ~30px away from the side islands (it overlaps on small screens, so hide the left island below ~1280px width).

## Sizes

- Dock slot: 40 x 40 px, gap 4px between slots
- App tile: 36 x 36 px, radius 11px
- Glyph: 19px, stroke 1.8, round caps and joins
- Divider: 1px wide, 28px tall, 9px margin each side
- Active pill: 18px wide x 4px tall (inactive/open: 6px wide), sits 8px below the tile
- Min text size: 11px (secondary), 12-13px (primary)
- Font: Segoe UI Variable, then Segoe UI, Inter, system-ui

## Colors (dark theme)

| Token | Value |
|---|---|
| Text | #ffffff |
| Text dim | rgba(255,255,255,0.78) |
| Hairline | rgba(255,255,255,0.12) |
| Accent (default) | #7cc4ff |
| Accent options | #7cc4ff, #ff8fb1, #9be564, #ffb454 |
| Glass background | linear-gradient(180deg, rgba(48,54,76,.6), rgba(22,26,42,.7)) |
| Tooltip background | rgba(24,28,44,.92) |

Light theme:

| Token | Value |
|---|---|
| Text | #14161f |
| Text dim | rgba(20,22,31,0.72) |
| Hairline | rgba(20,22,31,0.12) |
| Glass background | linear-gradient(180deg, rgba(255,255,255,.8), rgba(238,243,255,.7)) |

## App tile gradients (160deg, top to bottom)

| App | From | To |
|---|---|---|
| File Explorer | #fde68a | #f59e0b |
| Browser | #5eead4 | #0284c7 |
| Code Editor | #7aa2ff | #2a3fd6 |
| Design | #d8b4fe | #7c3aed |
| Terminal | #52525b | #18181b |
| Music | #86efac | #16a34a |
| Settings | #cbd5e1 | #475569 |

Start, Search, Task View and Widgets have no tile. Their glyphs sit directly on the glass. The Start glyph is filled with the accent color and has a glow: `drop-shadow(0 0 7px accent)`.

## Key CSS

Glass island:

```css
.island {
  background: linear-gradient(180deg, rgba(48,54,76,.6), rgba(22,26,42,.7));
  backdrop-filter: blur(40px) saturate(1.6);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.22),
    inset 0 0 0 1px rgba(255,255,255,.07),
    0 24px 56px -12px rgba(0,0,0,.65),
    0 2px 8px rgba(0,0,0,.35);
}
```

App tile (gradient + gloss + depth):

```css
.tile {
  width: 36px; height: 36px; border-radius: 11px;
  background: linear-gradient(160deg, var(--g1), var(--g2));
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.4),
    inset 0 -1px 0 rgba(0,0,0,.2),
    0 6px 14px -5px rgba(0,0,0,.55);
  overflow: hidden;
}
/* gloss overlay: put as ::after on .tile */
.tile::after {
  content: ""; position: absolute; inset: 0; border-radius: 11px;
  background: linear-gradient(180deg, rgba(255,255,255,.3), rgba(255,255,255,0) 55%);
}
/* active app: add a colored glow */
.tile.active { box-shadow: inherit, 0 0 22px -3px var(--g2); }
```

Hover magnification of the hovered icon only (no neighbor lift; changed from the original reference at the owner's request). Put the hover on the slot, not the button, so tooltips don't scale:

```css
.tb-btn { transition: transform .24s cubic-bezier(.3,1.7,.5,1); }
.slot:hover .tb-btn { transform: translateY(-6px) scale(1.18); }
.slot:active .tb-btn { transform: translateY(-2px) scale(.96); }
```

Active pill glow: `box-shadow: 0 0 10px var(--accent)`.

Reduced motion: disable the transitions and the equalizer animation under `@media (prefers-reduced-motion: reduce)`.

## Behaviors

- Click an app: it becomes active and gets the long accent pill. Open apps show a short dim pill.
- Hover an app: label tooltip. If the app is open, show a preview card (176px wide, 84px preview area).
- Now playing: 3-bar equalizer, 1s loop, staggered 0.2s.
- Notifications: accent dot with glow when there are unread items.
- Tweaks planned as settings: dark/light, accent color.

## Planned extra features

- Real running-app list (npm: `get-windows`)
- Weather, CPU/RAM, now-playing widgets
- Custom Start menu / quick search
- Skins: Mono Black, Mono White, Camo, Retro 8-bit and Christmas are built (see `src/skins.css`); each works with Islands, Bar and Clear

## Technical notes (for building)

- Windows 11 blur: Electron `backgroundMaterial: 'acrylic'` on the window. Use a transparent window for the floating-island look, with the islands drawn in CSS.
- Reserving screen space so other windows don't go under the bar needs a native app bar (Win32 `SHAppBarMessage`). Skip at first: hide the original taskbar with auto-hide.
- Each island can be its own always-on-top frameless BrowserWindow, or one full-width transparent window with click-through on the empty areas (`setIgnoreMouseEvents(true, { forward: true })`).
