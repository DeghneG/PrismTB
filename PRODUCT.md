# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

PrismTB itself is a Windows desktop app whose interface is built with web technology (Electron). Its website is a web page.

## Stack

- App: Electron 45 + React + Vite + Tailwind v4, native Windows calls through koffi. Packaged with electron-builder (NSIS installer + portable .exe).
- Website (planned): Vite + React in a `/website` folder of this repository, deployed on Vercel. The Download button points at GitHub Releases, not at files hosted on Vercel.

## Users

Windows customizers: people who theme their desktop (the TranslucentTB / Rainmeter / desktop-showcase crowd) and want a taskbar that looks designed rather than stock. They arrive curious, judge by looks in seconds, and decide whether it is worth installing something that replaces part of Windows. Secondary: developers arriving from GitHub who may build or contribute.

## Product Purpose

PrismTB replaces the flat Windows taskbar with floating glass "islands": a centre dock for apps, a left island for weather / CPU-RAM / now playing, and a right island for the tray, clock and notifications. Success is someone installing it, keeping it as their daily taskbar, and being able to remove it cleanly if they change their mind.

## Positioning

It is a working taskbar, not a skin over the old one: it shows real running windows with live previews, opens Windows' own hidden-icons flyout from its own ^ button, controls real volume, reserves its own strip of screen so maximized windows stop above it, draws a bar on every monitor, and hides the stock taskbar with crash repair so a user is never left without one. It is open source and local: the only network call is weather, which sends just the city text the user types (Open-Meteo).

## Operating Context

- Lives at the bottom of the screen all day; judged constantly at a glance, used in short bursts (launch, switch, glance at time/stats).
- Windows 10 is the tested platform (developer's own machine, dual monitors). Windows 11 is untested; the hidden-icons button relies on Windows 10 internals and hides itself where unavailable.
- Visitors to the website are on desktop browsers most of the time (they are deciding about a desktop app), but some arrive from a phone via a shared link.

## Capabilities and Constraints

Confirmed features: centre dock with pinned apps and unpinned running apps (real icons), pin / unpin / reorder by right-click, live window thumbnails on hover, custom Start menu (installed apps, suggested apps, power actions) and quick search (apps, quick maths, web search), left island (weather with city autocomplete, CPU/RAM rings, now playing), right island (hidden-icons ^, network/volume/battery quick settings, calendar, notifications key), themes Dark / Light, four accent colours, styles Islands / Bar (TranslucentTB-like strip) / Clear, glass opacity and blur sliders, Small / Normal / Large size, Reduce motion, Start with Windows, reserve screen space, hide the Windows taskbar (with crash repair), bars on all monitors or main only.

Constraints and honest limits:
- Memory about 100-140 MB (Electron); a second monitor's bar adds about 25 MB.
- Installers are unsigned: Windows SmartScreen warns until a code-signing certificate exists.
- Windows 11 not yet tested.
- Undecided: open-source license (MIT suggested, not chosen), first public release date / version (v0.1.0 builds exist locally, no GitHub Release yet), custom domain.

## Brand Commitments

- Name: PrismTB.
- The app's own look is the established visual identity: floating glass islands, gradient app tiles, accent colours #7cc4ff / #ff8fb1 / #9be564 / #ffb454. Source: `design/DESIGN-SPEC.md` and the shipped CSS in `src/index.css`.
- Logo: a prism with a split six-colour beam and the letters TB cut into the glass, on a navy rounded square. The source file is `logo/logo.svg`; `build/icon.svg`, `build/icon.png` and the website favicon are generated from it..
- Author: DeghneG.

## Evidence on Hand

- The real app, runnable, and a demo mode that renders it with sample data (`npm run dev:web`, `scripts/qa.cjs`, `scripts/qa-styles.cjs`) for clean screenshots of every style and panel.
- App icon in `build/`.
- No testimonials, users, download counts, stars, press or benchmarks exist. None may be invented.
- No screen recording / video exists yet.

## Product Principles

1. Show the real thing: the product is visual, so let people see and touch it before reading about it.
2. Honest about limits: unsigned installer, Windows 10 tested first, memory use, and how to undo everything are stated plainly, not hidden.
3. Reversible by design: trying PrismTB must never risk losing the stock taskbar.
4. Local first: nothing leaves the machine except the weather city text, and the user is told so.
5. Feels native, looks custom: it should behave like part of Windows while looking like nothing Windows ships.

## Accessibility & Inclusion

The app already ships Reduce motion (and follows Windows' animation setting). The website must respect `prefers-reduced-motion`, be fully keyboard-usable, and keep text contrast readable over glass and imagery.
