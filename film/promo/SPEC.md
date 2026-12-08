# PrismTB film: SPEC (storyline A, "The strip splits")

GOAL:    A Windows customizer sees that PrismTB turns the flat taskbar strip into floating glass islands, calmly, and wants to try it.
OUTPUT:  HyperFrames, 1920x1080, 30 fps, 32 s = 960 frames. Music only (added after HeyGen sign-in), no voice.
TIME:    No fixed BPM yet. Pace: one idea per 3.4-4 s, camera moves 1.2 s, nothing under 3 s on screen except the looks cycle (1.4 s each).
LOOK:    Ground flat #0b1020 (the brand's own navy, no texture, no gradient). Ink #fff, dim #aab3c8. One accent #7cc4ff on one word per shot and the end card button only.
         Display face Selawik Semibold (brand fallback to Segoe UI Variable), 132 px, tracking -0.035em, line-height 1.05. Sub copy Selawik 48 px.
         Medium: the real bar, captured at 4x from the app's own website demo (sample data), never redrawn. Its own glass and shadow are the only depth.
OBJECTS: strip (flat Bar style), three islands (left: weather/CPU/music, dock, right: tray/clock), the mark (logo/logo.svg, unchanged).
MOTION:  type in: mask-slide up, expo.out, 1.1 s (line 1: per-word blur-fade, 0.14 s stagger). type out: mask-slide up, power2.in, 0.6 s.
         camera: power3.inOut, 1.3 s, always ends on the subject. pushes: sine.inOut, linear feel, 4 s. islands rise: expo.out, 1.4 s, dock leads by 0.2 s.
SHOTS (seconds):
  0.0-4.0   strip, wide, slow push 1.00->1.10, "A taskbar is a strip"
  4.0-8.0   the strip fades, three islands rise out of it (dock first), push to 1.28, "PrismTB lifts it off" (accent on "lifts")
  8.0-11.4  camera glides to the left island, 2.6x, "Weather. CPU. Music."
  11.4-14.8 glide to the dock, 2.4x, "Your apps. Real icons."
  14.8-18.2 glide to the right island, 3.2x, "Clock. Volume. Mic."
  18.2-19.4 pull back to wide
  19.4-24.8 "Pick a look" then Islands / Bar / Clear, 1.4 s each, bar changes style under it
  24.8-32.0 bar drops away, mark rises, wordmark wipes in beside it, "Free for Windows", the repository address, hold 2.5 s+
BANNED:  glow, particles, gradients, glass cards, three-card rows, logo in a corner, text that drifts after landing, "Introducing/Meet", unmeasured claims ("in seconds"), any invented number.
         Everything fading the same way: line 1 fades per word, every other line is a mask slide, the end card wipes.
QA:      frame 0 (strip + start of line 1), 3.5 (line 1 readable), 6.5 (islands risen), 10.5 (left island fills >40% width), 13.5 (dock), 17 (right island), 22 (a look with its label), 28 (end lockup + CTA).
