<p align="center"><img src="logo/logo.svg" alt="PrismTB logo" width="96" height="96"></p>

# PrismTB

A custom taskbar for Windows 10 and 11, with three floating glass islands instead of one flat bar.

**Download:** [latest release](https://github.com/DeghneG/PrismTB/releases/latest) (installer or portable). Website: https://prism-tb.vercel.app

- **Dock:** pinned and running apps, hover magnification, window previews
- **Left island:** CPU/RAM, weather, now playing
- **Right island:** volume, network, calendar, notifications
- **Start menu and quick search:** apps, quick maths, web search, timers, unit and currency conversion
- **Scenes** (Ctrl+Alt+S): Default, Gaming and Work
  - Gaming: neon look, GPU load, NET (round trip to Cloudflare), a session timer that starts when a game is detected, and a games shelf
  - Work: focus timer, quick notes, window switcher and clipboard history (kept in memory, text only, only while Work is on)
- **Mic mute** (Ctrl+Alt+M) and a **per-app volume mixer**
- **Pets:** pick one and name it. Prism, American bully, ghosts, camo, 8-bit invader, snowman and a neon robot move around inside the bar
- **Themes and skins:** dark and light, with a colour wheel for accents
- **Safe by design:** the Windows taskbar comes back if PrismTB closes, crashes or freezes

Built with Electron, React, Vite and GSAP. The website is in `website/`.

## Run it

    npm install
    npm run dev

## Build

    npm run dist      # installer and portable build in release/
    npm run site      # the website, locally
