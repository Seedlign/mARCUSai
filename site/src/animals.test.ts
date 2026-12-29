import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { bear, bigCat, cow, deer, elephant, lizard, wolf } from './animals.ts'
import { FARTHEST, NEAREST, standAt } from './stage/cast.ts'

const all = { bear, bigCat, wolf, deer, cow, elephant, lizard }
const boxOf = (group: THREE.Object3D) => new THREE.Box3().setFromObject(group, true)
/** How everything is turned, to see if something moves. */
const pose = (group: THREE.Object3D) => {
  const turns: number[] = []
  group.traverse((o) => turns.push(o.rotation.x, o.rotation.y))
  return turns
}

/** The cameras of the scene: `VIEWS` in stage.ts, which can't run here. The width is that of a laptop. */
const camera = (at: [number, number, number], look: [number, number, number], fov: number) => {
  const c = new THREE.PerspectiveCamera(fov, 1.9, 0.05, 90)
  c.position.set(...at)
  c.lookAt(...look)
  c.updateMatrixWorld()
  return c
}
const rear = camera([0, 1.46, 0.6], [0, 1.1, 5], 58), follow = camera([2, 3.7, 9.5], [0, 0.95, 0.9], 38)
/** Which part of its points is in the picture, and how high it reaches. 1 is the top edge. */
const inPicture = (thing: THREE.Object3D, by: THREE.Camera) => {
  let all = 0, seen = 0, top = -Infinity
  const v = new THREE.Vector3()
  thing.updateWorldMatrix(true, true)
  thing.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const { position } = o.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).project(by)
      all++
      if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) seen++
      top = Math.max(top, v.y)
    }
  })
  return { part: seen / all, top }
}

for (const [name, make] of Object.entries(all)) {
  test(`${name}: stands on the ground, in the middle, and is a sensible size`, () => {
    const { min, max } = boxOf(make().group)
    assert.ok(Math.abs(min.y) < 0.03, `its feet are at ${min.y}`)
    assert.ok(max.y > 0.35 && max.y < 1.9, `it is ${max.y} tall`)
    assert.ok(Math.abs(min.x + max.x) < 0.3, `it leans to one side, from ${min.x} to ${max.x}`)
    assert.ok(max.x - min.x < 1.6, `it is ${max.x - min.x} wide`)
  })

  test(`${name}: at the nearest spot, the clip's camera sees its face`, () => {
    const beast = make(), [, head] = beast.group.children
    beast.group.position.set(0, 0.135, standAt(NEAREST, beast.back))
    const face = inPicture(head, rear)
    assert.ok(face.part > 0.8, `${face.part} of its head is in the picture`)
    assert.ok(face.top < 0.95, `it reaches up to ${face.top}, so its name has no room`)
  })

  test(`${name}: at the farthest spot, the picture from behind still holds it`, () => {
    const beast = make()
    for (const [x, part] of [[0, 0.95], [1.58, 0.75]]) {
      beast.group.position.set(x, x ? 0 : 0.135, standAt(FARTHEST, beast.back))
      const seen = inPicture(beast.group, follow)
      assert.ok(seen.part > part, `${seen.part} of it is in the picture at ${x}`)
    }
  })

  test(`${name}: stays clear of the clip's camera while it walks`, () => {
    const beast = make(), at = standAt(NEAREST, beast.back)
    for (let t = 0; t < 4; t += 0.05) {
      beast.move(t, 1)
      const { min } = boxOf(beast.group)
      assert.ok(at + min.z > 0.6 + 0.5, `its nose is ${at + min.z - 0.6} from the camera after ${t} seconds`)
      assert.ok(min.y > -0.12, `a foot is at ${min.y} after ${t} seconds`)
    }
  })

  test(`${name}: walks with the hiker, and stands still when the hiker does`, () => {
    const beast = make(), still = pose(beast.group)
    beast.move(0, 0)
    assert.deepEqual(pose(beast.group).map((n) => n || 0), still, 'with reduced motion it stands still')
    beast.move(0.2, 1)
    const [walking, head, tail] = [pose(beast.group), 4, 6]
    assert.notDeepEqual(walking, still)
    beast.move(0.2, 0)
    const legs = (turns: number[]) => turns.slice(tail + 2).map((n) => n || 0)
    assert.notDeepEqual(legs(walking), legs(still))
    assert.deepEqual(legs(pose(beast.group)), legs(still))
    assert.deepEqual(pose(beast.group).slice(head, tail).map((n) => n || 0), [0, 0], 'the head is still. Only the tail may move')
  })

  test(`${name}: is light enough for a phone`, () => {
    let draws = 0, triangles = 0
    const materials = new Set<unknown>()
    make().group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      draws++
      triangles += o.geometry.attributes.position.count / 3
      materials.add(o.material)
      const { position } = o.geometry.attributes, { corners } = o.geometry.userData
      assert.ok(position.array.every(Number.isFinite), 'a shape has a broken point')
      const [whole, few] = [position, corners].map((p) => new THREE.Box3().setFromBufferAttribute(p))
      assert.ok(whole.min.distanceTo(few.min) + whole.max.distanceTo(few.max) < 0.001, 'the box around it must be the same size')
      assert.ok(corners.count < position.count / 3)
    })
    assert.equal(draws, 7)
    assert.equal(materials.size, 1)
    assert.ok(triangles < 12000, `${triangles} triangles`)
  })
}

test('an elephant stands behind its spot, or it hides the hiker in the view of the clip', () => {
  const { group, back = 0 } = elephant()
  assert.ok(boxOf(group).min.z + back > -0.01)
})

test('two of a kind share their shapes, but walk on their own', () => {
  for (const make of Object.values(all)) {
    const [a, b] = [make(), make()], shapes = (beast: typeof a) => beast.group.children.map((o) => (o as THREE.Mesh).geometry)
    shapes(a).forEach((shape, i) => assert.equal(shape, shapes(b)[i]))
    a.move(0.2, 1)
    assert.notDeepEqual(pose(a.group), pose(b.group))
  }
})

test('they walk forward: the head is in front', () => {
  for (const make of Object.values(all)) {
    const parts = make().group.children
    assert.ok(parts[1].position.z < -0.3, 'the head')
    assert.ok(parts[2].position.z > 0.3, 'the tail')
  }
})
