const P = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
export const Close = (p) => <svg {...P} width="14" height="14" {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>
export const ChevL = (p) => <svg {...P} width="16" height="16" {...p}><path d="M15 5l-7 7 7 7" /></svg>
export const ChevR = (p) => <svg {...P} width="16" height="16" {...p}><path d="M9 5l7 7-7 7" /></svg>
export const Search = (p) => <svg {...P} width="16" height="16" {...p}><path d="M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM21 21l-5-5" /></svg>
export const Calc = (p) => <svg {...P} width="16" height="16" {...p}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2" /></svg>
export const Globe = (p) => <svg {...P} width="16" height="16" {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z" /></svg>
export const TimerIcon = (p) => <svg {...P} width="16" height="16" {...p}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9.5 2.5h5" /></svg>
export const Swap = (p) => <svg {...P} width="16" height="16" {...p}><path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" /></svg>
