// A 3D desktop monitor drawn with three.js, with the page's live film as its screen.
// WebGL draws the monitor (bezel, back, neck, base, shadow). The film is NOT projected into the 3D scene: a projected plane
// is resampled on its way to the screen, which softens every letter. The monitor faces the camera and never moves, so the
// film is simply laid over the screen area as an ordinary flat element, at whole-pixel coordinates and exactly the size it
// is shown, which is as sharp as anything on a web page. Units are CSS pixels; the screen is SW scene units wide.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { gsap } from 'gsap'

const SW = 1000 // screen width in scene units (about CSS px on screen)
// The film is laid out as wide as it is SHOWN on screen, so one layout pixel is one screen pixel and nothing is shrunk or
// stretched (shrinking is what made it soft). LW follows the monitor's on-screen width; K turns layout pixels into scene units.
const FIT = 1.04 // how much wider than the screen the view is (room for the bezel)
let LW = 1100
let K = SW / LW
const BEZEL = 13 // side and top bezel
const CHIN = 24 // extra bezel under the screen
const NECK_LEN = 190
const FOV = 24

export const TONES = {
  black: { bezel: '#07080a', shell: '#1d1f25', stand: '#26282f', metal: 0.85, rough: 0.34, bezelRough: 0.62, bezelEnv: 0.12, bezelCoat: 0.1, bezelSpec: 0.12 },
  white: { bezel: '#f3f4f6', shell: '#dfe2e8', stand: '#e8eaee', metal: 0.7, rough: 0.38, bezelRough: 0.3, bezelEnv: 1, bezelCoat: 1, bezelSpec: 1 },
}

function roundedRect(shape, x, y, w, h, r) {
  const x1 = x + w, y1 = y + h
  shape.moveTo(x + r, y)
  shape.lineTo(x1 - r, y); shape.quadraticCurveTo(x1, y, x1, y + r)
  shape.lineTo(x1, y1 - r); shape.quadraticCurveTo(x1, y1, x1 - r, y1)
  shape.lineTo(x + r, y1); shape.quadraticCurveTo(x, y1, x, y1 - r)
  shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y)
  return shape
}

// A soft dark pool under the stand, drawn once on a canvas.
function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(128, 128, 8, 128, 128, 126)
  grad.addColorStop(0, 'rgba(0,0,0,.62)'); grad.addColorStop(0.5, 'rgba(0,0,0,.26)'); grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function createMonitor(host, slot, { tone = 'black', still = false } = {}) {
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  if (!gl.getContext()) throw new Error('no webgl')
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  gl.outputColorSpace = THREE.SRGBColorSpace
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.toneMappingExposure = 1.05
  gl.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  const pm = new THREE.PMREMGenerator(gl)
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = env
  scene.environmentIntensity = 0.85

  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(-500, 900, 900); scene.add(key)
  const rim = new THREE.DirectionalLight(0xbcd4ff, 0.7); rim.position.set(700, 300, -600); scene.add(rim)

  // ---- materials, one set that changes colour with the tone ----
  const mats = {
    bezel: new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 }),
    shell: new THREE.MeshPhysicalMaterial({ metalness: 0.85, roughness: 0.34 }),
    stand: new THREE.MeshPhysicalMaterial({ metalness: 0.85, roughness: 0.34 }),
    led: new THREE.MeshBasicMaterial({ color: 0x9bd1ff }),
  }
  const paint = (t) => {
    mats.bezel.color.set(t.bezel); mats.bezel.roughness = t.bezelRough; mats.bezel.envMapIntensity = t.bezelEnv; mats.bezel.clearcoat = t.bezelCoat; mats.bezel.specularIntensity = t.bezelSpec
    mats.shell.color.set(t.shell); mats.shell.metalness = t.metal; mats.shell.roughness = t.rough
    mats.stand.color.set(t.stand); mats.stand.metalness = t.metal; mats.stand.roughness = t.rough
  }
  let current = TONES[tone] ? tone : 'black'
  paint(TONES[current])

  // ---- the monitor: pivot (turns about the foot) > rig (screen centre is its origin) ----
  const pivot = new THREE.Group(); scene.add(pivot)
  const rig = new THREE.Group(); pivot.add(rig)
  const body = new THREE.Group(); rig.add(body)
  const disposables = []
  const own = (o) => { disposables.push(o); return o }
  let SH = 0, dims = null, shadow = null, shadowTex = null

  function build(sh) {
    while (body.children.length) body.remove(body.children[0])
    disposables.splice(0).forEach((d) => d.dispose && d.dispose())
    SH = sh
    const Wo = SW + BEZEL * 2, Ho = sh + BEZEL * 2 + CHIN
    const cy = -CHIN / 2 // the outer frame is lower than the screen by half the chin

    // front bezel: a rounded slab with the screen cut out of it
    const outer = roundedRect(new THREE.Shape(), -Wo / 2, cy - Ho / 2, Wo, Ho, 26)
    outer.holes.push(roundedRect(new THREE.Path(), -SW / 2 + 1, -sh / 2 + 1, SW - 2, sh - 2, 4))
    const bezelGeo = own(new THREE.ExtrudeGeometry(outer, { depth: 9, bevelEnabled: true, bevelThickness: 2.5, bevelSize: 2.5, bevelSegments: 4, curveSegments: 20 }))
    const bezel = new THREE.Mesh(bezelGeo, mats.bezel); bezel.position.z = -9; body.add(bezel)

    // back shell, a little smaller than the front so the edge reads as a thin rim
    const shellGeo = own(new RoundedBoxGeometry(Wo - 10, Ho - 10, 26, 6, 16))
    const shell = new THREE.Mesh(shellGeo, mats.shell); shell.position.set(0, cy, -23); body.add(shell)

    // power light on the chin
    const ledGeo = own(new THREE.SphereGeometry(2.2, 12, 8))
    const led = new THREE.Mesh(ledGeo, mats.led); led.position.set(Wo / 2 - 46, cy - Ho / 2 + 14, 1); body.add(led)

    // neck and foot
    const bodyBottom = cy - Ho / 2
    const neckGeo = own(new RoundedBoxGeometry(150, NECK_LEN, 22, 4, 9))
    const neck = new THREE.Mesh(neckGeo, mats.stand); neck.position.set(0, bodyBottom + 44 - NECK_LEN / 2, -44); body.add(neck)
    const neckBottom = bodyBottom + 44 - NECK_LEN
    const baseGeo = own(new RoundedBoxGeometry(400, 13, 250, 5, 6))
    const base = new THREE.Mesh(baseGeo, mats.stand); base.position.set(0, neckBottom - 5, -62); body.add(base)

    const footY = neckBottom - 5 - 6.5 // underside of the foot, in rig coordinates
    dims = { Wo, top: sh / 2 + BEZEL, footY }
    pivot.position.set(0, 0, -62)
    rig.position.set(0, -footY, 62)

    // contact shadow, fixed to the ground
    if (!shadow) {
      shadowTex = shadowTexture()
      shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
      shadow.rotation.x = -Math.PI / 2; scene.add(shadow)
    }
    shadow.scale.set(760, 460, 1); shadow.position.set(0, 0.5, -62)

    layout()
  }

  // ---- camera, sized to the host ----
  const camera = new THREE.PerspectiveCamera(FOV, 1, 20, 12000)
  // The monitor is still: it is drawn when something changes (size, colour), not every frame. A moving 3D layer is
  // what makes text soft, and a still one costs nothing while idle.
  const draw = () => gl.render(scene, camera)
  function layout() {
    if (!dims) return
    const w = host.clientWidth || 1000, h = host.clientHeight || 700
    gl.setSize(w, h)
    camera.aspect = w / h; camera.fov = FOV; camera.updateProjectionMatrix()
    const totalH = -dims.footY + dims.top // foot to top of bezel, px
    const fitW = dims.Wo * FIT, fitH = totalH * 1.12
    const t = Math.tan((FOV * Math.PI) / 360)
    const d = Math.max(fitW / (2 * t * camera.aspect), fitH / (2 * t))
    const cyWorld = totalH / 2 // world y of the middle of the monitor (foot is at y = 0)
    camera.position.set(0, cyWorld, d); camera.lookAt(0, cyWorld, 0)
    // screen pixels per scene unit at the screen plane: lay the film out exactly that wide, so one layout pixel is one screen pixel
    const want = Math.min(1700, Math.max(640, Math.round(SW * (h / (2 * d * t)))))
    if (Math.abs(want - LW) >= 2) { LW = want; K = SW / LW; slot.style.width = LW + 'px' } // the film reflows; the observer below re-measures its height
    // lay the film over the screen: the screen's centre is at world y = -footY (the foot stands at y = 0), straight in front of the camera
    const ppu = h / (2 * d * t)
    const cyPx = h / 2 - (-dims.footY - cyWorld) * ppu
    slot.style.left = Math.round(w / 2 - LW / 2) + 'px'
    slot.style.top = Math.round(cyPx - slot.offsetHeight / 2) + 'px'
    draw()
  }

  // ---- DOM: two layers inside the host, the monitor behind, the film in front ----
  host.dataset.three = ''
  const aspectOf = (sh) => { const Wo = SW + BEZEL * 2, Ho = sh + BEZEL * 2 + CHIN; const totalH = Ho + NECK_LEN - 44 + 13 + 10; return (Wo * FIT) / (totalH * 1.12) }
  LW = Math.min(1700, Math.max(640, Math.round(((host.clientWidth || 1100) * SW) / ((SW + BEZEL * 2) * FIT)))); K = SW / LW
  const guess = (LW * (680 / 1280) + 2 * Math.max(22, 0.044 * LW)) * K // the frame's height, before it is measured
  host.style.aspectRatio = String(aspectOf(guess))
  const layerStyle = (el) => { el.style.position = 'absolute'; el.style.inset = '0'; el.style.width = '100%'; el.style.height = '100%' }
  layerStyle(gl.domElement); gl.domElement.style.pointerEvents = 'none'; gl.domElement.setAttribute('aria-hidden', 'true')
  // the film sits on top of the monitor drawing, as a plain positioned element (no transform: whole pixels, no resampling)
  slot.style.position = 'absolute'; slot.style.zIndex = '2'
  slot.dataset.three = ''
  slot.style.width = LW + 'px'
  host.appendChild(gl.domElement)
  host.appendChild(slot) // after the canvas, so it is drawn on top
  build(guess)
  layout()

  // The frame's real height is known once it has laid out at SW wide; rebuild the body to match.
  let roFrame = 0
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(roFrame)
    roFrame = requestAnimationFrame(() => { // after the browser has finished measuring, not during it
      const h = slot.offsetHeight * K
      if (h && Math.abs(h - SH) > 2) { host.style.aspectRatio = String(aspectOf(h)); build(h) }
      layout()
    })
  })
  ro.observe(slot); ro.observe(host)


  const api = {
    setActive() {}, // nothing runs between draws
    setTone(name) {
      if (!TONES[name] || name === current) return
      const from = TONES[current], to = TONES[name]
      current = name; host.dataset.tone = name
      const c = (k) => ({ a: new THREE.Color(from[k]), b: new THREE.Color(to[k]) })
      const bz = c('bezel'), sh = c('shell'), st = c('stand'), p = { t: 0 }
      gsap.to(p, {
        t: 1, duration: still ? 0 : 0.7, ease: 'power2.inOut',
        onUpdate: () => {
          mats.bezel.color.copy(bz.a).lerp(bz.b, p.t); mats.shell.color.copy(sh.a).lerp(sh.b, p.t); mats.stand.color.copy(st.a).lerp(st.b, p.t)
          mats.bezel.envMapIntensity = from.bezelEnv + (to.bezelEnv - from.bezelEnv) * p.t; mats.bezel.roughness = from.bezelRough + (to.bezelRough - from.bezelRough) * p.t; mats.bezel.clearcoat = from.bezelCoat + (to.bezelCoat - from.bezelCoat) * p.t; mats.bezel.specularIntensity = from.bezelSpec + (to.bezelSpec - from.bezelSpec) * p.t
          const m = from.metal + (to.metal - from.metal) * p.t; mats.shell.metalness = mats.stand.metalness = m
          draw()
        },
        onComplete: () => paint(to),
      })
    },
    get tone() { return current },
    dispose() {
      ro.disconnect(); cancelAnimationFrame(roFrame)
      // hand the film back to the page before the layers go
      slot.style.width = ''; slot.style.position = ''; slot.style.zIndex = ''; slot.style.left = ''; slot.style.top = ''; slot.style.removeProperty('--sheen'); delete slot.dataset.three
      if (slot.parentNode) slot.parentNode.removeChild(slot)
      host.appendChild(slot)
      gl.domElement.remove()
      host.style.aspectRatio = ''; delete host.dataset.three; delete host.dataset.tone
      disposables.splice(0).forEach((d) => d.dispose && d.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      if (shadow) { shadow.geometry.dispose(); shadow.material.dispose() }
      if (shadowTex) shadowTex.dispose()
      env.dispose(); pm.dispose(); gl.dispose(); gl.forceContextLoss()
    },
  }
  host.dataset.tone = current
  draw()
  return api
}
