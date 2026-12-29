import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { REACH, bear, bigCat, cow, deer, elephant, lizard, wolf } from './animals.ts'

const all = { bear, bigCat, wolf, deer, cow, elephant, lizard }
const boxOf = (group: THREE.Object3D) => new THREE.Box3().setFromObject(group, true)
/** How everything is turned, to see if something moves. */
const pose = (group: THREE.Object3D) => {
  const turns: number[] = []
  group.traverse((o) => turns.push(o.rotation.x, o.rotation.y))
  return turns
}

for (const [name, make] of Object.entries(all)) {
  test(`${name}: stands on the ground, in the middle, and is a sensible size`, () => {
    const { min, max } = boxOf(make().group)
    assert.ok(Math.abs(min.y) < 0.03, `its feet are at ${min.y}`)
    assert.ok(max.y > 0.35 && max.y < 1.9, `it is ${max.y} tall`)
    assert.ok(Math.abs(min.x + max.x) < 0.3, `it leans to one side, from ${min.x} to ${max.x}`)
    assert.ok(max.x - min.x < 1.6, `it is ${max.x - min.x} wide`)
  })

  test(`${name}: never reaches the clip's camera, also while it walks`, () => {
    const beast = make()
    for (let t = 0; t < 4; t += 0.05) {
      beast.move(t, 1)
      const { min } = boxOf(beast.group)
      assert.ok(min.z > -REACH - 0.07, `its nose is at ${min.z} after ${t} seconds`)
      assert.ok(min.y > -0.12, `a foot is at ${min.y} after ${t} seconds`)
    }
  })

  test(`${name}: walks with the hiker, and stands still when the hiker does`, () => {
    const beast = make(), still = pose(beast.group)
    beast.move(0, 0)
    assert.deepEqual(pose(beast.group).map((n) => n || 0), still, 'with reduced motion it stands still')
    beast.move(0.2, 1)
    const [walking, head, tail] = [pose(beast.group), 6, 8]
    assert.notDeepEqual(walking, still)
    beast.move(0.2, 0)
    const legs = (turns: number[]) => turns.slice(tail + 2).map((n) => n || 0)
    assert.notDeepEqual(legs(walking), legs(still))
    assert.deepEqual(legs(pose(beast.group)), legs(still))
    assert.equal(pose(beast.group)[head] || 0, 0, 'the head is still. Only the tail may move')
  })

  test(`${name}: is light enough for a phone`, () => {
    let draws = 0, triangles = 0
    const materials = new Set<unknown>()
    make().group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      draws++
      triangles += o.geometry.attributes.position.count / 3
      materials.add(o.material)
      const { position } = o.geometry.attributes, { corners } = o.userData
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

test('they walk forward: the head is in front', () => {
  for (const make of Object.values(all)) {
    const parts = make().group.children[0].children
    assert.ok(parts[1].position.z < -0.3, 'the head')
    assert.ok(parts[2].position.z > 0.3, 'the tail')
  }
})
