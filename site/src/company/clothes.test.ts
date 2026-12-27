import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Box } from '../vision/boxes.ts'
import { clothesOf, difference, type Clothes, type Picture } from './clothes.ts'

const WIDTH = 200, HEIGHT = 200
type Rgb = [number, number, number]
const GREEN: Rgb = [70, 110, 60], RED: Rgb = [190, 40, 40], BLUE: Rgb = [40, 60, 150], DARK: Rgb = [30, 30, 35], SKIN: Rgb = [200, 150, 120], GREY: Rgb = [120, 120, 120], LIGHT_GREY: Rgb = [135, 135, 135]
/** A made-up person: head to 15% of their height, shirt to 50%, trousers below. `behind` is what is around them. */
function picture(box: Box, { shirt = RED, trousers = DARK, head = SKIN, behind = GREEN, light = 1 } = {}): Picture {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4)
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const down = (y / HEIGHT - box.y) / box.h, along = (x / WIDTH - box.x) / box.w
    const inside = down >= 0 && down < 1 && along >= 0.2 && along < 0.8
    const colour = !inside ? behind : down < 0.15 ? head : down < 0.5 ? shirt : trousers
    data.set([...colour.map((c) => c * light), 255], (y * WIDTH + x) * 4)
  }
  return { data, width: WIDTH, height: HEIGHT }
}
const BOX: Box = { x: 0.3, y: 0.2, w: 0.2, h: 0.6 }
const wears = (colours = {}, box = BOX) => clothesOf(picture(box, colours), box)!
/** The part of someone that is inside the picture, as the finder gives it. */
const cut = ({ x, y, w, h }: Box): Box => ({ x, y: Math.max(0, y), w, h: Math.min(1, y + h) - Math.max(0, y) })
const apart = (a?: Clothes, b?: Clothes) => difference(a!, b!)

test('the same clothes are the same anywhere in the picture, near or far', () => {
  assert.ok(apart(wears(), wears({}, { x: 0.7, y: 0.4, w: 0.1, h: 0.3 })) < 0.01)
  assert.ok(apart(wears(), wears({ behind: BLUE })) < 0.01)
})

test('another shirt or other trousers make a difference', () => {
  assert.ok(apart(wears(), wears({ shirt: BLUE, trousers: GREEN })) > 0.9)
  const shirt = apart(wears(), wears({ shirt: BLUE })), trousers = apart(wears(), wears({ trousers: BLUE }))
  assert.ok(shirt > 0.4 && shirt < 0.6)
  assert.ok(trousers > 0.4 && trousers < 0.6)
})

test('the head never counts', () => {
  assert.equal(apart(wears(), wears({ head: BLUE })), 0)
})

test('a small change in light is a small difference', () => {
  assert.ok(apart(wears({ shirt: GREY, trousers: GREY }), wears({ shirt: LIGHT_GREY, trousers: LIGHT_GREY })) < 0.4)
  assert.ok(apart(wears({ shirt: GREY, trousers: GREY }), wears({ shirt: [250, 250, 250], trousers: [250, 250, 250] })) > 0.9)
  assert.ok(apart(wears(), wears({ light: 0.9 })) < 0.3)
})

test('the shares add up to 1', () => {
  const { top, legs } = wears()
  for (const part of [top, legs!]) assert.ok(Math.abs(part.reduce((a, b) => a + b) - 1) < 1e-4)
})

test('legs out of the picture: only the shirt is compared', () => {
  const whole = { x: 0.3, y: 0.5, w: 0.3, h: 0.9 }, close = clothesOf(picture(whole), cut(whole))!
  assert.equal(close.legs, undefined)
  assert.ok(apart(close, wears()) < 0.01)
  assert.ok(apart(close, wears({ trousers: BLUE })) < 0.01)
  assert.ok(apart(close, wears({ shirt: BLUE })) > 0.9)
})

test('head out of the picture: the legs are not taken for a shirt', () => {
  const whole = { x: 0.3, y: -0.12, w: 0.3, h: 0.85 }, close = clothesOf(picture(whole), cut(whole))!
  assert.ok(apart(close, wears()) < 0.1)
})

test('someone close to the camera can still be told apart, also when their legs or their head are out of the picture', () => {
  // Sitting at a laptop: a wide box, from the head to the bottom of the picture.
  const seated = { x: 0.25, y: 0.15, w: 0.45, h: 1.5 }, tall = { x: 0.3, y: -0.2, w: 0.4, h: 1.6 }
  const standing = { x: 0.2, y: -0.05, w: 0.6, h: 2 }
  for (const whole of [seated, tall, standing]) {
    const close = clothesOf(picture(whole), cut(whole))
    assert.ok(close && !close.legs)
    assert.ok(apart(close, wears()) < 0.15)
    assert.ok(apart(close, clothesOf(picture(whole, { shirt: BLUE }), cut(whole))) > 0.8)
    assert.ok(apart(close, clothesOf(picture(whole, { head: BLUE }), cut(whole))) < 0.15, 'the head hardly counts')
  }
})

test('a third of a shirt is enough to compare', () => {
  const whole = { x: 0.3, y: 0.7, w: 0.3, h: 0.81 }, bit = clothesOf(picture(whole), cut(whole))
  assert.ok(apart(bit, wears()) < 0.05)
})

test('too little to see gives nothing', () => {
  assert.equal(clothesOf(picture(BOX), { x: 0.3, y: 0.3, w: 0.05, h: 0.1 }), undefined, 'very far away')
  assert.equal(clothesOf(picture(BOX), { x: 0.3, y: 0.9, w: 0.3, h: 0.1 }), undefined, 'only a head')
})
