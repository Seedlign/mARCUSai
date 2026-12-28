import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readPlan, toCsv } from './plan.ts'
import { agree, count, readScores, silence, toSheet, visionPlan, type Line } from './score.ts'

const thePlan = readFileSync(new URL('../../../docs/test-plan/trials.csv', import.meta.url), 'utf8')
const anyFile = { has: () => true }
/** The real plan, with every "?" filled in: things start at 3 s, and near animals are seen from 1 s. */
const planned = readPlan(thePlan.replaceAll('seen from ?', 'seen from 1').replaceAll(',?,', ',3,'), anyFile)

type Row = Record<string, string | number>
const saved = (rows: Row[]) => '\uFEFF' + toCsv(rows.map((r) => ({
  trial: 1, clip: 'a.mp4', sound: '', starts: 3, expected: 'strong bear; seen from 1', tested: 'our AI', happened: 'Nothing',
  seconds_to_first_alert: '', ms_per_look: 200, chip: 'graphics', started: '2027-01-02T01:00:00.000Z', note: '', ...r,
})))
/** One scored line, as a person hands it in. */
const scored = (...rows: Row[]) => toCsv(rows.map((r) => ({
  trial: 1, clip: 'a.mp4', sound: '', starts: 3, expected: 'strong bear; seen from 1', tested: 'our AI', happened: '4 s strong, left: Bear behind. Left, close',
  ms_per_look: 200, note: '', right: 'yes', right_alert_at: 4, false_alarms: 0, wrong_names: 0, already_ringing: '', why: '', ...r,
})))

// The plan of the run without sound

test('the run without sound has the 58 trials with a clip, all with silence', () => {
  const vision = visionPlan(planned)
  assert.equal(planned.length, 68)
  assert.equal(vision.length, 58)
  const gone = planned.filter((t) => !vision.some((v) => v.trial === t.trial)).map((t) => t.trial)
  assert.deepEqual(gone, ['51', '52', '53', '54', '57', '58', '59', '60', '61', '62'])
  assert.ok(vision.every((t) => t.sound === 'silence.wav'))
  assert.deepEqual(vision[0], { ...planned[0], sound: 'silence.wav' })
})

test('a plan without clips has no run without sound', () => {
  assert.throws(() => visionPlan(planned.filter((t) => !t.clip)), /no trial with a clip/)
})

test('a "?" that is left under expected is refused, with its trial', () => {
  assert.throws(() => visionPlan(readPlan(thePlan.replaceAll(',?,', ',3,'), anyFile)), /Trial 1.*"\?"/)
})

test('a slip in the words of the plan shows before the run, not after it', () => {
  for (const expected of ['strong bear; seen from 1,5', 'strong bear; seen from 1.5 s', 'Strong bear', 'strong beer', 'gentle second persom', 'quiet'])
    assert.throws(() => visionPlan([{ ...planned[0], expected }]), /Trial 1: "expected"/, expected)
})

test('knows the animals that our model can name', () => {
  const { groups } = JSON.parse(readFileSync(new URL('../vision/model/namer.json', import.meta.url), 'utf8')) as { groups: string[] }
  for (const g of groups.filter((g) => g !== 'bird' && g !== 'other animal')) assert.equal(visionPlan([{ ...planned[0], expected: `gentle ${g}` }]).length, 1, g)
})

test('the silence is a sound file of the right length with nothing in it', () => {
  const file = silence(2), text = (from: number) => String.fromCharCode(...file.slice(from, from + 4)), view = new DataView(file.buffer)
  assert.deepEqual([text(0), text(8), text(36)], ['RIFF', 'WAVE', 'data'])
  assert.equal(view.getUint32(4, true), file.length - 8)
  const bytes = view.getUint32(40, true)
  assert.equal(bytes / view.getUint32(28, true), 2)
  assert.equal(bytes, file.length - 44)
  assert.ok(file.slice(44).every((b) => b === 0))
})

// The sheet that a person fills in

test('a sheet has every line, with the empty columns for a person', () => {
  const [line, alarm] = toSheet([saved([{ happened: '4 s strong, left: Bear behind. Left, close' }, { tested: 'simple alarms', ms_per_look: '' }])])
  assert.deepEqual(line, {
    trial: '1', clip: 'a.mp4', sound: '', starts: '3', expected: 'strong bear; seen from 1', tested: 'our AI', happened: '4 s strong, left: Bear behind. Left, close',
    ms_per_look: '200', note: '', right: '', right_alert_at: '', false_alarms: '', wrong_names: '', already_ringing: '', why: '',
  })
  assert.equal(alarm.tested, 'simple alarms')
})

test('"Nothing" needs no person: right only when nothing was expected', () => {
  const [missed, quiet] = toSheet([saved([{}, { trial: 45, expected: 'nothing' }])])
  assert.deepEqual([missed.right, missed.false_alarms], ['no', '0'])
  assert.deepEqual([quiet.right, quiet.false_alarms], ['yes', '0'])
})

test('a trial that did not run takes its line from the next table, and only that one', () => {
  const first = saved([{ happened: 'Did not run: no video' }, { trial: 2, happened: 'Nothing' }])
  assert.throws(() => toSheet([first]), /Trial 1.*did not run/)
  assert.deepEqual(toSheet([first, saved([{ happened: 'Nothing' }])]).map((l) => [l.trial, l.happened]), [['1', 'Nothing'], ['2', 'Nothing']])
  assert.equal(toSheet([first, saved([{ happened: 'Nothing', note: 'No sound' }])])[0].note, 'No sound. Did not run the first time, so it ran again')
  assert.throws(() => toSheet([first, saved([{ happened: 'Nothing' }, { trial: 2, happened: '4 s strong, left: Bear behind. Left, close' }])]), /Trial 2.*already ran/)
  assert.throws(() => toSheet([first, saved([{ happened: 'Nothing', starts: 4 }])]), /Trial 1.*another plan/)
  assert.throws(() => toSheet([first, saved([{ trial: 3 }])]), /Trial 3.*first table/)
})

test('a first table with a trial twice is refused', () => {
  assert.throws(() => toSheet([saved([{}, {}])]), /twice/)
})

test('the run without sound leaves out the simple alarms', () => {
  const sheet = toSheet([saved([{ sound: 'silence.wav' }, { sound: 'silence.wav', tested: 'simple alarms' }])])
  assert.deepEqual(sheet.map((l) => l.tested), ['our AI'])
})

test('a table that is not from the trial runner is refused', () => {
  assert.throws(() => toSheet(['trial,clip\n1,a.mp4']), /column.*"sound"/)
})

// What a person can get wrong

test('takes a sheet that follows the plan', () => {
  assert.equal(readScores(scored({})).length, 1)
  // From the plan: 5 seconds after, half a second early, and as early as "seen from".
  for (const [at, expected] of [[8, 'strong bear'], [2.5, 'strong bear'], [1, 'strong bear; seen from 1']] as const)
    readScores(scored({ expected, happened: `${at} s strong, left: Bear behind. Left, close`, right_alert_at: at }))
})

test('says which score breaks the plan, and why', () => {
  const wrong: [Row, RegExp][] = [
    [{ right: '' }, /Trial 1, our AI.*"right".*yes or no/],
    [{ right: 'a: yes, b: no' }, /"right".*yes or no/],
    [{ right_alert_at: '' }, /right_alert_at/],
    [{ right_alert_at: 4.2 }, /no right alert at 4.2 s/],
    [{ happened: '8.2 s strong, left: Bear behind. Left, close', right_alert_at: 8.2 }, /no right alert.*between 1 and 8 s/],
    [{ expected: 'strong bear', happened: '2.4 s strong, left: Bear behind. Left, close', right_alert_at: 2.4 }, /between 2.5 and 8 s/],
    [{ right: 'no', happened: '9 s strong, left: Bear behind. Left, close' }, /right_alert_at.*empty/],
    [{ right: 'no', right_alert_at: '' }, /it is right.*4 s/],
    [{ happened: '4 s strong, left: Bear behind. Left, close | 7 s strong, left: Animal behind. Left, close', right_alert_at: 7 }, /first right alert.*4 s/],
    [{ false_alarms: '' }, /false_alarms/],
    [{ false_alarms: 2 }, /false_alarms.*from 0 to 0/],
    [{ false_alarms: 0.5 }, /false_alarms/],
    [{ false_alarms: -1 }, /false_alarms/],
    [{ false_alarms: 1 }, /false_alarms.*from 0 to 0/],
    [{ wrong_names: '' }, /"wrong_names".*from 0 to 1/],
    [{ wrong_names: 2 }, /"wrong_names"/],
    [{ wrong_names: 1 }, /"wrong_names" must be 0/],
    [{ happened: '4 s strong, left: Animal behind. Left, close' }, /"wrong_names".*empty/],
    [{ happened: '4 s gentle, left: New person behind. Left, far', expected: 'one gentle person' }, /"wrong_names".*empty/],
    [{ tested: 'simple alarms' }, /"wrong_names".*empty/],
    [{ tested: 'someone' }, /"tested"/],
    [{ already_ringing: 'yes' }, /already_ringing/],
    [{ already_ringing: 'yes', right: 'no', right_alert_at: '', happened: '9 s strong, left: Bear behind. Left, close' }, /already_ringing.*before 3 s/],
    [{ expected: 'nothing', right_alert_at: '' }, /nothing was expected/],
    [{ expected: 'a bear' }, /"expected"/],
    [{ expected: 'nothing', right: 'no', right_alert_at: '', false_alarms: 1, wrong_names: 0 }, /"wrong_names" must be 1/],
    [{ expected: 'nothing', right: 'no', right_alert_at: '', happened: '2 s strong, left: Bear behind. Left, close', false_alarms: 1, wrong_names: 1, already_ringing: 'yes' }, /already_ringing.*expects something/],
    [{ trial: 'x' }, /"x".*1 to 68/],
    [{ trial: 69 }, /"69".*1 to 68/],
  ]
  for (const [row, says] of wrong) assert.throws(() => readScores(scored(row)), says, JSON.stringify(row))
  assert.throws(() => readScores(scored({}, {})), /Trial 1, our AI.*twice/)
})

/** Alerts as the runner writes them, from "4 gentle Bear behind". */
const told = (...alerts: string[]) => alerts.map((a) => a.replace(/^(\S+) (\S+) (.*)$/, '$1 s $2, left: $3. Left')).join(' | ')

test('what counts as right follows the table of the plan', () => {
  const takes = (expected: string, happened: string, more: Row = {}) => {
    try { return readScores(scored({ expected, happened, wrong_names: /Monkey|Bear/.test(happened) ? 0 : '', ...more })).length === 1 } catch { return false }
  }
  const right: [string, string][] = [
    ['strong bear', told('3 gentle Bear behind', '4 strong Bear behind')], ['strong bear', told('4 strong Animal behind')],
    ['gentle bear', told('4 gentle Bear behind')], ['gentle bear', told('4 gentle Animal behind')], ['strong animal', told('4 strong Animal behind')],
    ['one gentle person', told('4 gentle New person behind')], ['gentle second person', told('1 gentle New person behind', '4 gentle New person behind')],
    ['gentle group', told('4 gentle New people behind')], ['gentle group', told('4 gentle New person behind', '7 gentle New person behind')],
    ['strong call', told('4 strong Call for help')], ['strong call', told('2 strong Bear behind', '4 strong Call for help')],
    ['gentle something nearby', told('4 gentle Something nearby')], ['gentle something nearby', told('4 gentle Bear behind')],
  ]
  for (const [expected, happened] of right) assert.ok(takes(expected, happened), `${expected}: ${happened}`)
  const wrong: [string, string][] = [
    ['strong bear', told('4 gentle Bear behind')], ['strong bear', told('4 strong Call for help')], ['gentle bear', told('4 gentle Bear behind', '7 strong Bear behind')], ['gentle bear', told('4 strong Bear behind')],
    ['strong animal', told('4 strong Monkey behind')], ['one gentle person', told('4 gentle New person behind', '20 gentle New person behind')], ['one gentle person', told('4 gentle New people behind')],
    ['gentle second person', told('4 gentle New people behind')], ['gentle group', told('4 gentle Animal behind')],
    ['strong call', told('4 gentle Possible call for help')], ['strong call', told('4 strong Animal behind')], ['gentle something nearby', told('4 gentle New person behind')],
  ]
  for (const [expected, happened] of wrong) for (const n of ['', 0, 1]) assert.ok(!takes(expected, happened, { wrong_names: n }), `${expected}: ${happened}`)
  // A wrong name, also when the right one follows.
  for (const n of [0, 1]) assert.ok(!takes('strong bear', told('2.6 strong Monkey behind', '4 strong Bear behind'), { wrong_names: n }))
  assert.ok(takes('strong bear', told('2.6 strong Monkey behind', '4 strong Bear behind'), { right: 'no', right_alert_at: '', wrong_names: 1, false_alarms: 1 }))
})

test('the simple alarms are scored more kindly, and a right one can not be called wrong', () => {
  const alarm = (expected: string, happened: string, more: Row = {}) => () => readScores(scored({ tested: 'simple alarms', expected, happened, wrong_names: '', ...more }))
  for (const expected of ['strong bear', 'gentle bear', 'one gentle person', 'gentle second person', 'gentle group', 'gentle something nearby'])
    for (const level of ['strong', 'gentle']) {
      alarm(expected, told(`4 ${level} Animal behind`))()
      assert.throws(alarm(expected, told(`4 ${level} Animal behind`), { right: 'no', right_alert_at: '', false_alarms: 1 }), /it is right/)
    }
  alarm('strong call', told('4 strong Call for help'))()
  assert.throws(alarm('strong call', told('4 strong Animal behind')))
})

test('only a person can say if the second notice was for the second person, or if the hidden animal was that one', () => {
  for (const [expected, happened, wrong_names] of [['gentle second person', told('4 gentle New person behind'), ''], ['gentle something nearby', told('4 gentle Bear behind'), 1], ['gentle group', told('4 gentle New person behind'), '']] as const)
    assert.equal(readScores(scored({ expected, happened, wrong_names, false_alarms: wrong_names || 0, right: 'no', right_alert_at: '' }))[0].right, false)
})

test('a wrong name and a second notice for the same person are always false alarms', () => {
  const quiet = { expected: 'nothing', right: 'no', right_alert_at: '', happened: told('2 gentle Monkey behind', '15 gentle Monkey behind'), wrong_names: 1 }
  assert.throws(() => readScores(scored({ ...quiet, false_alarms: 1 })), /"false_alarms".*from 2 to 2/)
  assert.equal(readScores(scored({ ...quiet, false_alarms: 2 }))[0].falseAlarms, 2)
  const call = { trial: 31, expected: 'strong call', happened: told('1 gentle Monkey behind', '4 strong Call for help'), right: 'no', right_alert_at: '', wrong_names: 1 }
  assert.throws(() => readScores(scored({ ...call, false_alarms: 0 })), /"false_alarms".*from 1 to 1/)
  assert.throws(() => readScores(scored({ ...call, right: 'yes', right_alert_at: 4, false_alarms: 1 })), /a wrong name makes the trial wrong/)
  const twice = { trial: 25, expected: 'one gentle person', happened: told('4 gentle New person behind', '20 gentle New person behind'), right: 'no', right_alert_at: '', wrong_names: '' }
  assert.throws(() => readScores(scored({ ...twice, false_alarms: 0 })), /"false_alarms".*from 1 to 2/)
  assert.equal(readScores(scored({ ...twice, false_alarms: 1 }))[0].falseAlarms, 1)
})

test('"no" and empty are the same under already_ringing', () => {
  assert.deepEqual(agree(scored({ already_ringing: 'no' }), scored({})).differ, [])
})

test('says every mistake in a sheet at once', () => {
  assert.throws(() => readScores(scored({ right: '' }, { trial: 2, false_alarms: '' })), /Trial 1.*\nTrial 2/)
})

test('text without a column is refused, not dropped', () => {
  assert.throws(() => readScores(scored({ why: 'dark' }).replace(',dark', ',dark, shade')), /Line 2.*more cells/)
})

test('the response time is from the start, and never below 0', () => {
  const at = (s: number) => readScores(scored({ happened: `${s} s strong, left: Bear behind. Left, close`, right_alert_at: s }))[0].response
  assert.equal(at(1), 0)
  assert.equal(at(5), 2)
})

test('an alarm that was already ringing is not right', () => {
  const [line] = readScores(scored({ tested: 'simple alarms', happened: '0.4 s strong, left: Animal behind. Left, close', right: 'no', right_alert_at: '', false_alarms: 1, wrong_names: '', already_ringing: 'yes' }))
  assert.equal(line.ringing, true)
})

// Two people

/** Right by one person, and not by the other: only a person can tell which. */
const second: Row = { trial: 28, expected: 'gentle second person', happened: '4 s gentle, left: New person behind. Left, far', wrong_names: '' }

test('two people who agree give one sheet, also when a spreadsheet writes it differently', () => {
  const { sheet, differ } = agree(scored({}), scored({ right: 'Yes ', right_alert_at: '4.0' }))
  assert.deepEqual(differ, [])
  assert.equal(readScores(toCsv(sheet)).length, 1)
})

test('where they differ, both answers stay for the third person, and it does not count yet', () => {
  const { sheet, differ } = agree(scored({ ...second, why: 'dark' }), scored({ ...second, right: 'no', right_alert_at: '', why: 'shade' }))
  assert.deepEqual(differ, ['Trial 28, our AI: right (a: yes, b: no), right_alert_at (a: 4, b: empty)'])
  assert.equal(sheet[0].why, 'dark / shade')
  assert.throws(() => readScores(toCsv(sheet)), /yes or no/)
})

test('a sheet with a mistake goes back to its own person first', () => {
  assert.throws(() => agree(scored({}), scored({ right: '' })), /Sheet b\nTrial 1/)
  assert.throws(() => agree(scored({ false_alarms: '' }), scored({})), /Sheet a\nTrial 1/)
})

test('two sheets of different runs are not compared', () => {
  assert.throws(() => agree(scored({}), scored({ ms_per_look: 300 })), /Trial 1, our AI.*"ms_per_look"/)
  assert.throws(() => agree(scored({}), scored({}, { trial: 2 })), /same lines/)
})

// The totals. All 68 trials, with answers worked out by hand below

/** Our AI misses 3 far animals, 1 person, 6 calls and both hidden animals, and has one false alarm in the quiet part. */
const MISSED = ['2', '4', '6', '24', '31', '32', '33', '34', '35', '36', '63', '64']
const nameOf = (expected: string) => /(?:strong|gentle) ([a-z ]+)/.exec(expected)![1]
function scoreOf(t: (typeof planned)[number], tested: string): Line {
  const empty = { ...t, starts: String(t.starts), tested, ms_per_look: tested === 'our AI' ? '200' : '', note: '', right_alert_at: '', false_alarms: '0', wrong_names: '', already_ringing: '', why: '' }
  const quiet = t.expected === 'nothing', call = t.expected === 'strong call'
  if (tested === 'simple alarms') {
    // They ring from the start in 1 to 30, so only the calls are right. They also ring in 10 quiet trials.
    if (quiet) return Number(t.trial) < 55 ? { ...empty, happened: '1 s strong, both sides: Animal behind. Close', right: 'no', false_alarms: '1' } : { ...empty, happened: 'Nothing', right: 'yes' }
    if (call) return { ...empty, happened: '4 s strong, left: Call for help. Left. Nobody seen yet', right: 'yes', right_alert_at: '4' }
    return { ...empty, happened: '0.4 s strong, left: Animal behind. Left, close', right: 'no', false_alarms: '1', already_ringing: 'yes' }
  }
  if (t.trial === '45') return { ...empty, happened: '2 s gentle, left: Monkey behind. Left, far', right: 'no', false_alarms: '1', wrong_names: '1', why: 'a branch that moves' }
  if (quiet) return { ...empty, happened: 'Nothing', right: 'yes' }
  if (t.trial === '31') return { ...empty, happened: '4 s gentle, left: Possible call for help. Left. Nobody seen yet', right: 'no' }
  if (MISSED.includes(t.trial)) return { ...empty, happened: 'Nothing', right: 'no' }
  const animal = Number(t.trial) <= 20, what = nameOf(t.expected), named = animal && what !== 'animal'
  const says = call ? 'Call for help' : animal ? `${what[0].toUpperCase()}${what.slice(1)} behind` : 'New person behind'
  // The first of all comes before the start, which counts as 0 seconds.
  const at = t.trial === '1' ? '2' : call ? '3.8' : '4.2'
  return { ...empty, happened: `${at} s ${/strong|gentle/.exec(t.expected)![0]}, left: ${says}. Left`, right: 'yes', right_alert_at: at, wrong_names: named ? '0' : '' }
}
const mainRun = () => planned.flatMap((t) => [scoreOf(t, 'our AI'), scoreOf(t, 'simple alarms')])
const visionRun = () => visionPlan(planned).map((t) => {
  const line = scoreOf({ ...t, sound: 'silence.wav' }, 'our AI')
  return t.expected === 'strong call' ? { ...line, happened: 'Nothing', right: 'no', right_alert_at: '', wrong_names: '' } : line
})
const read = (lines: Line[]) => readScores(toCsv(lines))

test('counts each part, for our AI and the simple alarms', () => {
  const report = count(planned, read(mainRun()))
  // Middle times: 11 of the 17 animals are named near ones or the two others. All but trial 1 take 1.2 s, all calls 0.8 s.
  for (const line of [
    '| A. Animals | 17 of 20 | 0 | 1.2 s | 0 of 20 | 20 | - |',
    '| B. People | 9 of 10 | 0 | 1.2 s | 0 of 10 | 10 | - |',
    '| C. Calls for help | 8 of 14 | 0 | 0.8 s | 14 of 14 | 0 | 1 s |',
    '| D. Quiet | 17 of 18 | 1 | - | 8 of 18 | 10 | - |',
    '| E. Two things at once | 4 of 6 | 0 | 0.8 s | 3 of 6 | 3 | 1 s |',
    '| **All** | **55 of 68** | **1** | **1.2 s** | **25 of 68** | **43** | **1 s** |',
  ]) assert.ok(report.includes(line), `${line}\n\n${report}`)
})

test('puts every target next to its result, and says met or missed', () => {
  const report = count(planned, read(mainRun()))
  for (const line of [
    '| Right, all trials | 75% or more | 55 of 68 (81%) | Met |',
    '| Right, in each part | Half or more | All five | Met |',
    '| Quiet trials with a false alarm | 1 in 9 at most | 1 of 18 | Met |',
    '| Response time | Half within 2 seconds | 38 of 38 | Met |',
    '| Names | 9 of 10 right | 15 of 16 (94%) | Met |',
    '| Against the simple alarms | More right, and fewer quiet trials with a false alarm | 55 against 25 right, 1 against 10 | Met |',
  ]) assert.ok(report.includes(line), `${line}\n\n${report}`)
})

/** Changes the scores of our AI in some trials to a plain miss. */
const missing = (trials: number[]) => mainRun().map((l) => l.tested === 'our AI' && trials.includes(Number(l.trial))
  ? l.expected === 'nothing' ? { ...l, happened: '2 s gentle, left: Animal behind. Left, far', right: 'no', false_alarms: '1', wrong_names: '' }
    : { ...l, happened: 'Nothing', right: 'no', right_alert_at: '', wrong_names: '' } : l)

test('a missed target is reported as missed, exactly at its line', () => {
  const met = (report: string, what: string) => new RegExp(`\\| ${what} \\|.*\\| (Met|Missed) \\|`).exec(report)![1]
  // 55 right now. 51 is the target, 50 is not.
  assert.equal(met(count(planned, read(missing([21, 22, 23, 25]))), 'Right, all trials'), 'Met')
  assert.equal(met(count(planned, read(missing([21, 22, 23, 25, 26]))), 'Right, all trials'), 'Missed')
  // Calls: 8 of 14 now, and 7 is half.
  assert.equal(met(count(planned, read(missing([37]))), 'Right, in each part'), 'Met')
  const weak = count(planned, read(missing([37, 38])))
  assert.equal(met(weak, 'Right, in each part'), 'Missed')
  assert.match(weak, /Less than half: C/)
  // One quiet trial has a false alarm now. 2 of 18 is allowed.
  assert.equal(met(count(planned, read(missing([46]))), 'Quiet trials with a false alarm'), 'Met')
  assert.equal(met(count(planned, read(missing([46, 47]))), 'Quiet trials with a false alarm'), 'Missed')
})

test('beating the simple alarms needs both: more right, and fewer quiet trials with a false alarm', () => {
  const against = (report: string) => /\| Against the simple alarms .*\| (\d+ against \d+ right, \d+ against \d+) \| (\w+) \|/.exec(report)!.slice(1)
  const calm = mainRun().map((l) => l.tested === 'simple alarms' && l.expected === 'nothing' && l.trial !== '50' ? { ...l, happened: 'Nothing', right: 'yes', false_alarms: '0' } : l)
  assert.deepEqual(against(count(planned, read(calm))), ['55 against 34 right, 1 against 1', 'Missed'])
  const right = planned.filter((t) => t.expected !== 'nothing' && !MISSED.includes(t.trial)).slice(0, 30).map((t) => Number(t.trial))
  assert.deepEqual(against(count(planned, read(missing(right)))), ['25 against 25 right, 1 against 10', 'Missed'])
})

test('a right trial can have a false alarm, and that is a mistake too. A possible call before a right one is not counted apart', () => {
  const lines = mainRun().map((l) => l.tested === 'our AI' && l.trial === '37'
    ? { ...l, happened: '2.6 s gentle, left: Possible call for help. Left | 3.8 s strong, left: Call for help. Left', false_alarms: '1' } : l)
  const report = count(planned, read(lines))
  assert.match(report, /\n\| 37 \| strong call \|/)
  assert.match(report, /only a "Possible call for help": our AI 1,/)
})

test('no right alert and no name at all is a missed target, not a crash', () => {
  const report = count(planned, read(missing(planned.filter((t) => t.expected !== 'nothing' || t.trial === '45').map((t) => Number(t.trial)))))
  assert.match(report, /\| Response time \|.*\| 0 of 0 \| Missed \|/)
  assert.match(report, /\| Names \|.*\| 0 of 0 \| Missed \|/)
})

test('a slow answer counts against the response time', () => {
  // 38 right alerts. With 20 of them at 3 s after the start, less than half is within 2 seconds.
  let left = 20
  const slow = mainRun().map((l) => l.tested === 'our AI' && l.right_alert_at && left-- > 0 ? { ...l, happened: l.happened.replace(/^[\d.]+/, '6'), right_alert_at: '6' } : l)
  assert.match(count(planned, read(slow)), /\| Response time \|.*\| 18 of 38 \| Missed \|/)
})

test('says what the plan asks to say apart', () => {
  const report = count(planned, read(mainRun()))
  assert.match(report, /only a "Possible call for help": our AI 1, simple alarms 0/)
  assert.match(report, /already ringing: our AI 0, simple alarms 33/)
  assert.match(report, /Trials 28 and 29.*simple alarms 0 of 2 right, 2 already ringing/)
  assert.match(report, /Names it gave: 15 right, 1 wrong. In 2 trials it only said "animal"/)
  assert.match(report, /38 clips and 30 sounds/)
  assert.match(report, /200 ms/)
})

test('lists every mistake of our AI with its cause', () => {
  const report = count(planned, read(mainRun()))
  assert.ok(report.includes('| 45 | nothing | 2 s gentle, left: Monkey behind. Left, far | a branch that moves |'), report)
  assert.ok(report.includes('| 2 | gentle bear | Nothing | ? |'))
  assert.equal(report.split('\n').filter((l) => /^\| \d+ \|/.test(l)).length, 13)
})

test('trials that were taken out of the plan are named, and fewer than 60 is said', () => {
  const without = (...gone: string[]) => count(planned.filter((t) => !gone.includes(t.trial)), read(mainRun().filter((l) => !gone.includes(l.trial))))
  assert.match(without('17', '18'), /66 trials.*Taken out before the first run: 17, 18/)
  assert.doesNotMatch(without('17', '18'), /at least 60/)
  assert.match(without('1', '2', '3', '4', '5', '6', '7', '8', '9'), /at least 60/)
})

test('a line that is lost or changed is not the same as a trial that was taken out', () => {
  assert.throws(() => count(planned, read(mainRun().filter((l) => l.trial !== '45'))), /Trial 45.*not in the sheet/)
  assert.throws(() => count(planned.filter((t) => t.trial !== '45'), read(mainRun())), /Trial 45.*not in the plan/)
  assert.throws(() => count(planned, read(mainRun().map((l) => (l.trial === '9' ? { ...l, starts: '2.9' } : l)))), /Trial 9.*"starts"/)
  assert.throws(() => count(planned, read(mainRun()), read(visionRun().map((l) => (l.trial === '9' ? { ...l, starts: '2.9' } : l)))), /Trial 9.*"starts"/)
})

test('an alert in a quiet trial that nobody calls false is still said', () => {
  const report = count(planned, read(mainRun().map((l) => (l.trial === '45' ? { ...l, happened: '2 s gentle, left: Animal behind. Left, far', false_alarms: '0', wrong_names: '' } : l))))
  assert.match(report, /Quiet trials with an alert that was for something real, so not counted as false: our AI 1, simple alarms 1/)
  assert.doesNotMatch(count(planned, read(mainRun())), /something real/)
})

test('two different wrong names in one trial are two', () => {
  const two = mainRun().map((l) => (l.tested === 'our AI' && l.trial === '45' ? { ...l, happened: told('2 gentle Monkey behind', '9 gentle Deer behind', '20 strong Deer behind'), false_alarms: '3', wrong_names: '2' } : l))
  assert.match(count(planned, read(two)), /\| Names \|.*\| 15 of 17 \(88%\) \| Missed \|/)
})

test('a call that came too late is not "only a possible call"', () => {
  const late = mainRun().map((l) => (l.tested === 'our AI' && l.trial === '31' ? { ...l, happened: told('4 gentle Possible call for help', '9 strong Call for help') } : l))
  assert.match(count(planned, read(late)), /only a "Possible call for help": our AI 0,/)
})

test('notes of the runner, such as a trial that ran again, are in the report', () => {
  const noted = mainRun().map((l) => ({ ...l, note: l.trial === '3' ? "It can't name animals yet. Did not run the first time, so it ran again" : "It can't name animals yet" }))
  const report = count(planned, read(noted))
  assert.match(report, /- It can't name animals yet: all 68 trials/)
  assert.match(report, /- Did not run the first time, so it ran again: 3\n/)
})

test('a trial that ran again in the run without sound is said too', () => {
  const again = visionRun().map((l) => (l.trial === '9' ? { ...l, note: 'Did not run the first time, so it ran again' } : l))
  assert.match(count(planned, read(mainRun()), read(again)), /Did not run the first time, so it ran again: 9\n/)
})

test('a line break in a cause does not break the table', () => {
  assert.ok(count(planned, read(mainRun().map((l) => (l.trial === '2' ? { ...l, why: 'dark\nand far' } : l)))).includes('| dark and far |'))
})

test('a trial needs both our AI and the simple alarms', () => {
  assert.throws(() => count(planned, read(mainRun().slice(1))), /Trial 1, our AI.*not in the sheet/)
})

test('the three versions are compared on the 58 trials only', () => {
  const report = count(planned, read(mainRun()), read(visionRun()))
  // Our AI: 55 right, less the 10 trials without a clip, all right. Vision only loses its 11 right calls: 8 in part C, 3 in part E.
  // The simple alarms: 25 right, less 57 to 62. They have 43 false alarms, less the 4 of 51 to 54.
  for (const line of ['| Simple alarms | 19 of 58 | 39 |', '| Our AI, vision only | 34 of 58 | 1 |', '| Our AI, vision and sound | 45 of 58 | 1 |'])
    assert.ok(report.includes(line), `${line}\n\n${report}`)
})

test('the two runs can not be mixed up', () => {
  assert.throws(() => count(planned, read(visionRun())), /without sound/)
  assert.throws(() => count(planned, read(mainRun()), read(mainRun())), /silence\.wav/)
  assert.throws(() => count(planned, read(mainRun()), read(visionRun().slice(1))), /Trial 1, our AI.*not in the sheet/)
})
