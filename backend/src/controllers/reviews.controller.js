import supabase from '../config/supabase.js';
import { env } from '../config/env.js';
import { requireAdmin as makeRequireAdmin } from '../middleware/auth.js';
import { methodNotAllowed } from '../middleware/errors.js';

// ── /api/reviews (was api/reviews.js) ───────────────────────────────────────
export async function listReviews(req, res) {
  const { data, error } = await supabase.from('reviews').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  res.status(200).json(data);
}

// ── /api/google-reviews (was api/google-reviews.js) ─────────────────────────
export async function listGoogleReviews(req, res) {
  const { data, error } = await supabase.from('google_reviews').select('*').order('time', { ascending: false });
  if (error) throw error;
  res.status(200).json({ reviews: data, place_id: env.googlePlaceId, has_api_key: !!env.googlePlacesApiKey });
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

const requireAdmin = makeRequireAdmin();

async function manualAddGoogleReview(req, res) {
  const { author_name, rating, text, relative_time } = req.body;
  const { data, error } = await supabase.from('google_reviews')
    .insert({ google_review_id: `manual_${Date.now()}`, author_name, rating, text, relative_time: relative_time || 'Recently', time: Math.floor(Date.now() / 1000) })
    .select().single();
  if (error) throw error;
  res.status(201).json(data);
}

export async function googleReviewsAction(req, res, next) {
  const { action } = req.body || {};
  // "sync" was public in the original function and stays public.
  if (action === 'sync') return syncGoogleReviews(req, res);
  if (action === 'manual_add') {
    return requireAdmin(req, res, (err) => (err ? next(err) : manualAddGoogleReview(req, res).catch(next)));
  }
  methodNotAllowed(req, res);
}
