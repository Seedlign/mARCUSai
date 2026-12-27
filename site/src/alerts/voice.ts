/** One thing to say. */
export interface Line {
  words: string
  /** What it is about. A newer line about the same replaces it. */
  about: string
  /** What this also replaces, because it says the same less well. */
  instead: string[]
  /** Doesn't wait for the last words to end. */
  urgent: boolean
  /** Still true after a while. The others say where something was, and the hiker walks on. */
  lasting: boolean
}

/** No start after this long means that the browser won't say it. On our laptop it took up to 1.6 seconds. */
export const START_MS = 3000
/** Some browsers never tell that they are done. Saying the longest alert takes about 6 seconds. */
export const END_MS = 15000
/** After this long, a line that isn't lasting is too old to say. An urgent one gets longer, because another urgent one can cut it off. */
export const OLD_MS = 10000, OLD_URGENT_MS = 15000
/** A second try soon after the first can fail for the same reason. */
export const RETRY_MS = 500

/** `heard`: it was said at least in part. */
type Waiting = Line & { at: number; tries: number; heard: boolean }

/**
 * Says alerts out loud, one after the other. It keeps its own list, because the browser's list forgets
 * everything when something urgent goes first. What it can't say goes to `read`, so nothing gets lost
 * unless it is too old.
 */
export class Voice {
  private waiting: Waiting[] = []
  private now: Waiting | null = null
  /** The browser can lose what it is saying when nothing holds on to it. */
  private saying: SpeechSynthesisUtterance | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private voice: SpeechSynthesisVoice | undefined
  private broken = false
  private synth: SpeechSynthesis | undefined
  private read: (words: string) => void
  private changed: () => void

  /** `changed` is called when `state` may be different. Many browsers find their voices a moment after the page opens. */
  constructor(synth: SpeechSynthesis | undefined, read: (words: string) => void, changed: () => void) {
    this.synth = synth
    this.read = read
    this.changed = changed
    synth?.addEventListener('voiceschanged', () => {
      this.find()
      this.changed()
    })
    this.find()
  }

  get state(): 'ready' | 'none' | 'broken' {
    return !this.voice ? 'none' : this.broken ? 'broken' : 'ready'
  }

  /** Only voices that are on the device: they work without internet, and no words are sent to a server. */
  private find() {
    const english = this.synth?.getVoices().filter((v) => v.localService && /^en\b|^en_/i.test(v.lang)) ?? []
    this.voice = english.find((v) => v.default) ?? english[0]
    if (!this.voice) this.handOver()
  }

  say(line: Line) {
    if (this.state !== 'ready') return this.read(line.words)
    // A weaker one never takes the place of an urgent one that was not said yet.
    const replaces = (w: Line) => (w.about === line.about || line.instead.includes(w.about)) && (line.urgent || !w.urgent)
    this.waiting = this.waiting.filter((w) => !replaces(w))
    const next = { ...line, at: Date.now(), tries: 0, heard: false }
    if (!line.urgent) this.waiting.push(next)
    else {
      // What it cuts off comes back later, unless this is newer news about the same.
      if (this.now && !replaces(this.now)) this.waiting.unshift(this.now)
      this.waiting.unshift(next)
      this.quiet()
    }
    if (!this.now) this.next()
  }

  /** Forgets everything, and gives a voice that broke a new chance. */
  hush() {
    this.waiting = []
    this.quiet()
    if (!this.broken) return
    this.broken = false
    this.changed()
  }

  /** Stops talking. What was not said yet gets read instead. */
  handOver() {
    const left = [...(this.now ? [this.now] : []), ...this.waiting].filter((w) => this.fresh(w))
    this.waiting = []
    this.quiet()
    if (left.length) this.read(left.map((w) => w.words).join(' '))
  }

  /** Some phones only let a page talk later if it already did so during a tap. */
  unlock() {
    if (this.synth && !this.now) this.synth.speak(new SpeechSynthesisUtterance(''))
  }

  private fresh = (w: Waiting) => w.lasting || Date.now() - w.at < (w.urgent ? OLD_URGENT_MS : OLD_MS)

  private quiet() {
    clearTimeout(this.timer)
    this.now = this.saying = null
    this.synth?.cancel()
  }

  private next() {
    this.now = this.saying = null
    this.waiting = this.waiting.filter(this.fresh)
    // Alerts that nobody heard yet go before a repeat.
    const [line] = this.waiting.splice(Math.max(0, this.waiting.findIndex((w) => !w.heard)), 1)
    if (!line) return
    this.now = line
    const words = this.saying = new SpeechSynthesisUtterance(line.words)
    words.voice = this.voice!
    words.lang = this.voice!.lang
    // An older one can still answer after it was cut off.
    const mine = (then: () => void) => () => { if (this.saying === words) { clearTimeout(this.timer); then() } }
    words.onstart = mine(() => { line.heard = true; this.timer = setTimeout(mine(() => { this.quiet(); this.next() }), END_MS) })
    words.onend = mine(() => this.next())
    words.onerror = mine(() => this.failed(line))
    this.timer = setTimeout(mine(() => this.failed(line)), START_MS)
    this.synth!.speak(words)
  }

  private failed(line: Waiting) {
    this.quiet()
    if (line.tries++) {
      this.waiting.unshift(line)
      this.broken = true
      this.handOver()
      return this.changed()
    }
    this.now = line
    this.timer = setTimeout(() => { this.waiting.unshift(line); this.next() }, RETRY_MS)
  }
}
