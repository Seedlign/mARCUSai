/** Only voices that are on the device: they work without internet, and no words are sent to a server. */
let voice: SpeechSynthesisVoice | undefined
/** The browser can lose what it is saying when nothing holds on to it. */
let saying: SpeechSynthesisUtterance | undefined

const synth: SpeechSynthesis | undefined = window.speechSynthesis
let changed = () => {}

/** Tells when there is a voice, or none any more. Many browsers find theirs a moment after the page opens. */
export function findVoice(tell: () => void) {
  changed = tell
  const find = () => {
    const english = synth!.getVoices().filter((v) => v.localService && /^en\b|^en_/i.test(v.lang))
    voice = english.find((v) => v.default) ?? english[0]
    changed()
  }
  synth?.addEventListener('voiceschanged', find)
  if (synth) find()
}

export const canSpeak = () => !!voice

/**
 * Says it out loud. Something urgent doesn't wait for the last words to end.
 * False when it can't. If that only shows later, the voice counts as gone and `failed` is called.
 */
export function say(words: string, urgent: boolean, failed: () => void): boolean {
  // Browsers stay silent until the visitor has pressed something.
  if (!voice || navigator.userActivation?.hasBeenActive === false) return false
  if (urgent) hush()
  saying = Object.assign(new SpeechSynthesisUtterance(words), { voice, lang: voice.lang })
  saying.onerror = ({ error }) => {
    if (error === 'interrupted' || error === 'canceled') return
    voice = undefined
    changed()
    failed()
  }
  synth!.speak(saying)
  return true
}

export function hush() {
  synth?.cancel()
}
