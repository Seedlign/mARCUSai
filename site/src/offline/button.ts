import { bytes, missing, openOffline, save } from './offline'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!
const box = $('#keep'), button = $<HTMLButtonElement>('#keep-all'), says = $('#keep-says'), bar = $<HTMLProgressElement>('#keep-progress')

let saving = false
/** Another version of the site took over while this page was open. */
let replaced = false

/** Shows what is saved. The AI also gets saved when someone uses it, so look again after a video. */
export async function checkSaved() {
  if (saving || !(await opened)) return
  const files = await missing().catch((e) => void console.error(e))
  if (saving) return
  // For example when the browser's storage was cleared. After a reload it works again.
  if (files === undefined) return void (box.hidden = true)
  if (!files) {
    // Right after a new version came out, this page can be ahead of the worker. It says nothing until that one is ready.
    box.hidden = !replaced
    return show('A new version of this site is ready. Reload the page to use it.')
  }
  const size = bytes(files)
  box.hidden = false
  button.textContent = `Save for use without internet (${Math.ceil(size / 1e6)} MB)`
  show(size ? '' : 'Saved on this device. It works without internet.', !!size)
}

function show(words: string, canSave = false) {
  // The button goes away, so someone who uses the keyboard would lose their place.
  if (!canSave && document.activeElement === button) says.focus()
  button.hidden = !canSave
  if (says.textContent !== words) says.textContent = words
}

button.onclick = async () => {
  if (saving) return
  saving = true
  says.textContent = 'Saving. You can go on using the site.'
  bar.value = 0
  bar.hidden = false
  let failed = false
  try {
    await save((await missing()) ?? {}, (part) => { bar.value = part })
  } catch (e) {
    console.error(e)
    failed = true
  }
  saving = false
  bar.hidden = true
  await checkSaved()
  if (failed && !button.hidden) says.textContent = 'Not everything could be saved. Check the internet connection and the free space, then try again.'
}

const opened = openOffline()
checkSaved()
navigator.serviceWorker?.addEventListener('controllerchange', () => {
  replaced = true
  checkSaved()
})
