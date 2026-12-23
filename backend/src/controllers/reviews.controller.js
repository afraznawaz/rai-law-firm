import supabase from '../config/supabase.js';
import { env } from '../config/env.js';
import { methodNotAllowed } from '../middleware/errors.js';
import { parseId } from '../lib/validate.js';
import { broadcast } from '../lib/live.js';

// /api/reviews (client testimonials) is now a CMS resource: see cms.controller.js.

// ── /api/google-reviews (was api/google-reviews.js) ─────────────────────────
export async function listGoogleReviews(req, res) {
  const { data, error } = await supabase.from('google_reviews').select('*').order('time', { ascending: false });
  if (error) throw error;
  const body = { reviews: data, place_id: env.googlePlaceId };
  // Sync settings and the last automatic sync are shown to admins only.
  if (req.user) Object.assign(body, { has_api_key: !!(env.googlePlacesApiKey && env.googlePlaceId), last_sync: lastSync });
  res.status(200).json(body);
}

// ── Sync from the Google Business Profile ───────────────────────────────────
// Google's Places API returns the place's rating and up to 5 reviews (newest
// first on the legacy API, "most relevant" on the new one). New reviews are
// added and edited ones updated; reviews deleted here stay deleted only until
// Google returns them again. Places API (New) is tried first because Google no
// longer enables the legacy API on new projects; the legacy API is the fallback.
let lastSync = null; // { at, ok, added, updated, returned, rating, total, error }

const reviewKey = (name, seconds) => `${name}_${seconds}`;

async function fetchPlacesNew() {
  const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(env.googlePlaceId)}`, {
    headers: { 'X-Goog-Api-Key': env.googlePlacesApiKey, 'X-Goog-FieldMask': 'rating,userRatingCount,reviews' },
    signal: AbortSignal.timeout(20000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error?.status || d.error?.message || `HTTP ${r.status}`);
  return {
    rating: d.rating, total: d.userRatingCount,
    reviews: (d.reviews || []).map((v) => {
      const seconds = Math.floor(new Date(v.publishTime).getTime() / 1000) || 0;
      const name = v.authorAttribution?.displayName || 'Google user';
      return {
        google_review_id: reviewKey(name, seconds), author_name: name, author_photo: v.authorAttribution?.photoUri || '',
        rating: v.rating, text: v.originalText?.text || v.text?.text || '', time: seconds,
        relative_time: v.relativePublishTimeDescription || '', profile_url: v.authorAttribution?.uri || '',
      };
    }),
  };
}

async function fetchPlacesLegacy() {
  const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(env.googlePlaceId)}&fields=rating,user_ratings_total,reviews&reviews_sort=newest&key=${encodeURIComponent(env.googlePlacesApiKey)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  const d = await r.json().catch(() => ({}));
  if (d.status !== 'OK') throw new Error(d.status || `HTTP ${r.status}`);
  return {
    rating: d.result?.rating, total: d.result?.user_ratings_total,
    reviews: (d.result?.reviews || []).map((v) => ({
      google_review_id: reviewKey(v.author_name, v.time), author_name: v.author_name, author_photo: v.profile_photo_url || '',
      rating: v.rating, text: v.text || '', time: v.time, relative_time: v.relative_time_description || '', profile_url: v.author_url || '',
    })),
  };
}

export async function syncGoogleReviewsNow() {
  if (!env.googlePlacesApiKey || !env.googlePlaceId) {
    const e = new Error('Google Places API key or Place ID not configured'); e.setup = true; throw e;
  }
  let place;
  try { place = await fetchPlacesNew(); } catch (eNew) {
    try { place = await fetchPlacesLegacy(); } catch (eOld) {
      lastSync = { at: new Date().toISOString(), ok: false, error: `Google refused the request (${eNew.message} / ${eOld.message})` };
      throw new Error(lastSync.error);
    }
  }
  const ids = place.reviews.map((v) => v.google_review_id);
  const { data: existing, error } = ids.length
    ? await supabase.from('google_reviews').select('google_review_id,text,rating').in('google_review_id', ids)
    : { data: [], error: null };
  if (error) throw error;
  const known = new Map((existing || []).map((r) => [r.google_review_id, r]));
  let added = 0; let updated = 0;
  for (const v of place.reviews) {
    const old = known.get(v.google_review_id);
    if (!old) {
      const { error: e } = await supabase.from('google_reviews').insert(v);
      if (!e) added++;
    } else if (old.text !== v.text || old.rating !== v.rating) {
      const { error: e } = await supabase.from('google_reviews')
        .update({ text: v.text, rating: v.rating, relative_time: v.relative_time, author_photo: v.author_photo })
        .eq('google_review_id', v.google_review_id);
      if (!e) updated++;
    } else {
      await supabase.from('google_reviews').update({ relative_time: v.relative_time }).eq('google_review_id', v.google_review_id);
    }
  }
  lastSync = { at: new Date().toISOString(), ok: true, added, updated, returned: place.reviews.length, rating: place.rating ?? null, total: place.total ?? null };
  if (added || updated) broadcast('google-reviews');
  return lastSync;
}

async function syncGoogleReviews(req, res) {
  try {
    const r = await syncGoogleReviewsNow();
    res.status(200).json({ success: true, total_from_google: r.returned, new_inserted: r.added, updated: r.updated, overall_rating: r.rating, total_ratings: r.total });
  } catch (e) {
    res.status(400).json({ error: e.message, setup_required: !!e.setup });
  }
}

// Automatic sync: shortly after start, then every 6 hours, while the key and
// Place ID are set. One request per run keeps it inside Google's free usage.
const AUTO_SYNC_MS = 6 * 60 * 60 * 1000;
export function startGoogleReviewsAutoSync() {
  if (!env.googlePlacesApiKey || !env.googlePlaceId) return;
  const run = () => syncGoogleReviewsNow()
    .then((r) => console.log(`[google-reviews] synced: ${r.added} new, ${r.updated} updated of ${r.returned}`))
    .catch((e) => console.warn(`[google-reviews] sync failed: ${e.message}`));
  setTimeout(run, 60 * 1000).unref();
  setInterval(run, AUTO_SYNC_MS).unref();
}

async function manualAddGoogleReview(req, res) {
  const { author_name, text, relative_time } = req.body;
  const rating = Number(req.body.rating);
  if (!author_name || String(author_name).trim().length > 120) return res.status(400).json({ error: 'Reviewer name is required (120 characters or fewer)' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be a whole number from 1 to 5' });
  if (!text || String(text).length > 3000) return res.status(400).json({ error: 'Review text is required (3000 characters or fewer)' });
  if (relative_time && String(relative_time).length > 60) return res.status(400).json({ error: 'Date label must be 60 characters or fewer' });
  const { data, error } = await supabase.from('google_reviews')
    .insert({ google_review_id: `manual_${Date.now()}`, author_name: String(author_name).trim(), rating, text: String(text).trim(), relative_time: relative_time || 'Recently', time: Math.floor(Date.now() / 1000) })
    .select().single();
  if (error) throw error;
  res.status(201).json(data);
}

// Both actions are admin-only (enforced in the routes file). "sync" used to be
// public, which let anyone spend the Google Places API quota.
export async function googleReviewsAction(req, res) {
  const { action } = req.body || {};
  if (action === 'sync') return syncGoogleReviews(req, res);
  if (action === 'manual_add') return manualAddGoogleReview(req, res);
  methodNotAllowed(req, res);
}

// DELETE /api/google-reviews { id } (admin): remove a synced or manually added review.
export async function deleteGoogleReview(req, res) {
  const id = parseId(req.body?.id ?? req.query.id);
  if (!id) return res.status(400).json({ error: 'A valid id is required' });
  const { data, error } = await supabase.from('google_reviews').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) return res.status(404).json({ error: 'Not found' });
  res.status(200).json({ ok: true });
}
