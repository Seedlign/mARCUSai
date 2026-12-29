import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

/** An animal made of simple shapes. It faces -Z and stands on y = 0. */
export interface Beast {
  readonly group: THREE.Group
  /** How far it steps back at the nearest spot, so the clip's camera still sees its face. */
  readonly back?: number
  /** `pace` is 0 when it stands still and 1 at full speed. */
  move(t: number, pace: number): void
}

type Spot = [x: number, y: number, z: number]
/** One colour, or a colour for each spot, for stripes and patches. */
type Paint = number | ((x: number, y: number, z: number) => number)

/** How far an animal may stick out in front of the nearest spot, in metres. That spot is 1.1 from the clip's camera. */
const REACH = 0.4

// One material for all of them, with the colours in the shapes. So a whole animal takes about 7 draws, not 25.
const skin = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true, vertexColors: true })

function painted(shape: THREE.BufferGeometry, paint: Paint) {
  const g = shape.index ? shape.toNonIndexed() : shape
  g.deleteAttribute('uv')
  const p = g.attributes.position, colors = new Float32Array(p.count * 3), color = new THREE.Color()
  for (let i = 0; i < p.count; i += 3) {
    const mid = (get: (n: number) => number) => (get(i) + get(i + 1) + get(i + 2)) / 3
    color.set(typeof paint === 'number' ? paint : paint(mid((n) => p.getX(n)), mid((n) => p.getY(n)), mid((n) => p.getZ(n))))
    for (let n = 0; n < 3; n++) color.toArray(colors, (i + n) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

/** A round part. More `detail` gives smaller faces, which stripes need. */
const ball = (paint: Paint, at: Spot, size: number | Spot, detail = 2) =>
  painted(new THREE.IcosahedronGeometry(1, detail).scale(...(typeof size === 'number' ? [size, size, size] as Spot : size)).translate(...at), paint)

/** A flat round part that leans sideways, for ears. */
const flap = (paint: Paint, at: Spot, size: Spot, lean: number, turn = 0) =>
  painted(new THREE.IcosahedronGeometry(1, 2).scale(...size).rotateZ(lean).rotateY(turn).translate(...at), paint)

/** Straight pieces from spot to spot, thinner towards the end: legs, necks, horns and tails. A ball fills each bend. */
function rod(paint: Paint, spots: Spot[], thick: number, thin = thick) {
  const last = spots.length - 1, wide = (i: number) => thick + ((thin - thick) * i) / last
  const bends = spots.slice(1, -1).map((spot, i) => new THREE.IcosahedronGeometry(wide(i + 1), 1).translate(...spot))
  return painted(mergeGeometries([...bends, ...spots.slice(1).map((spot, i) => {
    const from = new THREE.Vector3(...spots[i]), way = new THREE.Vector3(...spot).sub(from), length = way.length()
    return new THREE.CylinderGeometry(wide(i + 1), wide(i), length, 7).translate(0, length / 2, 0)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()))
      .translate(from.x, from.y, from.z).toNonIndexed()
  })])!, paint)
}

const both = (part: (side: -1 | 1) => THREE.BufferGeometry[]) => [...part(-1), ...part(1)]

/** A part that turns around the spot `at`. Its shapes are placed from there. */
interface Joint { at: Spot; shapes: THREE.BufferGeometry[] }
interface Plan {
  body: THREE.BufferGeometry[]
  head: Joint
  tail: Joint
  /** Front left, front right, back left, back right. */
  legs: Joint[]
  /** How far the legs swing, and how fast. */
  swing: number
  steps: number
  /** Legs that stick out sideways swing flat, and the body bends along. */
  low?: boolean
  size?: number
  /** How far it may stick out in front. A tall or a low one stands further back: then its face fits in the clip's picture, and an elephant doesn't hide the hiker. */
  reach?: number
}

/** Makes the shapes the first time an animal is needed. Every next one of its kind shares them. */
function build(plan: () => Plan): () => Beast {
  let ready: ReturnType<typeof shapesOf> | undefined
  return () => stand(ready ??= shapesOf(plan()))
}

function shapesOf({ body, head, tail, legs, ...rest }: Plan) {
  const parts = [{ at: [0, 0, 0] as Spot, shapes: body }, head, tail, ...legs].map(({ at, shapes }) => {
    const shape = mergeGeometries(shapes)!
    // Neighbouring faces share their corners, so the box around the animal only has to follow a sixth of the points.
    const corners = new THREE.BufferGeometry().setAttribute('position', shape.attributes.position)
    shape.userData.corners = mergeVertices(corners).attributes.position
    return { at, shape }
  })
  return { parts, ...rest }
}

function stand({ parts, swing, steps, low, size = 1, reach = REACH }: ReturnType<typeof shapesOf>): Beast {
  const group = new THREE.Group()
  const [, skull, end, ...feet] = parts.map(({ at, shape }) => {
    const mesh = new THREE.Mesh(shape, skin)
    mesh.position.set(...at)
    mesh.castShadow = true
    group.add(mesh)
    return mesh
  })
  group.scale.setScalar(size)
  return {
    group,
    back: Math.max(0, -reach - new THREE.Box3().setFromObject(group, true).min.z),
    move(t, pace) {
      const step = t * steps
      feet.forEach((leg, i) => {
        const a = Math.sin(step + (i % 3 === 0 ? 0 : Math.PI)) * swing * pace
        if (low) leg.rotation.y = a
        else leg.rotation.x = a
      })
      skull.rotation.x = Math.sin(step * 2) * 0.04 * pace
      if (low) skull.rotation.y = -Math.sin(step) * 0.15 * pace
      end.rotation.y = low ? Math.sin(step) * 0.2 * pace + Math.sin(t * 1.3) * 0.05 : Math.sin(t * 2.1) * 0.22
    },
  }
}

const DARK = 0x231d1a, BONE = 0xe0d3b2

/** Four straight legs. `x` and the two `z` say where, `hip` how high. */
const straight = (x: number, front: number, back: number, hip: number, leg: () => THREE.BufferGeometry[]): Joint[] =>
  [front, back].flatMap((z) => [-1, 1].map((s) => ({ at: [s * x, hip, z] as Spot, shapes: leg() })))

const eyes = (x: number, y: number, z: number, r = 0.018) => both((s) => [ball(DARK, [s * x, y, z], r, 1)])

export const bear = build(() => {
  const fur = 0x5f3d27, pale = 0xa9835c
  return {
    body: [
      ball(fur, [0, 0.74, 0.42], [0.37, 0.39, 0.43]),
      ball(fur, [0, 0.72, 0.1], [0.36, 0.36, 0.5]),
      ball(fur, [0, 0.8, -0.26], [0.34, 0.38, 0.4]),
      ball(fur, [0, 1.02, -0.3], [0.22, 0.18, 0.26]),
    ],
    head: {
      at: [0, 1.2, -0.5],
      shapes: [
        rod(fur, [[0, -0.24, 0.14], [0, 0, -0.06]], 0.28, 0.2),
        ball(fur, [0, 0.02, -0.12], [0.21, 0.2, 0.2]),
        rod(pale, [[0, -0.03, -0.24], [0, -0.06, -0.43]], 0.1, 0.07),
        ball(DARK, [0, -0.035, -0.44], 0.04, 1),
        ...eyes(0.085, 0.07, -0.29),
        ...both((s) => [ball(fur, [s * 0.17, 0.2, -0.06], [0.085, 0.09, 0.05]), ball(pale, [s * 0.17, 0.195, -0.095], [0.045, 0.05, 0.03], 1)]),
      ],
    },
    tail: { at: [0, 0.88, 0.82], shapes: [ball(fur, [0, 0, 0.02], [0.06, 0.07, 0.06], 1)] },
    legs: straight(0.21, -0.3, 0.5, 0.6, () => [rod(0x4c3020, [[0, 0.08, 0], [0, -0.52, 0]], 0.15, 0.11), ball(0x4c3020, [0, -0.54, -0.05], [0.115, 0.06, 0.16])]),
    swing: 0.4, steps: 6.5,
  }
})

/** Drawn as a tiger, the big cat that is easiest to know from behind. */
export const bigCat = build(() => {
  const orange = 0xdd8427, white = 0xf3e9d8
  const fur: Paint = (x, y, z) => {
    if (y < 0.53) return white
    return Math.sin(z * 34 + Math.abs(x) * 9 + Math.sin(y * 23) * 0.7) > 0.45 ? DARK : orange
  }
  const leg: Paint = (_x, y) => (Math.sin(y * 42) > 0.6 && y > -0.42 ? DARK : y < -0.45 ? white : orange)
  return {
    body: [
      ball(fur, [0, 0.7, 0.34], [0.21, 0.24, 0.34], 8),
      ball(fur, [0, 0.69, 0.04], [0.19, 0.21, 0.46], 8),
      ball(fur, [0, 0.73, -0.26], [0.21, 0.25, 0.32], 8),
    ],
    head: {
      at: [0, 0.9, -0.52],
      shapes: [
        rod(orange, [[0, -0.09, 0.14], [0, 0, -0.04]], 0.18, 0.14),
        ball((x, y, z) => (y < -0.04 || Math.abs(x) > 0.13 ? white : Math.sin(y * 60) > 0.55 && z < 0 ? DARK : orange), [0, 0.01, -0.1], [0.17, 0.155, 0.155], 6),
        ball(white, [0, -0.045, -0.22], [0.085, 0.065, 0.075]),
        ball(0xb8655a, [0, -0.012, -0.29], [0.03, 0.02, 0.02], 1),
        ...eyes(0.07, 0.045, -0.235),
        ...both((s) => [ball(DARK, [s * 0.125, 0.145, -0.06], [0.055, 0.06, 0.03]), ball(white, [s * 0.125, 0.14, -0.035], [0.026, 0.028, 0.012], 1), ball(white, [s * 0.125, 0.14, -0.082], [0.03, 0.035, 0.02], 1)]),
      ],
    },
    tail: {
      at: [0, 0.78, 0.62],
      shapes: ([[0, 0, 0], [0, -0.13, 0.12], [0, -0.27, 0.22], [0, -0.37, 0.35], [0, -0.38, 0.5], [0, -0.3, 0.62], [0, -0.18, 0.68], [0, -0.07, 0.68]] as Spot[])
        .flatMap((spot, i, all) => (i ? [rod(i % 2 && i < 7 ? orange : DARK, [all[i - 1], spot], 0.045 - i * 0.002)] : [])),
    },
    legs: straight(0.13, -0.32, 0.42, 0.6, () => [painted(new THREE.CylinderGeometry(0.1, 0.06, 0.62, 9, 12).translate(0, -0.25, 0), leg), ball(white, [0, -0.555, -0.04], [0.075, 0.045, 0.1])]),
    swing: 0.45, steps: 7,
  }
})

export const wolf = build(() => {
  const grey = 0x85837c, back = 0x4d4b48, pale = 0xcabfac
  const fur = (dark: number, light: number): Paint => (_x, y) => (y > dark ? back : y < light ? pale : grey)
  return {
    body: [
      ball(fur(0.74, 0.54), [0, 0.64, 0.24], [0.14, 0.17, 0.25], 3),
      ball(fur(0.74, 0.54), [0, 0.64, 0], [0.135, 0.16, 0.36], 3),
      ball(fur(0.76, 0.54), [0, 0.65, -0.22], [0.165, 0.21, 0.24], 3),
    ],
    head: {
      at: [0, 0.9, -0.4],
      shapes: [
        rod(grey, [[0, -0.2, 0.15], [0, 0.02, -0.04]], 0.16, 0.1),
        ball(grey, [0, 0.04, -0.1], [0.11, 0.1, 0.12]),
        ...both((s) => [ball(pale, [s * 0.07, -0.01, -0.12], [0.06, 0.055, 0.08], 1)]),
        rod(pale, [[0, 0.01, -0.18], [0, -0.02, -0.36]], 0.062, 0.036),
        ball(DARK, [0, 0, -0.365], 0.026, 1),
        ...eyes(0.055, 0.065, -0.195, 0.014),
        ...both((s) => [rod(back, [[s * 0.065, 0.11, -0.08], [s * 0.085, 0.27, -0.07]], 0.05, 0.002)]),
      ],
    },
    tail: { at: [0, 0.7, 0.45], shapes: [rod(back, [[0, 0, -0.02], [0, -0.1, 0.16]], 0.05, 0.085), ball(grey, [0, -0.17, 0.24], [0.09, 0.17, 0.1]), rod(back, [[0, -0.27, 0.28], [0, -0.46, 0.36]], 0.08, 0.008)] },
    legs: straight(0.095, -0.26, 0.34, 0.56, () => [rod(grey, [[0, 0.06, 0], [0, -0.26, 0.01]], 0.075, 0.045), rod(pale, [[0, -0.26, 0.01], [0, -0.53, 0]], 0.04, 0.032), ball(pale, [0, -0.53, -0.025], [0.045, 0.03, 0.065], 1)]),
    swing: 0.55, steps: 9, size: 1.15,
  }
})

/** A stag, because the antlers show from behind. */
export const deer = build(() => {
  const tan = 0xa66a38, white = 0xf6efe0
  const fur: Paint = (_x, y, z) => (z > 0.47 || y < 0.76 ? white : tan)
  return {
    body: [
      ball(fur, [0, 0.93, 0.28], [0.175, 0.2, 0.28], 4),
      ball(fur, [0, 0.92, 0], [0.16, 0.18, 0.4], 3),
      ball(fur, [0, 0.93, -0.25], [0.175, 0.22, 0.27], 3),
    ],
    head: {
      at: [0, 1.03, -0.42],
      shapes: [
        rod(tan, [[0, -0.1, 0.08], [0, 0.4, -0.12]], 0.15, 0.07),
        ball(tan, [0, 0.43, -0.16], [0.08, 0.085, 0.11]),
        rod(tan, [[0, 0.42, -0.22], [0, 0.36, -0.38]], 0.065, 0.04),
        ball(DARK, [0, 0.365, -0.39], [0.035, 0.03, 0.025], 1),
        ...eyes(0.07, 0.45, -0.21),
        ...both((s) => [
          flap(tan, [s * 0.16, 0.48, -0.1], [0.11, 0.045, 0.02], s * 0.35),
          rod(BONE, [[s * 0.04, 0.49, -0.13], [s * 0.15, 0.68, -0.04], [s * 0.25, 0.84, -0.04], [s * 0.24, 1.06, -0.12]], 0.026, 0.012),
          rod(BONE, [[s * 0.1, 0.6, -0.08], [s * 0.12, 0.72, -0.24]], 0.018, 0.006),
          rod(BONE, [[s * 0.19, 0.75, -0.04], [s * 0.36, 0.92, 0.03]], 0.018, 0.006),
        ]),
      ],
    },
    tail: { at: [0, 1.05, 0.54], shapes: [ball(white, [0, -0.07, 0.03], [0.05, 0.11, 0.04], 1)] },
    legs: straight(0.105, -0.27, 0.34, 0.84, () => [rod(tan, [[0, 0.06, 0], [0, -0.38, 0.02]], 0.08, 0.036), rod(tan, [[0, -0.38, 0.02], [0, -0.77, 0]], 0.032, 0.024), rod(DARK, [[0, -0.77, 0], [0, -0.84, -0.015]], 0.03, 0.036)]),
    swing: 0.42, steps: 7.5, size: 0.88, reach: 0,
  }
})

export const cow = build(() => {
  const cream = 0xf0e6d2, brown = 0x74432a, pink = 0xd9a08c
  const hide: Paint = (x, y, z) => (Math.sin(x * 6 + 1.1) + Math.sin(y * 7 + z * 3) + Math.sin(z * 6.5 + 0.6) > 0.55 ? brown : cream)
  return {
    body: [
      ball(hide, [0, 1, 0.48], [0.33, 0.34, 0.34], 5),
      ball(hide, [0, 0.96, 0.05], [0.35, 0.37, 0.62], 6),
      ball(hide, [0, 1.01, -0.4], [0.29, 0.35, 0.34], 5),
      ball(pink, [0, 0.62, 0.36], [0.15, 0.11, 0.17]),
    ],
    head: {
      at: [0, 1.15, -0.68],
      shapes: [
        rod(brown, [[0, -0.12, 0.2], [0, 0.02, -0.08]], 0.23, 0.15),
        ball(brown, [0, 0.03, -0.17], [0.15, 0.17, 0.18]),
        rod(cream, [[0, 0.01, -0.26], [0, -0.1, -0.43]], 0.115, 0.1),
        ball(pink, [0, -0.115, -0.45], [0.105, 0.085, 0.05]),
        ...eyes(0.12, 0.06, -0.28, 0.022),
        ...both((s) => [
          flap(brown, [s * 0.23, 0.06, -0.12], [0.12, 0.055, 0.025], -s * 0.2),
          rod(BONE, [[s * 0.09, 0.16, -0.14], [s * 0.26, 0.21, -0.13], [s * 0.34, 0.31, -0.15], [s * 0.33, 0.43, -0.19]], 0.045, 0.01),
        ]),
      ],
    },
    tail: { at: [0, 1.2, 0.78], shapes: [rod(cream, [[0, 0, -0.03], [0, -0.06, 0.08], [0, -0.55, 0.1]], 0.03, 0.02), ball(brown, [0, -0.63, 0.1], [0.05, 0.12, 0.05])] },
    legs: straight(0.2, -0.4, 0.55, 0.76, () => [rod(cream, [[0, 0.08, 0], [0, -0.36, 0.01]], 0.13, 0.075), rod(cream, [[0, -0.36, 0.01], [0, -0.68, 0]], 0.07, 0.06), rod(DARK, [[0, -0.68, 0], [0, -0.76, -0.02]], 0.065, 0.075)]),
    swing: 0.35, steps: 5.5,
  }
})

/** About as tall as the hiker. A real one would hide the whole scene. */
export const elephant = build(() => {
  const grey = 0x8f8b86, dark = 0x716d69, pink = 0xb59a92
  return {
    body: [
      ball(grey, [0, 1.2, 0.48], [0.5, 0.52, 0.46]),
      ball(grey, [0, 1.23, 0.02], [0.55, 0.56, 0.7]),
    ],
    head: {
      at: [0, 1.46, -0.6],
      shapes: [
        ball(grey, [0, 0.02, -0.12], [0.34, 0.38, 0.34]),
        ...both((s) => [
          flap(dark, [s * 0.5, -0.02, 0.02], [0.33, 0.43, 0.045], s * 0.12, -s * 0.35),
          flap(pink, [s * 0.5, -0.03, -0.03], [0.25, 0.34, 0.03], s * 0.12, -s * 0.35),
          rod(0xf2ead8, [[s * 0.16, -0.2, -0.36], [s * 0.2, -0.42, -0.52], [s * 0.18, -0.46, -0.7]], 0.045, 0.012),
        ]),
        rod(0xa39e98, [[0, -0.02, -0.3], [0.02, -0.3, -0.5], [0.05, -0.6, -0.55], [0.12, -0.86, -0.5], [0.24, -0.98, -0.5], [0.34, -0.9, -0.54]], 0.17, 0.06),
        ...eyes(0.2, 0.06, -0.38, 0.03),
      ],
    },
    tail: { at: [0, 1.4, 0.9], shapes: [rod(dark, [[0, 0, 0], [0, -0.12, 0.08], [0, -0.62, 0.1]], 0.04, 0.02), ball(DARK, [0, -0.68, 0.1], [0.035, 0.1, 0.035], 1)] },
    legs: straight(0.29, -0.34, 0.52, 0.85, () => [rod(dark, [[0, 0.1, 0], [0, -0.77, 0]], 0.21, 0.17), rod(dark, [[0, -0.77, 0], [0, -0.85, 0]], 0.18, 0.19), ...[-0.09, 0, 0.09].map((x) => ball(BONE, [x, -0.8, -0.165 + Math.abs(x) * 0.25], [0.035, 0.035, 0.02], 1))]),
    swing: 0.28, steps: 4.5, size: 0.95, reach: 0,
  }
})

/** A monitor lizard: long, low, with a tail as long as the rest. */
export const lizard = build(() => {
  const olive = 0x59653a, spot = 0xc9b45e, belly = 0xb3a878
  const scales: Paint = (x, y, z) => (y < 0.15 ? belly : Math.sin(z * 38) * Math.cos(x * 34) > 0.6 ? spot : olive)
  return {
    body: [ball(scales, [0, 0.23, 0.02], [0.17, 0.115, 0.44], 9)],
    head: {
      at: [0, 0.27, -0.34],
      shapes: [
        rod(olive, [[0, -0.03, 0.08], [0, 0.06, -0.2]], 0.11, 0.075),
        ball(olive, [0, 0.085, -0.27], [0.085, 0.065, 0.12]),
        rod(olive, [[0, 0.08, -0.33], [0, 0.065, -0.47]], 0.062, 0.035),
        ...eyes(0.06, 0.12, -0.32, 0.016),
        rod(0x8c3b52, [[0, 0.055, -0.46], [0, 0.045, -0.57]], 0.008),
        ...both((s) => [rod(0x8c3b52, [[0, 0.045, -0.57], [s * 0.035, 0.05, -0.64]], 0.007, 0.003)]),
      ],
    },
    tail: {
      at: [0, 0.23, 0.36],
      shapes: ([[0, 0, -0.05], [0.02, -0.03, 0.2], [0.07, -0.09, 0.42], [0.09, -0.14, 0.64], [0.05, -0.17, 0.84], [-0.04, -0.18, 1.02], [-0.12, -0.18, 1.16]] as Spot[])
        .flatMap((s, i, all) => (i ? [rod(i % 2 ? olive : 0x7d7a45, [all[i - 1], s], 0.12 - (i - 1) * 0.0185, 0.12 - i * 0.0185)] : [])),
    },
    legs: [-0.24, 0.28].flatMap((z) => [-1, 1].map((s) => ({
      at: [s * 0.12, 0.23, z] as Spot,
      shapes: [rod(olive, [[0, 0, 0], [s * 0.17, 0.01, 0.02], [s * 0.21, -0.2, -0.03]], 0.055, 0.035), ball(olive, [s * 0.22, -0.21, -0.07], [0.05, 0.02, 0.085], 1)],
    }))),
    swing: 0.5, steps: 7, low: true, size: 1.35, reach: 0,
  }
})
