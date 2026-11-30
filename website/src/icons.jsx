// One icon family: 24px grid, 1.8 stroke, round caps and joins (the same as the app's own icons).
const P = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export const Arrow = (p) => <svg {...P} width="18" height="18" {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
export const Down = (p) => <svg {...P} width="18" height="18" {...p}><path d="M12 5v14M6 13l6 6 6-6" /></svg>
export const Dash = (p) => <svg {...P} width="18" height="18" {...p}><path d="M7 12h10" /></svg>
export const Check = (p) => <svg {...P} width="18" height="18" {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
export const Github = (p) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M12 2C6.48 2 2 6.58 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.1.68-.22.68-.49v-1.7c-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.9 1.56 2.35 1.11 2.92.85.09-.66.35-1.11.64-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.72 0 0 .84-.28 2.75 1.05a9.4 9.4 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.42.2 2.46.1 2.72.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9v2.81c0 .27.18.59.69.49A10.25 10.25 0 0 0 22 12.25C22 6.58 17.52 2 12 2z" />
  </svg>
)
export const Windows = (p) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M3 4.6l8-1.1v8H3zM12.5 3.3L21 2v9.5h-8.5zM3 12.5h8v8L3 19.4zM12.5 12.5H21V22l-8.5-1.3z" />
  </svg>
)

// The app icon: a glass prism splitting a beam into the four accent colours.
export function PrismMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <linearGradient id="pm-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c3354" /><stop offset="1" stopColor="#121628" /></linearGradient>
        <linearGradient id="pm-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity=".12" /></linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#pm-bg)" />
      <polygon points="40,262 200,248 200,262 40,276" fill="#fff" fillOpacity=".8" />
      <polygon points="318,250 470,168 470,198" fill="#7cc4ff" />
      <polygon points="318,254 470,214 470,244" fill="#9be564" />
      <polygon points="318,258 470,262 470,292" fill="#ffb454" />
      <polygon points="318,262 470,310 470,340" fill="#ff8fb1" />
      <polygon points="256,120 394,352 118,352" fill="url(#pm-glass)" stroke="#fff" strokeOpacity=".85" strokeWidth="9" strokeLinejoin="round" />
    </svg>
  )
}
