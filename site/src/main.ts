import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EVENTS, type Actor, type TrailEvent } from './events'
import { Boar, Clip, Forest, HAZE, Junglefowl, Macaque, Person, plantGeometry } from './world'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- scene ---------- */
const canvas = $<HTMLCanvasElement>('#scene')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.12

const scene = new THREE.Scene()
scene.background = new THREE.Color(HAZE)
scene.fog = new THREE.Fog(HAZE, 9, 40)
const sky = new THREE.HemisphereLight(0xe9f3e2, 0x5a5a38, 2.1)
const sun = new THREE.DirectionalLight(0xffe3b0, 3.2)
sun.position.set(-7, 13, 5)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 34 })
sun.shadow.normalBias = 0.03
scene.add(sky, sun)

const forest = new Forest()
scene.add(forest.group)

const DECK = 0.135
const hiker = new Person({ shirt: 0xe9e2cf, trousers: 0x39474d, skin: 0x9a6a48, hat: 0xc9b27c, pack: 0x1f4f7a })
hiker.group.position.y = DECK
scene.add(hiker.group)
const clip = new Clip()
clip.group.position.set(0, 1.3, 0.385)
hiker.body.add(clip.group)

const actors: Record<Actor, THREE.Group> = {
  caller: new THREE.Group(), boar: new THREE.Group(), friends: new THREE.Group(), passer: new THREE.Group(), bird: new THREE.Group(),
  monkey: new THREE.Group(), hidden: new THREE.Group(),
}
const caller = new Person({ shirt: 0xc8452f, trousers: 0x5b5344, skin: 0xc08a62 })
actors.caller.add(caller.group)
const boar = new Boar()
actors.boar.add(boar.group)
const bird = new Junglefowl()
bird.group.scale.setScalar(1.35)
actors.bird.add(bird.group)
const monkey = new Macaque()
monkey.group.scale.setScalar(1.25)
actors.monkey.add(monkey.group)
// A dark shape with ferns in front of it, so no camera could name it.
const shape = new Boar()
const shade = new THREE.MeshStandardMaterial({ color: 0x2b2a22, roughness: 1, flatShading: true })
shape.group.traverse((o) => { if (o instanceof THREE.Mesh) o.material = shade })
shape.group.rotation.y = 1.2
actors.hidden.add(shape.group)
const fernGeo = plantGeometry(9, 1.25, 0.26, 0.75), fernMat = new THREE.MeshStandardMaterial({ color: 0x4f7a3a, roughness: 0.9, flatShading: true, side: THREE.DoubleSide })
for (const [x, z, s] of [[-0.75, -0.65, 1], [0.05, -0.95, 1.1], [-0.95, 0.35, 0.8], [0.8, -0.5, 0.9]]) {
  const f = new THREE.Mesh(fernGeo, fernMat)
  f.position.set(x, 0, z); f.scale.setScalar(s); f.castShadow = true
  f.userData.cover = true
  actors.hidden.add(f)
}
const friends = [
  new Person({ shirt: 0xd9a441, trousers: 0x3c3f4a, skin: 0x7d5236 }),
  new Person({ shirt: 0x5d8f8a, trousers: 0x5a4a3a, skin: 0xd0a07a, hat: 0xe8e2d2 }),
]
friends[0].group.position.x = -0.55
friends[1].group.position.set(0.5, 0, 0.35)
actors.friends.add(...friends.map((f) => f.group))
const passer = new Person({ shirt: 0x7a5a86, trousers: 0x2f3638, skin: 0xb98560 })
actors.passer.add(passer.group)
for (const a of Object.values(actors)) { a.visible = false; scene.add(a) }

// Area the rear camera covers.
const FOV = THREE.MathUtils.degToRad(74)
const coneMat = new THREE.MeshBasicMaterial({ color: 0xfaf6d8, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })
const cone = new THREE.Mesh(new THREE.CircleGeometry(6.4, 40, -Math.PI / 2 - FOV / 2, FOV).rotateX(-Math.PI / 2), coneMat)
cone.position.set(0, 0.17, 0.45)
scene.add(cone)

const COLOR = { strong: 0xe23a1c, gentle: 0xf0a81e, none: 0x2f8f6a }
const ring = new THREE.RingGeometry(0.955, 1, 72)
const makeRings = (n: number) => Array.from({ length: n }, () => {
  const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }))
  m.visible = false
  scene.add(m)
  return m
})
const soundRings = makeRings(4)
const buzzRings = [makeRings(3), makeRings(3)]
const pads = [-1, 1].map((s) => {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.07, 4, 10).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x20282b }))
  m.position.set(s * 0.13, 1.53, 0.03)
  hiker.body.add(m)
  return m
})

// The small screen the hiker reads, on the left wrist.
const watch = new THREE.MeshBasicMaterial({ color: 0x0c1210 })
const watchMesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.08), watch)
watchMesh.position.set(-0.05, -0.19, 0)
hiker.leftForearm.add(watchMesh)

/* ---------- camera ---------- */
type View = 'follow' | 'close' | 'rear'
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 90)
const controls = new OrbitControls(camera, canvas)
Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false, minPolarAngle: 0.7, maxPolarAngle: 1.5 })
canvas.style.touchAction = 'pan-y'
const VIEWS: Record<View, { pos: THREE.Vector3; look: THREE.Vector3; fov: number }> = {
  follow: { pos: new THREE.Vector3(2, 3.7, 9.5), look: new THREE.Vector3(0, 0.95, 0.9), fov: 38 },
  close: { pos: new THREE.Vector3(0.75, 1.85, 2.15), look: new THREE.Vector3(0, 1.42, 0.2), fov: 38 },
  rear: { pos: new THREE.Vector3(0, 1.46, 0.6), look: new THREE.Vector3(0, 1.1, 5), fov: 58 },
}
let view: View = 'follow'
let glide = 1
const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 38 }
camera.position.copy(VIEWS.follow.pos)
controls.target.copy(VIEWS.follow.look)

function setView(v: View) {
  view = v
  from.pos.copy(camera.position); from.look.copy(controls.target); from.fov = baseFov
  glide = calm ? 0.999 : 0
  controls.enabled = false
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)))
}
let baseFov = 38
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas.parentElement!
  renderer.setSize(w, h, false)
  camera.aspect = w / h
}
new ResizeObserver(resize).observe(canvas.parentElement!)
resize()

/* ---------- interface ---------- */
const picker = $('#picker')
for (const group of [...new Set(EVENTS.map((e) => e.group))]) {
  const set = document.createElement('div')
  set.className = 'group'
  set.setAttribute('role', 'group')
  set.setAttribute('aria-label', group)
  const h = document.createElement('h2')
  h.textContent = group
  set.append(h)
  for (const e of EVENTS.filter((x) => x.group === group)) {
    const b = document.createElement('button')
    b.textContent = e.label
    b.dataset.event = e.id
    b.setAttribute('aria-pressed', 'false')
    b.onclick = () => play(e)
    set.append(b)
  }
  picker.append(set)
}
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => { b.onclick = () => setView(b.dataset.view as View) })

const wrist = $('#wrist'), message = $('#message'), detail = $('#detail'), status = $('#status'), arrow = $('#arrow'), tag = $('#tag')
const motors = [$('#motor-l'), $('#motor-r')]
const stepEls = ['sense', 'decide', 'act'].map((s) => $(`[data-step="${s}"]`))
const loud = $('#loud'), motion = $('#motion')

const T = { decide: 1.5, act: 3, buzzEnd: 6.2, end: 9 }
let current: TrailEvent | null = null
let clock = 0
let stage = -1

function play(e: TrailEvent) {
  current = e
  clock = 0
  stage = -1
  for (const [k, a] of Object.entries(actors)) a.visible = k === e.actor
  document.querySelectorAll<HTMLButtonElement>('[data-event]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.event === e.id)))
  showDevice(null)
  setStage(0)
}

function showDevice(e: TrailEvent | null) {
  const level = e?.level ?? 'none'
  wrist.dataset.level = level
  message.textContent = e?.message ?? 'Listening'
  detail.textContent = e?.detail ?? 'Nothing to report'
  status.textContent = e?.blocked ? 'Camera blocked' : 'Working'
  wrist.toggleAttribute('data-fault', !!e?.blocked)
  arrow.toggleAttribute('data-show', level !== 'none' && !e?.blocked)
  // Point behind the wearer, leaning to the side the event came from.
  arrow.style.transform = `rotate(${-(e?.side ?? 0) * 45}deg)`
}

function setStage(n: number) {
  if (n === stage || !current) return
  stage = n
  const text = [current.sense, current.decide, current.act]
  stepEls.forEach((el, i) => {
    el.dataset.state = i < n ? 'done' : i === n ? 'now' : 'next'
    $<HTMLElement>(`[data-step="${el.dataset.step}"] dd`).textContent = i <= n ? text[i] : ''
  })
  if (n === 0) {
    loud.textContent = current.loud ? 'Buzzes' : 'Stays silent'
    // A simple alarm is right only when it warns for real events and is silent otherwise.
    loud.dataset.ok = current.blocked ? 'neutral' : String(current.loud === (current.group === 'Should warn'))
    motion.textContent = 'Buzzes all the time'
    motion.dataset.ok = 'neutral'
  }
  if (n === 2) {
    showDevice(current)
    // Real buzz when opened on an Android phone.
    if (current.level !== 'none' && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(current.level === 'strong' ? [400, 120, 400, 120, 400] : [150])
  }
}

/* ---------- simulation ---------- */
const buzzing = () => !!current && current.level !== 'none' && clock > T.act && clock < T.buzzEnd
const ease = (t: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(t, 0, 1), 3)
let speed = 1.25, phase = 0, now = 0
const v = new THREE.Vector3(), bounds = new THREE.Box3()
let found = false

function step(dt: number) {
  now += dt
  const e = current
  if (e) {
    clock += dt
    if (clock > T.act) setStage(2)
    else if (clock > T.decide) setStage(1)
    if (clock > T.end && e.actor) actors[e.actor].visible = false
  }

  // The hiker stops to look when warned, then walks on.
  const stops = !!e && e.level !== 'none' && clock > T.act + 0.2 && clock < T.end
  const target = calm || stops ? 0 : 1.25
  speed += (target - speed) * Math.min(1, dt * 5)
  phase += dt * speed * 3.9
  forest.advance(speed * dt)
  hiker.walk(phase, speed / 1.25)
  const turn = stops ? (e!.side || 0.75) * -1.05 : Math.sin(now * 0.5) * 0.12
  hiker.head.rotation.y += (turn - hiker.head.rotation.y) * Math.min(1, dt * 5)

  if (e) {
    const t = clock
    if (e.actor === 'caller') {
      if (t <= dt) actors.caller.position.set(-2.15, 0, 1.4)
      actors.caller.position.z += speed * dt * 0.75
      actors.caller.rotation.y = -0.85
      caller.walk(0, 0)
      caller.wave(now)
    } else if (e.actor === 'boar') {
      const k = ease(t / 3.2)
      actors.boar.position.set(4.6 - k * 3.7, 0.12 * k, 5.6 - k * 1.5)
      actors.boar.rotation.y = 1.15 - k * 0.95
      boar.trot(t * 13, 1 - k)
    } else if (e.actor === 'monkey') {
      const k = ease(t / 3.4)
      actors.monkey.position.set(-3.6 + k * 3, DECK * k, 5.4 - k * 1.5)
      actors.monkey.rotation.y = -1.2 + k * 1.1
      monkey.prowl(t, Math.max(1 - k, speed / 1.6))
    } else if (e.actor === 'hidden') {
      if (t <= dt) actors.hidden.position.set(2.45, 0, 2.2)
      actors.hidden.position.z += speed * dt * 0.42
    } else if (e.actor === 'bird') {
      const k = ease(t / 3.4)
      if (t <= dt) actors.bird.position.set(-3.4, DECK, 1.6)
      // Wanders on, then drifts back as the hiker leaves it behind.
      actors.bird.position.x = -3.4 + k * 2.9
      actors.bird.position.z += speed * dt * 0.55
      actors.bird.rotation.y = -1.2 + k * 0.5
      bird.strut(t, 1 - k)
    } else if (e.actor === 'friends') {
      actors.friends.position.set(0, DECK, 4.6 + (1 - ease(t / 1.5)) * 3)
      friends.forEach((f, i) => { f.walk(phase + i * 2, speed / 1.25); f.head.rotation.set(0.12 + Math.sin(now * 9 + i) * 0.09, i ? 0.6 : -0.6, 0) })
    } else if (e.actor === 'passer') {
      actors.passer.position.set(0.85, DECK, 5.6 - t * 1.05)
      passer.walk(t * 8, 1)
    }
  }

  // Sound travelling out from its source.
  soundRings.forEach((r, i) => {
    const k = clock * 0.75 - i * 0.22
    r.visible = !!e?.sound && k > 0 && clock < 4.4 && view !== 'rear'
    if (!r.visible) return
    const p = (k % 1) * 1
    r.position.set(...e!.sound!)
    r.quaternion.copy(camera.quaternion)
    r.scale.setScalar(0.15 + p * (e!.flash ? 11 : e!.id === 'faint' ? 2.2 : 3.6))
    const m = r.material as THREE.MeshBasicMaterial
    m.color.set(0xffffff)
    m.opacity = (1 - p) * (e!.id === 'faint' ? 0.45 : 0.9)
  })

  // Buzz pads on the backpack straps.
  const on = buzzing()
  ;[-1, 1].forEach((s, i) => {
    const active = on && (e!.side === 0 || e!.side === s)
    const c = active ? COLOR[e!.level] : 0x20282b
    ;(pads[i].material as THREE.MeshBasicMaterial).color.set(c)
    motors[i].toggleAttribute('data-buzz', active)
    pads[i].getWorldPosition(v)
    buzzRings[i].forEach((r, j) => {
      r.visible = active && view !== 'rear'
      if (!r.visible) return
      const p = ((clock - T.act) * (e!.level === 'strong' ? 1.7 : 0.9) + j / 3) % 1
      r.position.copy(v).setX(v.x + s * 0.12)
      r.quaternion.copy(camera.quaternion)
      r.scale.setScalar((view === 'close' ? 0.05 : 0.12) + p * (e!.level === 'strong' ? 0.75 : 0.42) * (view === 'close' ? 0.45 : 1))
      const m = r.material as THREE.MeshBasicMaterial
      m.color.set(c); m.opacity = 1 - p
    })
  })

  // What the rear camera covers, and what it found.
  const blocked = !!e?.blocked && clock < T.end
  clip.leaf.visible = blocked
  cone.visible = view !== 'rear' && !blocked
  clip.light.color.set(blocked ? 0xf0a81e : 0x18a77a)
  found = !!e?.seen && !!e.actor && actors[e.actor].visible && clock > T.decide && actors[e.actor].position.z > 1.3
  coneMat.color.set(found && e!.level !== 'none' ? COLOR[e!.level] : 0xfaf6d8)
  coneMat.opacity = found ? 0.42 : 0.3
  watch.color.set(e && clock > T.act && e.level !== 'none' ? COLOR[e.level] : 0x0c1210)
  // Lightning before the thunder. Kept soft, and skipped for reduced motion.
  sky.intensity = 2.1 + (e?.flash && !calm ? Math.exp(-Math.pow((clock - 0.35) * 5, 2)) * 1.6 : 0)
}

function frameCamera(dt: number) {
  const g = VIEWS[view]
  if (glide < 1) {
    glide = Math.min(1, glide + dt / 1.1)
    const k = glide * glide * (3 - 2 * glide)
    camera.position.lerpVectors(from.pos, g.pos, k)
    controls.target.lerpVectors(from.look, g.look, k)
    baseFov = THREE.MathUtils.lerp(from.fov, g.fov, k)
    camera.lookAt(controls.target)
    if (glide === 1) controls.enabled = view !== 'rear'
  } else if (view !== 'rear') controls.update()
  // Keep the same width visible on narrow screens.
  const need = view === 'rear' ? 1 : 1.35
  camera.fov = camera.aspect < need ? THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(baseFov) / 2) * need) / camera.aspect)) : baseFov
  camera.updateProjectionMatrix()
  hiker.group.visible = !(view === 'rear' && glide > 0.75)
  canvas.style.filter = view === 'rear' && glide === 1 && clip.leaf.visible ? 'brightness(.12)' : ''

  $('#mirror').hidden = view !== 'rear'
  tag.hidden = !found
  if (found) {
    // Flat box around whatever the camera model found.
    camera.updateMatrixWorld()
    const { clientWidth: w, clientHeight: h } = canvas
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity
    actors[current!.actor!].traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.userData.cover) return
      bounds.setFromObject(o)
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z).project(camera)
        const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h
        l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y)
      }
    })
    tag.dataset.label = current!.seen
    Object.assign(tag.style, { transform: `translate(${l - 6}px, ${t - 6}px)`, width: `${r - l + 12}px`, height: `${b - t + 12}px` })
  }
}

// Links such as ?event=boar&at=4&view=rear open a fixed moment.
const query = new URLSearchParams(location.search)
const first = EVENTS.find((e) => e.id === query.get('event')) ?? EVENTS[0]
if (query.get('view') as View in VIEWS) { setView(query.get('view') as View); glide = 0.999 }
play(first)
const at = Number(query.get('at') ?? 0)
for (let t = 0; t < at; t += 1 / 60) step(1 / 60)

let last = performance.now()
let visible = true
new IntersectionObserver(([x]) => { visible = x.isIntersecting; last = performance.now() }).observe(canvas)
// The finder shares the graphics chip, so the scene draws less often while it runs.
const live = $('#live')
renderer.setAnimationLoop((t) => {
  if (live.hasAttribute('data-on') && t - last < 30) return
  const dt = Math.min(0.05, Math.max(0, (t - last) / 1000))
  last = t
  if (!visible) return
  if (!query.has('at')) step(dt)
  frameCamera(dt)
  renderer.render(scene, camera)
})
