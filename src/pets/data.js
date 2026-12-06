// The pets you can have on the bar. Sizes are in pixels on the bar; the art is drawn bigger and scaled down.
// They live inside the bar. Only the 8-bit invader (free: true) may also roam on top of it.
export const PETS = [
  { id: 'prism', label: 'Prism', w: 38, h: 34, name: 'Prisma', blurb: 'Tumbles over its own corners' },
  { id: 'bully', label: 'American bully', w: 56, h: 43, name: 'Rocky', blurb: 'Trots, zooms, scratches its ears, naps' },
  { id: 'ghost-white', label: 'White ghost', w: 32, h: 36, name: 'Boo', blurb: 'Floats straight through your icons' },
  { id: 'ghost-black', label: 'Black ghost', w: 32, h: 36, name: 'Shade', blurb: 'Floats straight through your icons' },
  { id: 'camo', label: 'Camo soldier', w: 34, h: 38, name: 'Sarge', blurb: 'Crawls, climbs icons, stands guard' },
  { id: 'pixel', label: '8-bit invader', w: 40, h: 36, free: true, name: 'Pixel', blurb: 'Walks, climbs, hangs from the top' },
  { id: 'snowman', label: 'Snowman', w: 32, h: 38, name: 'Frosty', blurb: 'Cold air, snowflakes and a snow trail' },
  { id: 'poro', label: 'Poro', w: 34, h: 32, name: 'Poro', blurb: 'A fluffy bouncy snow-furball: hops, wiggles, snacks' },
  { id: 'robot', label: 'Neon robot', w: 36, h: 36, name: 'Volt', blurb: 'Patrols the bar with a glowing visor' },
]
export const DEFAULT_PET = 'prism'
export const NAME_MAX = 16

export const findPet = (id) => PETS.find((p) => p.id === id) || null
// A name is what you typed, trimmed, no control characters, at most NAME_MAX characters. Empty = the pet's own name.
export const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX)
export function petNameOf(petNames, id) {
  const p = findPet(id)
  const own = petNames && typeof petNames[id] === 'string' ? cleanName(petNames[id]) : ''
  return own || (p ? p.name : '')
}
