// The logo as a 3D scene (three.js): the prism with TB on its front, a white beam of light that arrives and five coloured
// rays that leave. The light is drawn as soft ribbons (bright core, falling off to the sides, fading along their length),
// not as solid tubes. Scroll progress (0..1) drives everything: the prism appearing, the beam arriving, the rays
// growing, and the camera swinging round. It draws only when the progress or the size changes.
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const GROUND = 0x0b1020
const COLORS = ['#FF6B6B', '#FFB547', '#4ADE9A', '#8FB4FF', '#A78BFA'] // the five colours of the logo, top to bottom
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const seg = (p, a, b) => clamp((p - a) / (b - a))
const ease = (t) => 1 - Math.pow(1 - t, 3)
const mix = (a, b, t) => a + (b - a) * t

// Tileable noise drawn on a canvas: a fine grain plus a softer cloud, as grey levels in lo..hi.
function noiseTexture({ size = 256, lo = 0.3, hi = 0.7, cloud = 0.5, seed = 1 } = {}) {
  let r = seed * 9301 + 49297
  const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280 }
  const c = document.createElement('canvas'); c.width = c.height = size
  const g = c.getContext('2d')
  const small = document.createElement('canvas'); small.width = small.height = size / 8
  const sg = small.getContext('2d'), sd = sg.createImageData(small.width, small.height)
  for (let i = 0; i < sd.data.length; i += 4) { const v = rnd() * 255; sd.data[i] = sd.data[i + 1] = sd.data[i + 2] = v; sd.data[i + 3] = 255 }
  sg.putImageData(sd, 0, 0)
  g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, size, size)
  const img = g.getImageData(0, 0, size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (img.data[i] / 255) * cloud + rnd() * (1 - cloud)
    img.data[i] = img.data[i + 1] = img.data[i + 2] = (lo + (hi - lo) * v) * 255
    img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4
  return t
}

// A ribbon of light from A to B that always faces the camera. u runs along it, v across it.
const RIBBON_VERT = /* glsl */ `
  uniform vec3 uA; uniform vec3 uB; uniform float uWidth;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = mix(uA, uB, uv.x);
    vec4 va = viewMatrix * vec4(uA, 1.0), vb = viewMatrix * vec4(uB, 1.0);
    vec2 d = normalize((vb.xy / max(0.0001, -vb.z)) - (va.xy / max(0.0001, -va.z)) + 1e-5);
    vec2 n = vec2(-d.y, d.x);
    vec4 v = viewMatrix * vec4(p, 1.0);
    v.xy += n * (uv.y - 0.5) * uWidth;
    gl_Position = projectionMatrix * v;
  }
`
const RIBBON_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uGrow; uniform float uHead; uniform vec2 uFade; uniform float uHot;
  varying vec2 vUv;
  void main() {
    float across = abs(vUv.y - 0.5) * 2.0;
    float core = exp(-pow(across * 4.2, 2.0));
    float halo = exp(-pow(across * 1.5, 2.0));
    float along = smoothstep(0.0, uFade.x, vUv.x) * (1.0 - smoothstep(uFade.y, 1.0, vUv.x));
    float head = uGrow > 0.995 ? 1.0 : 1.0 - smoothstep(uGrow - uHead, uGrow, vUv.x); // the front edge is soft only while it travels
    float a = (core + halo * 0.38) * along * head * step(vUv.x, uGrow + 0.0001);
    vec3 col = mix(uColor, vec3(1.0), core * 0.4) * uHot;
    gl_FragColor = vec4(col * a, a);
  }
`

export function createPrismScene(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  if (!renderer.getContext()) throw new Error('no webgl')
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.toneMapping = THREE.NoToneMapping // the output pass tone-maps once, at the end
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
  renderer.domElement.setAttribute('aria-hidden', 'true')

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(GROUND)
  const pm = new THREE.PMREMGenerator(renderer)
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = env
  scene.environmentIntensity = 0.55
  const key = new THREE.DirectionalLight(0xffffff, 0.7); key.position.set(-5, 7, 9); scene.add(key)
  const rim = new THREE.DirectionalLight(0x9db8ff, 0.8); rim.position.set(7, 2, -6); scene.add(rim)

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
  const target = new THREE.Vector3(0.7, -0.45, 0) // aimed low, so the prism sits high and clear of the headline

  // ---- the prism, drawn like the logo: a blue half and a white half, TB cut into the front in navy ----
  // Logo coordinates (512 box) become scene units: x = (px - 256) / 100, y = -(py - 241) / 100.
  const X = (px) => (px - 256) / 100, Y = (py) => -(py - 241) / 100
  const half = (pts) => { const sh = new THREE.Shape(); sh.moveTo(X(pts[0][0]), Y(pts[0][1])); pts.slice(1).forEach((p) => sh.lineTo(X(p[0]), Y(p[1]))); sh.closePath(); return sh }
  const grain = noiseTexture({ lo: 0.3, hi: 0.7, cloud: 0.35, seed: 3 })
  const frost = noiseTexture({ lo: 0.14, hi: 0.4, cloud: 0.55, seed: 7 })
  const lettersGrain = noiseTexture({ lo: 0.2, hi: 0.8, cloud: 0.2, seed: 11 })
  const tile = (t, k) => { t.repeat.set(k, k); return t }
  tile(grain, 0.55); tile(frost, 0.55); tile(lettersGrain, 1.6)
  const DEPTH = 0.62
  const slab = { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 6 }
  const geoL = new THREE.ExtrudeGeometry(half([[256, 82], [88, 400], [256, 400]]), slab); geoL.translate(0, 0, -DEPTH / 2)
  const geoR = new THREE.ExtrudeGeometry(half([[256, 82], [424, 400], [256, 400]]), slab); geoR.translate(0, 0, -DEPTH / 2)
  const face = (hex, glow) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 1, roughnessMap: frost, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, emissive: hex, emissiveIntensity: glow, bumpMap: grain, bumpScale: 0.5, envMapIntensity: 0.75, sheen: 0.4, sheenColor: new THREE.Color(0xdbe7ff) })
  const matL = face(0x8fb4ff, 0.1), matR = face(0xdde4f2, 0.0)
  const prismGroup = new THREE.Group()
  prismGroup.add(new THREE.Mesh(geoL, matL), new THREE.Mesh(geoR, matR))
  const rect = (x0, y0, x1, y1) => { const sh = new THREE.Shape(); sh.moveTo(X(x0), Y(y0)); sh.lineTo(X(x1), Y(y0)); sh.lineTo(X(x1), Y(y1)); sh.lineTo(X(x0), Y(y1)); sh.closePath(); return sh }
  const bowl = (cx, cy, r) => { const sh = new THREE.Shape(); sh.moveTo(X(cx), Y(cy - r)); sh.absarc(X(cx), Y(cy), r / 100, -Math.PI / 2, Math.PI / 2, false); sh.lineTo(X(cx), Y(cy + r)); sh.closePath(); return sh }
  const letters = [rect(175, 268, 250, 293.2), rect(200.2, 293.2, 225.4, 370), rect(268, 268, 293.2, 370), bowl(293.2, 293.5, 25.5), bowl(293.2, 344.5, 25.5)]
  const letterGeo = new THREE.ExtrudeGeometry(letters, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 })
  const navy = new THREE.MeshStandardMaterial({ color: 0x0b1f4b, roughness: 0.5, metalness: 0.25, bumpMap: lettersGrain, bumpScale: 1.6, envMapIntensity: 0.9 })
  const tb = new THREE.Mesh(letterGeo, navy); tb.position.z = DEPTH / 2 + 0.06 - 0.012
  prismGroup.add(tb)
  scene.add(prismGroup)

  // ---- light: ribbons of additive light ----
  const ribbonGeo = new THREE.PlaneGeometry(1, 1, 1, 1); ribbonGeo.translate(0.5, 0.5, 0) // u: 0..1 along, v: 0..1 across
  const ribbons = []
  const makeRibbon = (a, b, width, hex, hot, fade = [0.0, 1.0]) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT, fragmentShader: RIBBON_FRAG, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uA: { value: a }, uB: { value: b }, uWidth: { value: width }, uColor: { value: new THREE.Color(hex) }, uGrow: { value: 0 }, uHead: { value: 0.12 }, uFade: { value: new THREE.Vector2(fade[0], fade[1]) }, uHot: { value: hot } },
    })
    const m = new THREE.Mesh(ribbonGeo, mat); m.frustumCulled = false; scene.add(m); ribbons.push(m); return m
  }
  const ENTER = new THREE.Vector3(X(163), Y(262), 0.0)
  const beam = makeRibbon(new THREE.Vector3(-16, Y(262), 0), ENTER, 0.3, '#ffffff', 1.0, [0.45, 1.0])
  const RAYS = [[238, 148], [250, 205], [262, 262], [274, 319], [286, 376]]
  const rays = RAYS.map(([y0, y1], i) => {
    const from = new THREE.Vector3(X(343), Y(y0), 0)
    const dir = new THREE.Vector3(X(442) - X(343), Y(y1) - Y(y0), 0).normalize()
    return makeRibbon(from, from.clone().addScaledVector(dir, 20), 0.26, COLORS[i], 0.95, [0.01, 0.55])
  })

  // ---- a little dust floating in the beams, for depth ----
  const N = 260, dust = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) { dust[i * 3] = (Math.random() - 0.35) * 22; dust[i * 3 + 1] = (Math.random() - 0.5) * 9; dust[i * 3 + 2] = (Math.random() - 0.5) * 9 }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3))
  const dustMat = new THREE.PointsMaterial({ size: 0.035, color: 0xbcd0ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })
  const dustPts = new THREE.Points(dustGeo, dustMat); scene.add(dustPts)

  // ---- glow: only the hot cores bloom ----
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 }))
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.45, 1.0)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  let w = 1, h = 1, dirty = true, progress = 0
  const size = () => {
    w = host.clientWidth || 1200; h = host.clientHeight || 700
    renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(Math.round(w / 2), Math.round(h / 2)) // the glow is soft anyway: half resolution costs a quarter
    camera.aspect = w / h
    camera.fov = w / h < 1.2 ? 44 : 30
    camera.updateProjectionMatrix(); dirty = true
  }

  function setProgress(p) {
    progress = clamp(p)
    const k = ease(seg(progress, 0.03, 0.24)); prismGroup.scale.setScalar(mix(0.2, 1, k)); prismGroup.visible = k > 0.01
    tb.visible = k > 0.5
    beam.material.uniforms.uGrow.value = ease(seg(progress, 0.1, 0.36))
    rays.forEach((r, i) => { r.material.uniforms.uGrow.value = ease(seg(progress, 0.38 + i * 0.04, 0.7 + i * 0.04)) })
    // the camera swings round the prism as you scroll (the light and the prism stay put in the world)
    const az = mix(-0.38, 0.34, progress), el = mix(0.16, 0.04, progress), dist = camera.aspect < 1.2 ? 26 : 16
    camera.position.set(target.x + Math.sin(az) * dist, target.y + Math.sin(el) * dist, target.z + Math.cos(az) * Math.cos(el) * dist)
    camera.lookAt(target)
    dustPts.rotation.y = progress * 0.5
    dirty = true
  }

  const render = () => { if (!dirty) return; dirty = false; composer.render() }
  let raf = 0
  const loop = () => { raf = requestAnimationFrame(loop); render() }

  host.appendChild(renderer.domElement)
  const ro = new ResizeObserver(size)
  ro.observe(host)
  size()
  // Prepare every material's shader now, while the page loads, so the first frames inside the scene do not stall
  // (hidden objects would otherwise be prepared the moment they first appear, mid-scroll).
  prismGroup.visible = true; tb.visible = true
  try { renderer.compile(scene, camera); composer.render() } catch { /* prepared on first use instead */ }
  setProgress(0)
  loop()

  return {
    setProgress,
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect()
      renderer.domElement.remove()
      geoL.dispose(); geoR.dispose(); letterGeo.dispose(); grain.dispose(); frost.dispose(); lettersGrain.dispose()
      matL.dispose(); matR.dispose(); navy.dispose(); ribbonGeo.dispose(); ribbons.forEach((m) => m.material.dispose()); dustGeo.dispose(); dustMat.dispose()
      env.dispose(); pm.dispose(); composer.dispose(); renderer.dispose(); renderer.forceContextLoss()
    },
  }
}
