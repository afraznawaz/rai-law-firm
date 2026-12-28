// Supabase Storage ("media" bucket) helpers for uploaded files.
import supabase from '../config/supabase.js';
import { env } from '../config/env.js';

const mediaBase = () => `${env.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/media/`;

/** The object path of a public "media" link, or null when the link is not ours. */
export function mediaKeyFromUrl(url) {
  const base = mediaBase();
  if (typeof url !== 'string' || !url.startsWith(base)) return null;
  const key = decodeURIComponent(url.slice(base.length).split(/[?#]/)[0]);
  return /^[a-z0-9_-]{1,40}\/[\w.-]{1,120}$/i.test(key) ? key : null;
}

/** Where the cover of an uploaded PDF is kept: next to it, with the same name ("a/b.pdf" has "a/b.jpg"). */
export const coverKeyFor = (key) => (key && /\.pdf$/i.test(key) ? key.replace(/\.pdf$/i, '.jpg') : null);

/** Deletes files that no item uses any more (best effort), freeing storage space. */
export function removeMedia(urls) {
  const keys = urls.map(mediaKeyFromUrl).flatMap((k) => [k, coverKeyFor(k)]).filter(Boolean);
  if (!keys.length) return;
  supabase.storage.from('media').remove(keys)
    .then(({ error }) => { if (error) console.warn('[storage] could not delete old files:', error.message); })
    .catch((e) => console.warn('[storage] could not delete old files:', e.message));
}
