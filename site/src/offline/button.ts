import { bytes, missing, openOffline, save } from './offline'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!
const box = $('#keep'), button = $<HTMLButtonElement>('#keep-all'), says = $('#keep-says'), bar = $<HTMLProgressElement>('#keep-progress')

let saving = false

/** Shows what is saved. The AI also gets saved when someone uses it, so look again after a video. */
export async function checkSaved() {
  if (saving || !(await opened)) return
  const size = bytes(await missing())
  box.hidden = false
  // The button goes away, so someone who uses the keyboard would lose their place.
  if (!size && document.activeElement === button) says.focus()
  button.hidden = !size
  button.textContent = `Save for use without internet (${Math.ceil(size / 1e6)} MB)`
  says.textContent = size ? '' : 'Saved on this device. It works without internet.'
}

button.onclick = async () => {
  if (saving) return
  saving = true
  says.textContent = 'Saving. You can go on using the site.'
  bar.value = 0
  bar.hidden = false
  let failed = false
  try {
    await save(await missing(), (part) => { bar.value = part })
  } catch (e) {
    console.error(e)
    failed = true
  }
  saving = false
  bar.hidden = true
  await checkSaved()
  if (failed) says.textContent = 'Not everything could be saved. Check the internet connection and the free space, then try again.'
}

const opened = openOffline()
checkSaved()
