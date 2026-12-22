import supabase from '../config/supabase.js';
import { env } from '../config/env.js';
import { methodNotAllowed } from '../middleware/errors.js';
import { parseId } from '../lib/validate.js';

// /api/reviews (client testimonials) is now a CMS resource: see cms.controller.js.

// ── /api/google-reviews (was api/google-reviews.js) ─────────────────────────
export async function listGoogleReviews(req, res) {
  const { data, error } = await supabase.from('google_reviews').select('*').order('time', { ascending: false });
  if (error) throw error;
  const body = { reviews: data, place_id: env.googlePlaceId };
  // Whether the server holds a Google API key is shown to admins only.
  if (req.user) body.has_api_key = !!env.googlePlacesApiKey;
  res.status(200).json(body);
}

async function syncGoogleReviews(req, res) {
  if (!env.googlePlacesApiKey || !env.googlePlaceId) {
    return res.status(400).json({ error: 'Google Places API key or Place ID not configured', setup_required: true });
  }
  const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(env.googlePlaceId)}&fields=name,rating,user_ratings_total,reviews&reviews_sort=newest&key=${encodeURIComponent(env.googlePlacesApiKey)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  const data = await response.json();
  if (data.status !== 'OK') return res.status(400).json({ error: `Google API error: ${data.status}` });
  const reviews = data.result?.reviews || [];
  let inserted = 0;
  for (const review of reviews) {
    const reviewId = `${review.author_name}_${review.time}`;
    const { data: existing } = await supabase.from('google_reviews').select('id').eq('google_review_id', reviewId).single();
    if (!existing) {
      await supabase.from('google_reviews').insert({
        google_review_id: reviewId, author_name: review.author_name, author_photo: review.profile_photo_url || '',
        rating: review.rating, text: review.text || '', time: review.time,
        relative_time: review.relative_time_description, profile_url: review.author_url || '',
      });
      inserted++;
    }
  }
  res.status(200).json({ success: true, total_from_google: reviews.length, new_inserted: inserted, overall_rating: data.result?.rating, total_ratings: data.result?.user_ratings_total });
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
