import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readPlan, toCsv } from './plan.ts'

const files = new Set(['bear.mp4', 'sounds/scream.wav'])
const plan = (...lines: string[]) => readPlan(['trial,clip,sound,starts,expected', ...lines].join('\n'), files)

test('reads one trial from each line', () => {
  assert.deepEqual(plan('1,bear.mp4,,2.5,strong animal', '2,,sounds/scream.wav,,strong call'), [
    { trial: '1', clip: 'bear.mp4', sound: '', starts: 2.5, expected: 'strong animal' },
    { trial: '2', clip: '', sound: 'sounds/scream.wav', starts: 0, expected: 'strong call' },
  ])
})

test('reads what a spreadsheet saves: quotes, commas inside, a hidden first mark, Windows lines, empty lines, other column order', () => {
  const text = '\uFEFF"Expected",Trial,Clip\r\n"nothing, or ""gentle""",A 1,bear.mp4\r\n,,\r\n\r\n'
  assert.deepEqual(readPlan(text, files), [{ trial: 'A 1', clip: 'bear.mp4', sound: '', starts: 0, expected: 'nothing, or "gentle"' }])
})

test('spaces around a cell in quotes change nothing', () => {
  assert.equal(plan('1, bear.mp4 ,,0, "strong, on the left" ')[0].expected, 'strong, on the left')
  assert.throws(() => plan('1,bear.mp4,,0, "strong, on the left'), /Line 2.*quote/)
})

test('a quote in the middle of a cell is just a quote', () => {
  assert.equal(plan('1,bear.mp4,,0,the 5" one')[0].expected, 'the 5" one')
})

test('says which line is wrong, before anything runs', () => {
  const wrong: [string[], RegExp][] = [
    [[], /no trials/],
    [[',bear.mp4,,0,nothing'], /Line 2.*trial/],
    [['1,bear.mp4,,0,nothing', '1,bear.mp4,,0,nothing'], /Line 3.*"1".*twice/],
    [['1,bear.mp4,,0,'], /Line 2.*expected/],
    [['1,,,0,nothing'], /Line 2.*clip or a sound/],
    [['1,wolf.mp4,,0,nothing'], /Line 2.*"wolf\.mp4"/],
    [['1,bear.mp4,roar.wav,0,nothing'], /Line 2.*"roar\.wav"/],
    [['1,bear.mp4,,soon,nothing'], /Line 2.*starts/],
    [['1,bear.mp4,,-1,nothing'], /Line 2.*starts/],
    [['1,bear.mp4,,Infinity,nothing'], /Line 2.*starts/],
    [['1,bear.mp4,,0,strong, on the left'], /Line 2.*more cells/],
    [['1,bear.mp4,,0,"strong" on the left'], /Line 2.*quote/],
    [['1,bear.mp4,,0,nothing', '2,bear.mp4,,0,"never closed', '3,bear.mp4,,0,nothing'], /Line 3.*quote/],
  ]
  for (const [lines, says] of wrong) assert.throws(() => plan(...lines), says)
  assert.throws(() => readPlan('trial,clip\n1,bear.mp4', files), /column.*"expected"/)
  assert.throws(() => readPlan('trial,clip,expected,start\n1,bear.mp4,nothing,3', files), /"start"/)
  assert.throws(() => readPlan('', files), /column/)
})

test('counts lines as the spreadsheet does, also after an empty one', () => {
  assert.throws(() => plan('1,bear.mp4,,0,nothing', '', '2,,,0,nothing'), /Line 4/)
})

test('saves a table that a spreadsheet can read back', () => {
  assert.equal(toCsv([{ trial: '1', happened: 'Animal behind, "close"', seconds: 0.4 }, { trial: '2', happened: 'Nothing', seconds: '' }]),
    'trial,happened,seconds\r\n1,"Animal behind, ""close""",0.4\r\n2,Nothing,\r\n')
})
