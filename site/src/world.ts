import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const HAZE = 0xc9d6c0
const CHUNK = 30
const CHUNKS = 4

const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra })

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function merge(parts: THREE.BufferGeometry[]) {
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!
}

function trunkGeometry() {
  const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.2, 0.34, 15, 7).translate(0, 7.5, 0)]
  // Buttress roots, typical of tall rainforest trees.
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.05, 0), new THREE.Vector2(0.4, 0.55), new THREE.Vector2(0.2, 1.9), new THREE.Vector2(0, 2)])
    parts.push(new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false }).rotateY((i * Math.PI) / 2 + 0.4))
  }
  return merge(parts)
}

export function plantGeometry(leaves: number, length: number, width: number, lift: number) {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < leaves; i++) {
    const g = new THREE.PlaneGeometry(width, length, 2, 5).rotateX(-Math.PI / 2).translate(0, 0, length / 2)
    const p = g.attributes.position
    for (let v = 0; v < p.count; v++) {
      const t = p.getZ(v) / length
      p.setX(v, p.getX(v) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)))
      p.setY(v, lift * Math.sin(t * 2.3) + Math.abs(p.getX(v)) * 0.35)
    }
    g.computeVertexNormals()
    parts.push(g.rotateY((i / leaves) * Math.PI * 2 + (i % 2) * 0.2).scale(1, 0.85 + (i % 3) * 0.15, 1))
  }
  return merge(parts)
}

export class Forest {
  readonly group = new THREE.Group()
  private chunks: THREE.Group[] = []

  constructor() {
    const trunk = trunkGeometry()
    const crown = new THREE.IcosahedronGeometry(1, 1)
    const fern = plantGeometry(9, 1.25, 0.24, 0.62)
    const palm = plantGeometry(7, 2.1, 0.5, 1.5)
    const plank = new THREE.BoxGeometry(2.5, 0.07, 0.29)
    const leafSide = { side: THREE.DoubleSide }

    for (let c = 0; c < CHUNKS; c++) {
      const r = rng(41 + c * 97)
      const chunk = new THREE.Group()
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, CHUNK).rotateX(-Math.PI / 2), mat(0x59603a))
      ground.receiveShadow = true
      chunk.add(ground)

      const place = (geo: THREE.BufferGeometry, m: THREE.Material, n: number, tint: number, fn: (o: THREE.Object3D, i: number) => void) => {
        const mesh = new THREE.InstancedMesh(geo, m, n)
        const o = new THREE.Object3D()
        for (let i = 0; i < n; i++) {
          o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1)
          fn(o, i)
          o.updateMatrix()
          mesh.setMatrixAt(i, o.matrix)
          const k = 1 + (r() - 0.5) * tint
          mesh.setColorAt(i, new THREE.Color(k, k, k * (0.92 + r() * 0.12)))
        }
        mesh.castShadow = mesh.receiveShadow = true
        mesh.frustumCulled = false
        chunk.add(mesh)
      }
      const side = () => (r() < 0.5 ? -1 : 1)
      const z = () => (r() - 0.5) * CHUNK

      const n = Math.floor(CHUNK / 0.34)
      place(plank, mat(0x9a7a58), n, 0.35, (o, i) => {
        o.position.set((r() - 0.5) * 0.06, 0.1, -CHUNK / 2 + (i + 0.5) * (CHUNK / n))
        o.rotation.y = (r() - 0.5) * 0.02
      })
      place(trunk, mat(0x77705a), 34, 0.5, (o) => {
        o.position.set(side() * (4.6 + Math.pow(r(), 1.3) * 22), 0, z())
        o.rotation.y = r() * 6
        const s = 0.7 + r() * 0.9
        o.scale.set(s, 1, s)
      })
      place(crown, mat(0x4d6d3c), 26, 0.5, (o) => {
        o.position.set(side() * (5 + r() * 22), 7 + r() * 6, z())
        o.scale.set(2 + r() * 2.4, 0.9 + r(), 2 + r() * 2.4)
        o.rotation.y = r() * 6
      })
      place(fern, mat(0x4f7a3a, leafSide), 120, 0.55, (o) => {
        o.position.set(side() * (1.75 + Math.pow(r(), 1.7) * 15), 0, z())
        o.rotation.y = r() * 6
        o.scale.setScalar(0.55 + r() * 0.75)
      })
      place(palm, mat(0x3c6a45, leafSide), 30, 0.5, (o) => {
        o.position.set(side() * (3.4 + r() * 13), 0, z())
        o.rotation.y = r() * 6
        o.scale.setScalar(0.7 + r() * 0.7)
      })
      chunk.position.z = (c - 2) * CHUNK
      this.chunks.push(chunk)
      this.group.add(chunk)
    }
  }

  advance(distance: number) {
    for (const c of this.chunks) {
      c.position.z += distance
      if (c.position.z > CHUNK * 1.5) c.position.z -= CHUNK * CHUNKS
    }
  }
}

const capsule = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 10)

export interface PersonStyle { shirt: number; trousers: number; skin: number; hat?: number; pack?: number }

/** Faces -Z. Left is -X. */
export class Person {
  readonly group = new THREE.Group()
  readonly head = new THREE.Group()
  readonly body = new THREE.Group()
  private legs: [THREE.Group, THREE.Group][] = []
  private arms: [THREE.Group, THREE.Group][] = []
  get leftForearm() { return this.arms[0][1] }

  constructor(style: PersonStyle) {
    const smooth = { flatShading: false }
    const shirt = mat(style.shirt, smooth), trousers = mat(style.trousers, smooth), skin = mat(style.skin, smooth), boot = mat(0x3b2f28, smooth)
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      parent.add(mesh)
      return mesh
    }
    this.group.add(this.body)
    add(this.body, capsule(0.18, 0.34), shirt, 0, 1.2).scale.set(1.12, 1, 0.78)
    add(this.body, capsule(0.16, 0.08), trousers, 0, 0.94).scale.set(1.08, 1, 0.82)

    this.head.position.set(0, 1.56, 0)
    this.body.add(this.head)
    add(this.head, new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), skin)
    add(this.head, new THREE.SphereGeometry(0.125, 18, 14), skin, 0, 0.16).scale.set(0.92, 1.12, 1)
    if (style.hat !== undefined) {
      const hat = mat(style.hat, smooth)
      add(this.head, new THREE.CylinderGeometry(0.27, 0.29, 0.02, 24), hat, 0, 0.225)
      add(this.head, new THREE.CylinderGeometry(0.11, 0.138, 0.12, 20), hat, 0, 0.29)
    } else {
      add(this.head, new THREE.SphereGeometry(0.134, 16, 10, 0, 7, 0, 1.5), mat(0x241c18, smooth), 0, 0.18, 0.012)
    }

    for (const s of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(s * 0.1, 0.92, 0)
      add(hip, capsule(0.082, 0.3), trousers, 0, -0.2)
      const knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee)
      add(knee, capsule(0.064, 0.28), trousers, 0, -0.17)
      add(knee, new THREE.BoxGeometry(0.11, 0.1, 0.27), boot, 0, -0.41, -0.05)
      this.group.add(hip)
      this.legs.push([hip, knee])

      const shoulder = new THREE.Group(); shoulder.position.set(s * 0.235, 1.42, 0)
      add(shoulder, capsule(0.058, 0.2), shirt, 0, -0.13)
      const elbow = new THREE.Group(); elbow.position.y = -0.28; shoulder.add(elbow)
      add(elbow, capsule(0.044, 0.19), skin, 0, -0.12)
      add(elbow, new THREE.SphereGeometry(0.052, 10, 8), skin, 0, -0.27)
      this.body.add(shoulder)
      this.arms.push([shoulder, elbow])
    }

    if (style.pack !== undefined) {
      const pack = mat(style.pack, smooth), strap = mat(0x20282b, smooth)
      add(this.body, capsule(0.17, 0.3), pack, 0, 1.24, 0.24).scale.set(1.05, 1, 0.72)
      add(this.body, capsule(0.075, 0.24), mat(0xb9b39c, smooth), 0, 1.6, 0.23).rotation.z = Math.PI / 2
      for (const s of [-1, 1]) add(this.body, new THREE.TorusGeometry(0.16, 0.025, 8, 20, Math.PI), strap, s * 0.13, 1.36, 0.02).rotation.y = Math.PI / 2
    }
  }

  walk(phase: number, amount: number) {
    this.legs.forEach(([hip, knee], i) => {
      const a = phase + i * Math.PI
      hip.rotation.x = Math.sin(a) * 0.52 * amount
      knee.rotation.x = -Math.max(0, Math.cos(a)) * 0.85 * amount
    })
    this.arms.forEach(([shoulder, elbow], i) => {
      shoulder.rotation.set(-Math.sin(phase + i * Math.PI) * 0.42 * amount, 0, (i ? 1 : -1) * 0.09)
      elbow.rotation.x = 0.25 + 0.2 * amount
    })
    this.body.position.y = Math.abs(Math.cos(phase)) * 0.035 * amount
  }

  wave(t: number) {
    this.arms.forEach(([shoulder, elbow], i) => {
      const s = i ? 1 : -1
      shoulder.rotation.set(0, 0, s * (2.55 + Math.sin(t * 8) * 0.28))
      elbow.rotation.set(0, 0, s * 0.25)
    })
  }
}

export class Boar {
  readonly group = new THREE.Group()
  private legs: THREE.Mesh[] = []

  constructor() {
    const hide = mat(0x4a3b30), dark = mat(0x2c231d), tusk = mat(0xe9e0c8)
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z); mesh.castShadow = true
      this.group.add(mesh)
      return mesh
    }
    add(new THREE.IcosahedronGeometry(0.4, 2), hide, 0, 0.62, 0.1).scale.set(0.72, 0.85, 1.35)
    add(new THREE.IcosahedronGeometry(0.33, 2), hide, 0, 0.7, -0.3).scale.set(0.78, 0.98, 1)
    add(new THREE.ConeGeometry(0.2, 0.62, 9).rotateX(-Math.PI / 2), hide, 0, 0.58, -0.76)
    add(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10).rotateX(Math.PI / 2), dark, 0, 0.575, -1.02)
    for (let i = 0; i < 9; i++) add(new THREE.ConeGeometry(0.035, 0.2, 4), dark, 0, 1.02 - Math.abs(i - 3) * 0.018, -0.45 + i * 0.12).rotation.x = 0.5
    for (const s of [-1, 1]) {
      add(new THREE.ConeGeometry(0.07, 0.19, 5), dark, s * 0.15, 0.93, -0.5).rotation.z = -s * 0.4
      add(new THREE.ConeGeometry(0.02, 0.12, 5), tusk, s * 0.09, 0.6, -0.88)
      for (const z of [-0.3, 0.42]) this.legs.push(add(new THREE.CylinderGeometry(0.065, 0.04, 0.44, 7).translate(0, -0.2, 0), dark, s * 0.16, 0.42, z))
    }
  }

  trot(phase: number, amount: number) {
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(phase + (i % 3 === 0 ? 0 : Math.PI)) * 0.55 * amount })
  }
}

/** Long-tailed macaque, walking on all fours. */
export class Macaque {
  readonly group = new THREE.Group()
  private limbs: THREE.Mesh[] = []
  private tail: THREE.Mesh

  constructor() {
    const fur = mat(0x8a7a5e), pale = mat(0xd9b79a), dark = mat(0x2b2420)
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z); mesh.castShadow = true
      this.group.add(mesh)
      return mesh
    }
    add(new THREE.IcosahedronGeometry(0.17, 2), fur, 0, 0.42, 0.04).scale.set(0.75, 0.85, 1.45)
    add(new THREE.IcosahedronGeometry(0.115, 2), fur, 0, 0.6, -0.25)
    add(new THREE.SphereGeometry(0.075, 12, 10), pale, 0, 0.585, -0.32)
    add(new THREE.ConeGeometry(0.05, 0.09, 6), dark, 0, 0.73, -0.25)
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.014, 8, 6), dark, s * 0.03, 0.61, -0.386)
      add(new THREE.SphereGeometry(0.036, 10, 8), pale, s * 0.115, 0.6, -0.24)
      for (const z of [-0.16, 0.2]) this.limbs.push(add(new THREE.CylinderGeometry(0.045, 0.028, 0.38, 7).translate(0, -0.17, 0), fur, s * 0.085, 0.36, z))
    }
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.18, 0.2], [0, 0.4, 0.26], [0, 0.56, 0.4]].map((p) => new THREE.Vector3(...(p as [number, number, number]))))
    this.tail = add(new THREE.TubeGeometry(curve, 14, 0.02, 6), fur, 0, 0.46, 0.24)
  }

  prowl(t: number, amount: number) {
    this.limbs.forEach((l, i) => { l.rotation.x = Math.sin(t * 10 + (i % 3 === 0 ? 0 : Math.PI)) * 0.55 * amount })
    this.tail.rotation.z = Math.sin(t * 2.2) * 0.25
  }
}

/** Red junglefowl, a common sight on Singapore trails. */
export class Junglefowl {
  readonly group = new THREE.Group()
  private legs: THREE.Mesh[] = []
  private neck = new THREE.Group()

  constructor() {
    const rust = mat(0xb5542a), gold = mat(0xd9942f), dark = mat(0x1f3a34), red = mat(0xc92f22), grey = mat(0x6d6a60)
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.group) => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z); mesh.castShadow = true
      parent.add(mesh)
      return mesh
    }
    add(new THREE.IcosahedronGeometry(0.15, 2), rust, 0, 0.32, 0).scale.set(0.78, 0.85, 1.25)
    for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.035, 0.34, 5).translate(0, 0.17, 0), dark, (i - 2) * 0.022, 0.36, 0.12).rotation.x = 0.5 + i * 0.2
    this.neck.position.set(0, 0.38, -0.13)
    this.group.add(this.neck)
    add(new THREE.ConeGeometry(0.085, 0.24, 8), gold, 0, 0.07, -0.02, this.neck)
    add(new THREE.SphereGeometry(0.052, 10, 8), red, 0, 0.19, -0.04, this.neck)
    add(new THREE.ConeGeometry(0.018, 0.06, 5).rotateX(-Math.PI / 2), gold, 0, 0.185, -0.11, this.neck)
    for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry(0.018, 0.065, 4), red, 0, 0.255 - i * 0.008, -0.07 + i * 0.03, this.neck)
    for (const s of [-1, 1]) this.legs.push(add(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5).translate(0, -0.11, 0), grey, s * 0.05, 0.22, 0))
  }

  strut(t: number, amount: number) {
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 9 + i * Math.PI) * 0.6 * amount })
    // Pecks at the boards once it has stopped.
    this.neck.rotation.x = amount > 0.15 ? Math.sin(t * 18) * 0.12 : -Math.max(0, Math.sin(t * 3)) * 1.5
  }
}

/** An animal that can't be named: a soft dark shadow with no head, legs or tail to guess from. */
export class Shade {
  readonly group = new THREE.Group()
  private puffs: THREE.Sprite[]

  constructor() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const draw = canvas.getContext('2d')!
    const soft = draw.createRadialGradient(64, 64, 10, 64, 64, 64)
    soft.addColorStop(0, 'rgba(22, 21, 17, .95)')
    soft.addColorStop(0.55, 'rgba(22, 21, 17, .75)')
    soft.addColorStop(1, 'rgba(22, 21, 17, 0)')
    draw.fillStyle = soft
    draw.fillRect(0, 0, 128, 128)
    const smoke = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthWrite: false })
    this.puffs = [[-0.2, 0.44, 0.8], [0.22, 0.42, 0.76], [0, 0.56, 0.86]].map(([x, y, size]) => {
      const puff = new THREE.Sprite(smoke)
      puff.position.set(x, y, 0)
      puff.scale.setScalar(size)
      puff.userData.size = size
      puff.renderOrder = 1 // over the camera's cone, which would wash it out
      this.group.add(puff)
      return puff
    })
  }

  drift(t: number) {
    this.puffs.forEach((p, i) => { p.scale.setScalar(p.userData.size * (1 + Math.sin(t * 1.7 + i * 2.1) * 0.08)) })
  }
}

/** The device: rear camera, two microphones and a status light. */
export class Clip {
  readonly group = new THREE.Group()
  readonly light: THREE.MeshBasicMaterial
  readonly leaf: THREE.Mesh
  readonly mud = new THREE.Group()

  constructor() {
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); this.group.add(mesh); return mesh
    }
    const shape = new THREE.Shape()
    const w = 0.11, h = 0.065, r = 0.035
    shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r); shape.lineTo(w, h - r)
    shape.quadraticCurveTo(w, h, w - r, h); shape.lineTo(-w + r, h); shape.quadraticCurveTo(-w, h, -w, h - r); shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h)
    const shell = new THREE.MeshStandardMaterial({ color: 0xf3efe2, roughness: 0.45 })
    const black = new THREE.MeshStandardMaterial({ color: 0x14181a, roughness: 0.25 })
    add(new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 8 }), shell).castShadow = true
    add(new THREE.CylinderGeometry(0.036, 0.04, 0.025, 28).rotateX(Math.PI / 2), black, 0, 0, 0.05)
    add(new THREE.SphereGeometry(0.026, 20, 12), new THREE.MeshStandardMaterial({ color: 0x28506a, roughness: 0.08, metalness: 0.4 }), 0, 0, 0.052)
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 8).rotateX(Math.PI / 2), black, s * 0.08, (i - 1) * 0.02, 0.043)
    this.light = new THREE.MeshBasicMaterial({ color: 0x18a77a })
    add(new THREE.SphereGeometry(0.008, 12, 8), this.light, 0.055, 0.042, 0.042)
    this.leaf = add(plantGeometry(1, 0.26, 0.17, 0.03).rotateX(Math.PI / 2).translate(0, 0.13, 0), mat(0x6c8a33, { side: THREE.DoubleSide }), 0.02, 0, 0.09)
    this.leaf.rotation.z = 0.35
    this.leaf.visible = false
    // Over both microphones, and off the lens and the light.
    const mud = mat(0x5a4230)
    for (const s of [-1, 1]) for (const [x, y, r] of [[0.081, 0.002, 0.026], [0.074, -0.028, 0.017], [0.094, 0.026, 0.011]]) {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mud)
      blob.position.set(s * x, y, 0.044)
      blob.scale.z = 0.35
      this.mud.add(blob)
    }
    this.mud.visible = false
    this.group.add(this.mud)
  }
}
