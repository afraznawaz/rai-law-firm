// Keeps tabs that stay open in step with the published website. After a new
// version goes live, an old tab would show new content with old page code.
import { useEffect } from 'react'

const CHECK_EVERY = 60_000
const entryScript = (doc: Document) => {
  const src = doc.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src')
  return src && src.startsWith('/assets/') ? src : null
}
const loaded = typeof document === 'undefined' ? null : entryScript(document)
let lastCheck = 0

// Never reload while someone is writing (contact form, comment, booking, chat).
const isWriting = () => Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('textarea, input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=search])'))
  .some(el => el.value.trim() !== '' && el.value !== el.defaultValue)

/** Reloads the page when a newer version of the website has been published. */
export async function reloadIfOutdated() {
  if (!loaded || window.location.pathname.startsWith('/admin') || Date.now() - lastCheck < CHECK_EVERY) return
  lastCheck = Date.now()
  try {
    const r = await fetch('/', { cache: 'no-store' })
    if (!r.ok) return
    const current = entryScript(new DOMParser().parseFromString(await r.text(), 'text/html'))
    if (current && current !== loaded && !isWriting()) window.location.reload()
  } catch { /* offline: try again later */ }
}

/** Checks when the tab is shown again and every few minutes. */
export function useLatestVersion() {
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === 'visible') reloadIfOutdated() }
    document.addEventListener('visibilitychange', onShow)
    const timer = setInterval(onShow, 5 * CHECK_EVERY)
    return () => { document.removeEventListener('visibilitychange', onShow); clearInterval(timer) }
  }, [])
}
