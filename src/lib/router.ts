// The website's addresses. Every page has its own, so refresh, Back, bookmarks and
// shared links all work. Links are ordinary <a href="/faq">: App opens them in place.
import { useSyncExternalStore } from 'react'

/** Pages with one address. */
export const PAGE_PATHS = {
  home: '/',
  'all-services': '/services',
  credentials: '/memberships',
  blog: '/blog',
  reviews: '/reviews',
  faq: '/faq',
  resources: '/legal-portals',
  news: '/news',
  certificates: '/certificate-gallery',
  articles: '/articles',
  'case-law': '/case-law',
  'e-library': '/e-library',
  directory: '/lawyers',
  'lawyer-login': '/login',
  'lawyer-register': '/register',
  dashboard: '/dashboard',
  privacy: '/privacy-policy',
  terms: '/terms-of-service',
  disclaimer: '/disclaimer',
  admin: '/admin',
} as const
export type PageKey = keyof typeof PAGE_PATHS

/** Lists whose items open at /<list>/<slug>. */
const DETAIL_PAGES = { services: 'service', blog: 'post', lawyers: 'directory', articles: 'articles', 'case-law': 'case-law', 'e-library': 'e-library' } as const

export type Route = { page: PageKey | 'service' | 'post' | 'not-found'; slug: string | null }

export function parseRoute(pathname: string): Route {
  const path = pathname.replace(/\/+$/, '') || '/'
  const page = (Object.keys(PAGE_PATHS) as PageKey[]).find(k => PAGE_PATHS[k] === path)
  if (page) return { page, slug: null }
  const m = path.match(/^\/([a-z-]+)\/([a-z0-9-]+)$/)
  const detail = m && DETAIL_PAGES[m[1] as keyof typeof DETAIL_PAGES]
  return detail ? { page: detail, slug: m[2] } : { page: 'not-found', slug: null }
}

const CHANGED = 'ra-navigate'

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange)
  window.addEventListener(CHANGED, onChange)
  return () => { window.removeEventListener('popstate', onChange); window.removeEventListener(CHANGED, onChange) }
}
/** The current path; re-renders on Back, Forward and navigate(). */
export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname)

/** Scrolls to a homepage section, waiting for the homepage to render when coming from another page. */
export function scrollToSection(id: string, tries = 20) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth' })
  else if (tries > 0) setTimeout(() => scrollToSection(id, tries - 1), 50)
}

/** Opens an address of this website without reloading it. */
export function navigate(to: string, { replace = false } = {}) {
  const url = new URL(to, window.location.origin)
  const next = url.pathname + url.search + url.hash
  const { pathname, search, hash } = window.location
  const samePage = url.pathname === pathname
  // Opening the address you are already on adds nothing to the history.
  if (replace || next === pathname + search + hash) window.history.replaceState({}, '', next)
  else window.history.pushState({}, '', next)
  window.dispatchEvent(new Event(CHANGED))
  if (url.pathname === '/' && url.hash) scrollToSection(url.hash.slice(1))
  else window.scrollTo({ top: 0, behavior: samePage ? 'smooth' : 'instant' })
}

/** Click handler for the whole page: links to our own pages open in place. Everything else is left to the browser. */
export function openOwnLinks(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = (e.target as Element | null)?.closest?.('a')
  if (!a || !a.getAttribute('href') || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
  const url = new URL(a.href, window.location.href)
  if (url.origin !== window.location.origin) return
  const { page } = parseRoute(url.pathname)
  // The admin panel opens and closes with a fresh start; files (PDFs, pictures) and unknown addresses are not pages.
  if (page === 'admin' || page === 'not-found' || window.location.pathname.startsWith('/admin')) return
  // A jump inside the open page (for example a footnote in an article).
  if (url.hash && url.pathname === window.location.pathname && url.pathname !== '/') return
  e.preventDefault()
  navigate(url.pathname + url.search + url.hash)
}
