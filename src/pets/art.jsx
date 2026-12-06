// The pets' drawings. Each is a plain SVG whose parts carry class names (p-body, p-face, p-leg...) that the behaviours animate.
// Nothing here moves by itself.

const Svg = ({ w, h, box, children }) => (
  <svg className="pet-art" viewBox={box} width={w} height={h} role="presentation" focusable="false" style={{ overflow: 'visible' }}>{children}</svg>
)

export function Prism({ w, h }) {
  return (
    <Svg w={w} h={h} box="0 0 80 72">
      <defs>
        <linearGradient id="pet-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".88" /><stop offset=".45" stopColor="#9ccfff" stopOpacity=".55" /><stop offset="1" stopColor="#7c6bff" stopOpacity=".6" /></linearGradient>
        <linearGradient id="pet-rainbow" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff6b8a" /><stop offset=".33" stopColor="#ffd24d" /><stop offset=".66" stopColor="#5dff9a" /><stop offset="1" stopColor="#6bb8ff" /></linearGradient>
      </defs>
      <g className="p-bob"><g className="p-body">
        <polygon points="40,6 4,68 76,68" fill="url(#pet-glass)" stroke="#dff0ff" strokeWidth="2.4" strokeLinejoin="round" />
        <polygon className="p-ray" points="40,6 76,68 58,68" fill="url(#pet-rainbow)" opacity=".5" />
        <path d="M31 42 L39 24" stroke="#fff" strokeOpacity=".75" strokeWidth="2.6" strokeLinecap="round" />
        <g className="p-face">
          <ellipse className="p-eye" cx="33" cy="49" rx="2.8" ry="3.8" fill="#10162a" /><ellipse className="p-eye" cx="47" cy="49" rx="2.8" ry="3.8" fill="#10162a" />
          <path d="M36 58 Q40 62 44 58" stroke="#10162a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <ellipse cx="28" cy="57" rx="3" ry="1.8" fill="#ff8fb0" opacity=".55" /><ellipse cx="52" cy="57" rx="3" ry="1.8" fill="#ff8fb0" opacity=".55" />
        </g>
      </g></g>
    </Svg>
  )
}

export function Bully({ w, h }) {
  // Legs: back-far, back-near, front-far, front-near. data-ox/oy = the hip each swings from, data-ph = its stride phase.
  const leg = (x, y, fill, ph, paw) => (
    <g key={x}><rect className="p-leg" data-ox={x + 5} data-oy="62" data-ph={ph} x={x} y="62" width="11" height="22" rx="5" fill={fill} /><rect x={x} y="73" width="11" height="11" rx="5" fill="#c98a55" /><ellipse cx={x + 5.5} cy="85" rx="7.5" ry="3.3" fill={paw} /></g>
  )
  return (
    <Svg w={w} h={h} box="0 0 130 100">
      <defs><linearGradient id="pet-fur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3d47" /><stop offset="1" stopColor="#25272e" /></linearGradient></defs>
      <ellipse cx="62" cy="88" rx="48" ry="5" fill="#000" opacity=".3" />
      <g className="p-bob"><g className="p-body">
        <path className="p-tail" data-ox="24" data-oy="38" d="M24 40 C10 36 6 26 10 16 C12 24 18 30 28 34 Z" fill="#2a2c34" />
        {leg(26, 0, '#2d2f37', 1, '#d09a62')}{leg(38, 0, '#25272e', -1, '#b8854f')}
        <rect x="20" y="30" width="68" height="36" rx="17" fill="url(#pet-fur)" />
        <ellipse cx="86" cy="50" rx="15" ry="18" fill="url(#pet-fur)" />
        <ellipse cx="33" cy="52" rx="14" ry="16" fill="#3d404b" />
        <ellipse cx="90" cy="58" rx="8" ry="11" fill="#f3ece0" /><ellipse cx="82" cy="66" rx="6" ry="4.5" fill="#c98a55" />
        {leg(68, 0, '#2d2f37', -1, '#d09a62')}{leg(80, 0, '#35383f', 1, '#d9a46c')}
        <rect x="82" y="36" width="9" height="14" rx="3" fill="#ff5d6c" /><circle cx="87" cy="52" r="2.6" fill="#ffd24d" />
        <g className="p-head" data-ox="86" data-oy="40">
          <rect x="84" y="12" width="34" height="32" rx="12" fill="url(#pet-fur)" />
          <rect x="102" y="26" width="22" height="17" rx="8" fill="#c98a55" />
          <path className="p-ear" data-ox="96" data-oy="16" d="M90 14 L102 8 L104 22 Z" fill="#1f2127" /><path d="M94 15 L101 11 L102 19 Z" fill="#f0a0b0" />
          <ellipse cx="122" cy="29" rx="4" ry="3" fill="#0e0f12" />
          <path d="M106 38 Q114 42 122 38" stroke="#14151a" strokeWidth="2" fill="none" strokeLinecap="round" />
          <g className="p-eyeopen"><g className="p-eye"><circle cx="100" cy="26" r="3.6" fill="#f4f1ea" /><circle cx="101" cy="26.4" r="2" fill="#2a1a10" /></g></g>
          <path className="p-eyeclosed" d="M96.5 27 Q100 30 103.5 27" stroke="#0e0f12" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0" />
          <path d="M94 20 Q100 17 106 19" stroke="#15161b" strokeWidth="2" fill="none" strokeLinecap="round" /><ellipse cx="97" cy="19" rx="2.6" ry="1.6" fill="#c98a55" /><ellipse cx="108" cy="21" rx="2.4" ry="1.5" fill="#c98a55" />
        </g>
      </g></g>
      <g className="p-zzz" fill="#cfe3ff" fontFamily="Segoe UI, sans-serif" fontWeight="700">
        <text className="p-z" x="112" y="12" fontSize="16" opacity="0">z</text><text className="p-z" x="112" y="12" fontSize="12" opacity="0">z</text><text className="p-z" x="112" y="12" fontSize="9" opacity="0">z</text>
      </g>
    </Svg>
  )
}

export function Ghost({ w, h, tone = 'white' }) {
  const white = tone === 'white'
  const fill = white ? '#f5f5f5' : '#17171b', ink = white ? '#0b0b0b' : '#f5f5f5', edge = white ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.35)'
  return (
    <Svg w={w} h={h} box="0 0 100 110">
      <g className="p-bob"><g className="p-body">
        <path d="M18 100 V52 C18 26 34 12 50 12 C66 12 82 26 82 52 V100 L70 90 L60 100 L50 90 L40 100 L30 90 Z" fill={fill} stroke={edge} strokeWidth="3" strokeLinejoin="round" />
        <g className="p-eye"><ellipse cx="38" cy="52" rx="5" ry="7" fill={ink} /><ellipse cx="62" cy="52" rx="5" ry="7" fill={ink} /></g>
        <path className="p-mouth" d="M42 68 Q50 74 58 68" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
      </g></g>
    </Svg>
  )
}

export const GhostWhite = (p) => <Ghost {...p} tone="white" />
export const GhostBlack = (p) => <Ghost {...p} tone="black" />

export function Camo({ w, h }) {
  return (
    <Svg w={w} h={h} box="0 0 100 112">
      <g className="p-bob"><g className="p-body">
        <rect className="p-arm" data-ox="26" data-oy="70" data-ph="-1" x="18" y="68" width="11" height="26" rx="5" fill="#59673a" />
        <rect className="p-leg" data-ox="42" data-oy="94" data-ph="1" x="34" y="94" width="13" height="16" rx="5" fill="#3f4a28" />
        <rect className="p-leg" data-ox="58" data-oy="94" data-ph="-1" x="53" y="94" width="13" height="16" rx="5" fill="#4b5a30" />
        <rect x="30" y="62" width="40" height="38" rx="10" fill="#6b7a45" />
        <circle cx="42" cy="76" r="5" fill="#4a5630" /><circle cx="60" cy="86" r="6" fill="#59673a" />
        <circle cx="50" cy="52" r="24" fill="#e6c79c" />
        <path d="M24 50 C24 24 76 24 76 50 Z" fill="#59673a" />
        <circle cx="38" cy="36" r="5" fill="#3f4a28" /><circle cx="58" cy="32" r="6" fill="#7d8a52" /><circle cx="66" cy="42" r="4" fill="#3f4a28" />
        <rect x="21" y="48" width="58" height="6" rx="3" fill="#3f4a28" />
        <g className="p-eye"><circle cx="42" cy="62" r="3" fill="#2a1a10" /><circle cx="58" cy="62" r="3" fill="#2a1a10" /></g>
        <path d="M44 72 Q50 76 56 72" stroke="#7a4a2a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <rect className="p-arm" data-ox="72" data-oy="70" data-ph="1" x="71" y="68" width="11" height="26" rx="5" fill="#6b7a45" />
      </g></g>
    </Svg>
  )
}

export function Pixel({ w, h }) {
  return (
    <Svg w={w} h={h} box="0 0 110 100">
      <g className="p-bob"><g className="p-body" fill="#dce562" shapeRendering="crispEdges">
        <path d="M22 34h8v8h-8zM74 34h8v8h-8zM30 42h8v8h-8zM66 42h8v8h-8zM22 50h60v8H22zM14 58h76v8H14zM14 66h8v8h-8zM30 66h44v8H30zM82 66h8v8h-8zM22 74h8v8h-8zM74 74h8v8h-8z" />
        <path className="p-eye" d="M38 50h8v8h-8zM58 50h8v8h-8z" fill="#054167" />
        <g className="p-f1"><path d="M30 82h16v8H30zM58 82h16v8H58z" fill="#89ff82" /></g>
        <g className="p-f2" opacity="0"><path d="M22 82h16v8H22zM66 82h16v8H66z" fill="#89ff82" /></g>
      </g></g>
    </Svg>
  )
}

export function Snowman({ w, h }) {
  return (
    <Svg w={w} h={h} box="0 0 100 120">
      <defs><radialGradient id="pet-mist"><stop offset="0" stopColor="#cfeaff" stopOpacity=".5" /><stop offset=".6" stopColor="#bfe0ff" stopOpacity=".18" /><stop offset="1" stopColor="#bfe0ff" stopOpacity="0" /></radialGradient></defs>
      <ellipse className="p-mist" cx="50" cy="66" rx="78" ry="74" fill="url(#pet-mist)" />
      <g className="p-bob"><g className="p-body">
        <circle cx="50" cy="88" r="26" fill="#fff" /><circle cx="50" cy="52" r="20" fill="#fff" />
        <rect x="34" y="22" width="32" height="8" rx="3" fill="#d62839" /><rect x="40" y="6" width="20" height="18" rx="3" fill="#d62839" /><rect x="40" y="18" width="20" height="5" fill="#fff8ec" />
        <g className="p-eye"><circle cx="43" cy="48" r="2.8" fill="#222" /><circle cx="57" cy="48" r="2.8" fill="#222" /></g>
        <path d="M50 54 L68 58 L50 60 Z" fill="#f08a24" />
        <path d="M32 68 Q50 78 68 68 L68 78 Q50 88 32 78 Z" fill="#d62839" />
        <circle cx="50" cy="86" r="2.4" fill="#222" /><circle cx="50" cy="98" r="2.4" fill="#222" />
      </g></g>
    </Svg>
  )
}

export function Robot({ w, h }) {
  return (
    <Svg w={w} h={h} box="0 0 110 110">
      <g className="p-bob"><g className="p-body">
        <rect x="52" y="8" width="4" height="14" fill="#39ff88" /><circle className="p-antenna" cx="54" cy="8" r="5" fill="#39ff88" />
        <rect x="22" y="22" width="66" height="54" rx="16" fill="#1c2433" stroke="#39ff88" strokeWidth="2.5" />
        <rect x="30" y="38" width="50" height="20" rx="10" fill="#06100b" stroke="#39ff88" strokeWidth="1.5" />
        <g className="p-visor"><g className="p-eye"><rect x="40" y="43" width="9" height="10" rx="4" fill="#39ff88" /><rect x="61" y="43" width="9" height="10" rx="4" fill="#39ff88" /></g></g>
        <rect x="32" y="82" width="46" height="20" rx="8" fill="#1c2433" stroke="#39ff88" strokeWidth="2" />
        <rect x="48" y="88" width="14" height="8" rx="3" fill="#39ff88" opacity=".6" />
      </g></g>
    </Svg>
  )
}

// A round, fluffy, snow-white furball with big glossy eyes and little tan ears. Drawn from scratch for PrismTB.
export function Poro({ w, h }) {
  return (
    <Svg w={w} h={h} box="0 0 100 94">
      <defs><radialGradient id="pet-poro" cx=".42" cy=".32" r=".85"><stop offset="0" stopColor="#f6fbff" /><stop offset=".65" stopColor="#dcebf6" /><stop offset="1" stopColor="#b4cde2" /></radialGradient></defs>
      <ellipse cx="50" cy="89" rx="30" ry="4" fill="#000" opacity=".25" />
      <g className="p-bob"><g className="p-body">
        <ellipse cx="34" cy="84" rx="9" ry="5.5" fill="#5f7691" /><ellipse cx="66" cy="84" rx="9" ry="5.5" fill="#5f7691" />
        <g className="p-ear" data-ox="30" data-oy="22"><path d="M30 24 C14 24 10 8 22 5 C30 4 33 11 28 14" stroke="#9a6a2c" strokeWidth="8" fill="none" strokeLinecap="round" /><path d="M30 24 C14 24 10 8 22 5 C30 4 33 11 28 14" stroke="#d4a054" strokeWidth="3.4" fill="none" strokeLinecap="round" /></g>
        <g className="p-ear" data-ox="70" data-oy="22"><path d="M70 24 C86 24 90 8 78 5 C70 4 67 11 72 14" stroke="#9a6a2c" strokeWidth="8" fill="none" strokeLinecap="round" /><path d="M70 24 C86 24 90 8 78 5 C70 4 67 11 72 14" stroke="#d4a054" strokeWidth="3.4" fill="none" strokeLinecap="round" /></g>
        <g fill="url(#pet-poro)">
          <circle cx="50" cy="50" r="35" /><circle cx="20" cy="54" r="11" /><circle cx="80" cy="54" r="11" /><circle cx="28" cy="76" r="11" /><circle cx="72" cy="76" r="11" /><circle cx="50" cy="81" r="12" /><circle cx="32" cy="24" r="10" /><circle cx="68" cy="24" r="10" /><circle cx="50" cy="17" r="10" />
        </g>
        <g className="p-face">
          <g className="p-eyeopen"><g className="p-eye"><ellipse cx="39" cy="50" rx="6.5" ry="8" fill="#101827" /><ellipse cx="61" cy="50" rx="6.5" ry="8" fill="#101827" /><circle cx="41" cy="47" r="2.6" fill="#fff" /><circle cx="63" cy="47" r="2.6" fill="#fff" /><circle cx="37.5" cy="53" r="1.2" fill="#fff" opacity=".7" /><circle cx="59.5" cy="53" r="1.2" fill="#fff" opacity=".7" /></g></g>
          <path d="M45 62 Q50 65 55 62" stroke="#3a4a60" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <g fill="#fbfdff"><circle cx="40" cy="70" r="7" /><circle cx="50" cy="73" r="8" /><circle cx="60" cy="70" r="7" /><circle cx="33" cy="66" r="5" /><circle cx="67" cy="66" r="5" /></g>
          <ellipse className="p-tongue" cx="50" cy="75" rx="3.2" ry="3.8" fill="#ff8fa6" opacity="0" />
        </g>
      </g></g>
    </Svg>
  )
}

export const ART = { poro: Poro, prism: Prism, bully: Bully, 'ghost-white': GhostWhite, 'ghost-black': GhostBlack, camo: Camo, pixel: Pixel, snowman: Snowman, robot: Robot }
