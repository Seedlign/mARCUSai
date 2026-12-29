import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { BUZZ_MS, type Alert } from '../alert'
import type { Ways } from '../alerts/ways'
import type { Actor, TrailEvent } from '../events'
import type { Now } from '../live/decide'
import type { Sighting } from '../vision/boxes'
import { nameOf, type Group } from '../vision/names'
import { bear, bigCat, cow, deer, elephant, lizard, wolf, type Beast } from '../animals'
import { Boar, Clip, Forest, HAZE, Junglefowl, Macaque, Person, Shade, plantGeometry } from '../world'
import { Cast, standAt } from './cast'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
/** The same limit as in the style sheet, which then puts the wrist screen at the bottom. */
const phone = matchMedia('(max-width: 620px)')

const canvas = $<HTMLCanvasElement>('#scene'), tag = $('#tag')
const motors = [$('#motor-l'), $('#motor-r')]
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
  monkey: new THREE.Group(), hidden: new THREE.Group(), bushes: new THREE.Group(),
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
// Ferns along the trail, and an unseen ball that stands for whatever rustles in them. The box goes around the ball.
const ferns = Array.from({ length: 9 }, (_, i) => {
  const f = new THREE.Mesh(fernGeo, fernMat)
  f.rotation.y = i * 2; f.scale.setScalar(0.65 + (i % 3) * 0.12); f.castShadow = true
  f.userData.cover = true
  actors.bushes.add(f)
  return f
})
const rustler = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6).scale(1, 0.7, 1).translate(0, 0.35, 0))
rustler.visible = false
actors.bushes.add(rustler)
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

// Stand-ins for whatever the AI sees in a real video.
type Body = Beast
/** One for every animal the site can name. An animal without a name is a vague shape. */
const ANIMALS: Record<Group, () => Body> = {
  bear, 'big cat': bigCat, 'wolf or dog': wolf, deer, cattle: cow, elephant, 'large lizard': lizard,
  'wild pig': () => { const a = new Boar(); return { group: a.group, back: 0.67, move: (t, pace) => a.trot(t * 9, pace * 0.6) } },
  monkey: () => { const a = new Macaque(); a.group.scale.setScalar(1.25); return { group: a.group, move: (t, pace) => a.prowl(t, pace * 0.6) } },
  bird: () => { const a = new Junglefowl(); a.group.scale.setScalar(1.35); return { group: a.group, move: (t, pace) => a.strut(t, pace) } },
}
const person = (): Body => {
  // All people look the same.
  const p = new Person({ shirt: 0xa9b3a6, trousers: 0x6d776d, skin: 0xc3c8ba })
  return { group: p.group, move: (t, pace) => p.walk(t * 4.9, pace) }
}
const vague = (): Body => { const s = new Shade(); return { group: s.group, move: (t) => s.drift(t) } }

const cast = new Cast()
/** The bodies each part has needed so far. */
const wardrobe = cast.parts.map(() => new Map<() => Body, Body>())
/** Shows the right body for a part, and hides the others. */
function dress(i: number): Body {
  const { kind, group } = cast.parts[i], make = kind === 'person' ? person : (group && ANIMALS[group]) ?? vague
  let body = wardrobe[i].get(make)
  if (!body) {
    body = make()
    scene.add(body.group)
    wardrobe[i].set(make, body)
  }
  for (const other of wardrobe[i].values()) other.group.visible = other === body
  return body
}
const tags = cast.parts.map(() => {
  const el = document.createElement('div')
  el.className = 'tag'
  el.hidden = true
  tag.after(el)
  return el
})

// Area the rear camera covers.
const FOV = THREE.MathUtils.degToRad(74)
const coneMat = new THREE.MeshBasicMaterial({ color: 0xfaf6d8, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })
const cone = new THREE.Mesh(new THREE.CircleGeometry(6.4, 40, -Math.PI / 2 - FOV / 2, FOV).rotateX(-Math.PI / 2), coneMat)
cone.position.set(0, 0.17, 0.45)
scene.add(cone)

const COLOR = { strong: 0xd63417, gentle: 0xf0a81e, none: 0x2f8f6a }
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
export type View = 'follow' | 'close' | 'rear'
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 90)
const controls = new OrbitControls(camera, canvas)
Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false, minPolarAngle: 0.7, maxPolarAngle: 1.5 })
canvas.style.touchAction = 'pan-y'
export const VIEWS: Record<View, { pos: THREE.Vector3; look: THREE.Vector3; fov: number }> = {
  follow: { pos: new THREE.Vector3(2, 3.7, 9.5), look: new THREE.Vector3(0, 0.95, 0.9), fov: 38 },
  close: { pos: new THREE.Vector3(0.75, 1.85, 2.15), look: new THREE.Vector3(0, 1.42, 0.2), fov: 38 },
  rear: { pos: new THREE.Vector3(0, 1.46, 0.6), look: new THREE.Vector3(0, 1.1, 5), fov: 58 },
}
let view: View = 'follow'
let glide = 1
const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 38 }
camera.position.copy(VIEWS.follow.pos)
controls.target.copy(VIEWS.follow.look)

/** Moves the camera. `now` skips the glide. */
export function setView(v: View, now = calm) {
  view = v
  from.pos.copy(camera.position); from.look.copy(controls.target); from.fov = baseFov
  glide = now ? 0.999 : 0
  controls.enabled = false
}
let baseFov = 38
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas.parentElement!
  renderer.setSize(w, h, false)
  camera.aspect = w / h
}
new ResizeObserver(resize).observe(canvas.parentElement!)
resize()

/* ---------- what is happening ---------- */
/** When each part of a scripted story starts, in seconds. */
const T = { decide: 1.5, act: 3, end: 9 }
const LOOK_SECONDS = 6
export type Beat = 0 | 1 | 2
let current: TrailEvent | null = null
let onBeat: (beat: Beat) => void = () => {}
let clock = 0
let beat = -1
/** What is on the wrist. */
let shown: Alert | null = null
/** The last alert that buzzed. */
let alert: Alert | null = null
/** Seconds since it started to buzz. */
let age = 0
let ways: Ways = { voice: true, vibration: true, screen: true }

/** Starts a scripted story. Calls back when it reaches sense (0), decide (1) and act (2). */
export function play(e: TrailEvent, told: typeof onBeat) {
  current = e
  onBeat = told
  clock = 0
  beat = -1
  reset()
  if (e.actor) actors[e.actor].visible = true
  reach(0)
}

/** Ends the story or the live view, and leaves the hiker walking alone. */
export function clear() {
  current = null
  reset()
}

function reset() {
  for (const a of Object.values(actors)) a.visible = false
  cast.clear()
  found = false
  still = false
  shown = null
  alert = null
}

/** Without vibration the straps don't buzz, and without the screen the watch stays dark. The hiker still reacts. */
export function showWays(next: Ways) {
  ways = next
}

/** Acts out what the finder sees and what the rules decided. Call it after every look. */
export function show(sightings: Sighting[], next: Now) {
  cast.see(sightings, performance.now())
  shown = next.shown
  if (!next.buzz || next.buzz === alert) return
  alert = next.buzz
  age = 0
}

function reach(n: Beat) {
  if (n === beat) return
  beat = n
  onBeat(n)
}

/* ---------- simulation ---------- */
const ease = (t: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(t, 0, 1), 3)
let speed = 1.25, phase = 0, now = 0
const v = new THREE.Vector3(), toPicture = new THREE.Matrix4()
let found = false
/** Holds one moment, for pictures. */
let still = false

function step(dt: number) {
  now += dt
  age += dt
  const e = current
  if (e) {
    clock += dt
    if (clock > T.act) reach(2)
    else if (clock > T.decide) reach(1)
    if (clock > T.end && e.actor) actors[e.actor].visible = false
  }

  // The hiker stops to look when warned, then walks on.
  const stops = !!alert && age > 0.2 && age < LOOK_SECONDS
  const target = calm || stops ? 0 : 1.25
  speed += (target - speed) * Math.min(1, dt * 5)
  phase += dt * speed * 3.9
  forest.advance(speed * dt)
  hiker.walk(phase, speed / 1.25)
  const turn = stops ? (alert!.side || 0.75) * -1.05 : Math.sin(now * 0.5) * 0.12
  hiker.head.rotation.y += (turn - hiker.head.rotation.y) * Math.min(1, dt * 5)

  if (e) {
    const t = clock
    // How far the hiker walked on. With reduced motion nobody walks, so things start where the walk leaves them by the time of the alert.
    const passed = !calm ? speed * dt : t <= dt ? 1.25 * T.act : 0
    if (e.actor === 'caller') {
      if (t <= dt) actors.caller.position.set(-1.25, 0, 1.5)
      actors.caller.position.z += passed * 0.3
      actors.caller.rotation.y = -0.6
      caller.walk(0, 0)
      caller.wave(now)
    } else if (e.actor === 'boar') {
      const k = ease(t / 3.2), near = e.level === 'strong'
      if (near) {
        actors.boar.position.set(4.6 - k * 4.2, 0.12 * k, 5.6 - k * 2.3)
        actors.boar.rotation.y = 1.15 - k * 0.95
      } else {
        // Stops next to the trail, as far back as the picture goes.
        actors.boar.position.set(-4.6 + k * 3.15, 0, 4.8 - k * 0.2)
        actors.boar.rotation.y = -1.5 + k * 0.95
      }
      // The far one is drawn a little smaller, as if it were further away than that.
      actors.boar.scale.setScalar(near ? 1 : 0.85)
      boar.trot(t * 13, 1 - k)
    } else if (e.actor === 'monkey') {
      const k = ease(t / 3.4)
      actors.monkey.position.set(-3.6 + k * 3.15, DECK * k, 5.4 - k * 2.1)
      actors.monkey.rotation.y = -1.2 + k * 1.1
      monkey.prowl(t, Math.max(1 - k, speed / 1.6))
    } else if (e.actor === 'hidden') {
      if (t <= dt) actors.hidden.position.set(1.9, 0, 2.2)
      actors.hidden.position.z += passed * 0.42
    } else if (e.actor === 'bushes') {
      const bushes = actors.bushes
      if (t <= dt) {
        bushes.position.set(-1.5, 0, 2.6)
        ferns.forEach((f, i) => f.position.set((i % 2) * -0.3, 0, i * 0.8 - 4.6))
      }
      // The ferns stay on their spot as the hiker walks on. What rustles in them keeps up a little.
      bushes.position.z += passed * 0.42
      ferns.forEach((f, i) => {
        f.position.z += passed * 0.58
        const shake = calm ? 0 : Math.exp(-3 * f.position.z ** 2) * Math.max(0, Math.sin(t * 6))
        f.rotation.z = Math.sin(t * 40 + i) * 0.3 * shake
      })
    } else if (e.actor === 'bird') {
      const k = ease(t / 3.4)
      if (t <= dt) actors.bird.position.set(-3.4, DECK, 1.6)
      // Wanders on, then drifts back as the hiker leaves it behind.
      actors.bird.position.x = -3.4 + k * 2.9
      actors.bird.position.z += passed * 0.55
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

  cast.glide(dt)
  cast.parts.forEach((p, i) => {
    if (!p.on) return wardrobe[i].forEach((body) => { body.group.visible = false })
    const body = dress(i)
    body.group.position.set(p.x, Math.abs(p.x) < 1.2 ? DECK : 0, standAt(p.z, body.back))
    body.move(calm ? 0 : now + i, speed / 1.25)
  })

  // Sound travelling out from its source.
  soundRings.forEach((r, i) => {
    const k = clock * 0.75 - i * 0.22
    r.visible = !!e?.sound && k > 0 && clock < 4.4 && view !== 'rear'
    if (!r.visible) return
    const p = calm ? (i + 1) / 5 : k % 1
    r.position.set(...e!.sound!)
    r.quaternion.copy(camera.quaternion)
    r.scale.setScalar(0.15 + p * (e!.flash ? 11 : e!.loud ? 3.6 : 2.2))
    const m = r.material as THREE.MeshBasicMaterial
    m.color.set(0xffffff)
    m.opacity = (1 - p) * (e!.loud ? 0.9 : 0.45)
  })

  // Buzz pads on the backpack straps.
  const on = ways.vibration && age * 1000 < BUZZ_MS ? alert : null
  ;[-1, 1].forEach((s, i) => {
    const buzz = on && (on.side === 0 || on.side === s) ? on : null
    const c = buzz ? COLOR[buzz.level] : 0x20282b
    ;(pads[i].material as THREE.MeshBasicMaterial).color.set(c)
    if (buzz) motors[i].dataset.buzz = buzz.level
    else delete motors[i].dataset.buzz
    pads[i].getWorldPosition(v)
    buzzRings[i].forEach((r, j) => {
      r.visible = !!buzz && view !== 'rear'
      if (!r.visible) return
      const strong = buzz!.level === 'strong'
      const p = calm ? (j + 1) / 4 : (age * (strong ? 1.7 : 0.9) + j / 3) % 1
      r.position.copy(v).setX(v.x + s * 0.12)
      r.quaternion.copy(camera.quaternion)
      r.scale.setScalar((view === 'close' ? 0.05 : 0.12) + p * (strong ? 0.75 : 0.42) * (view === 'close' ? 0.45 : 1))
      const m = r.material as THREE.MeshBasicMaterial
      m.color.set(c); m.opacity = 1 - p
    })
  })

  // What the rear camera covers, and what it found.
  const fails = clock < T.end ? e?.fails : undefined
  clip.leaf.visible = fails === 'camera'
  clip.mud.visible = fails === 'microphone'
  cone.visible = view !== 'rear' && fails !== 'camera'
  clip.light.color.set(fails ? 0xf0a81e : 0x18a77a)
  found = !!e?.seen && !!e.actor && actors[e.actor].visible && clock > T.decide && actors[e.actor].position.z > 1.3
  const live = cast.parts.some((p) => p.on)
  const level = live ? shown?.level : found && e!.level !== 'none' ? e!.level : undefined
  coneMat.color.set(level ? COLOR[level] : 0xfaf6d8)
  coneMat.opacity = found || live ? 0.42 : 0.3
  watch.color.set(shown && ways.screen ? COLOR[shown.level] : 0x0c1210)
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
  // Keep the same width visible on narrow screens. For the rear view that is what the clip's camera covers.
  const need = 1.35
  camera.fov = camera.aspect < need ? THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(baseFov) / 2) * need) / camera.aspect)) : baseFov
  // On a phone the wrist screen covers the bottom, so everything sits a little higher. Not under a real video, which covers the top.
  const { clientWidth: w, clientHeight: h } = canvas
  camera.setViewOffset(w, h, 0, phone.matches && !video.hasAttribute('data-on') ? h * 0.08 : 0, w, h)
  hiker.group.visible = !(view === 'rear' && glide > 0.75)
  canvas.style.filter = view === 'rear' && glide === 1 && clip.leaf.visible ? 'brightness(.12)' : ''

  $('#mirror').hidden = view !== 'rear'
  camera.updateMatrixWorld()
  tag.hidden = !found
  tag.toggleAttribute('data-weak', current?.seen === 'Maybe animal')
  if (found) outline(tag, actors[current!.actor!], current!.seen!, w, h)
  // The nearest one keeps its name where two names would cover each other.
  const taken: Area[] = []
  cast.parts.forEach((p, i) => { tags[i].hidden = !p.on })
  for (const { p, i } of cast.parts.map((p, i) => ({ p, i })).filter(({ p }) => p.on).sort((a, b) => a.p.z - b.p.z)) {
    const area = outline(tags[i], dress(i).group, nameOf(p.kind, p.group), w, h)
    const covered = taken.some((o) => area.l < o.r && o.l < area.r && area.t < o.b && o.t < area.b)
    tags[i].toggleAttribute('data-nameless', covered)
    if (!covered) taken.push(area)
  }
}

interface Area { l: number; t: number; r: number; b: number }

/** Flat box around something in the scene, like the ones the camera model draws. It follows every point, so it also fits a turned body. Tells where the name is. `w` and `h` are the size of the picture: asking the page for it after every box is slow. */
function outline(el: HTMLElement, thing: THREE.Object3D, name: string, w: number, h: number): Area {
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity
  thing.updateMatrixWorld()
  thing.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite) || o.userData.cover) return
    const points: THREE.BufferAttribute = o.geometry.userData.corners ?? o.geometry.attributes.position
    toPicture.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(o.matrixWorld)
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i).applyMatrix4(toPicture)
      const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h
      l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y)
    }
  })
  l -= 6; t -= 6; r += 6; b += 6
  // About as wide as the name in the style sheet. It slides along the box to stay in the picture.
  const wide = 20 + name.length * 8.5, start = Math.max(Math.min(0, r - wide), Math.min(l, w - wide))
  el.dataset.label = name
  el.style.setProperty('--slide', `${start - l}px`)
  Object.assign(el.style, { transform: `translate(${l}px, ${t}px)`, width: `${r - l}px`, height: `${b - t}px` })
  return { l: start, t: t - 28, r: start + wide, b: t }
}

/** Jumps to a fixed moment and stays there, for pictures. */
export function holdAt(seconds: number) {
  still = true
  for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60)
}

let last = performance.now()
let visible = true
// Quickly out of view and back gives several changes at once. The last one is how it is now.
new IntersectionObserver((changes) => { visible = changes.at(-1)!.isIntersecting; last = performance.now() }).observe(canvas)
// The finder shares the graphics chip, so the scene draws less often while it runs.
const video = $('#live')
renderer.setAnimationLoop((t) => {
  if (video.hasAttribute('data-on') && t - last < 30) return
  const dt = Math.min(0.05, Math.max(0, (t - last) / 1000))
  last = t
  if (!visible) return
  if (!still) step(dt)
  frameCamera(dt)
  renderer.render(scene, camera)
})
