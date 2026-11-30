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

// The official PrismTB logo (logo/logo.svg): a prism, a split beam, and the letters TB cut into the glass.
export function PrismMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <rect width="512" height="512" rx="112" fill="#0B1F4B" />
      <path d="M256 82L88 400L256 400Z" fill="#8FB4FF" />
      <path d="M256 82L424 400L256 400Z" fill="#FFFFFF" />
      <g fill="none" strokeLinecap="round">
        <path d="M70 262L163 262" stroke="#FFFFFF" strokeWidth="15.6" />
        <path d="M343 238L442 148" stroke="#FF6B6B" strokeWidth="14.4" />
        <path d="M343 250L442 205" stroke="#FFB547" strokeWidth="14.4" />
        <path d="M343 262L442 262" stroke="#4ADE9A" strokeWidth="14.4" />
        <path d="M343 274L442 319" stroke="#8FB4FF" strokeWidth="14.4" />
        <path d="M343 286L442 376" stroke="#A78BFA" strokeWidth="14.4" />
      </g>
      <g fill="#0B1F4B">
        <rect x="175" y="268" width="75" height="25.2" />
        <rect x="200.2" y="293.2" width="25.2" height="76.8" />
        <rect x="268" y="268" width="25.2" height="102" />
        <path d="M293.2 268H302.2A25.5 25.5 0 0 1 302.2 319H293.2Z" />
        <path d="M293.2 319H302.2A25.5 25.5 0 0 1 302.2 370H293.2Z" />
      </g>
    </svg>
  )
}
