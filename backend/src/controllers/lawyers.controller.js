import supabase, { createAuthClient } from '../config/supabase.js';
import { methodNotAllowed } from '../middleware/errors.js';
import { check, LAWYER_STATUSES } from '../lib/validate.js';
import { getBearerToken } from '../middleware/auth.js';

// ── /api/lawyers (was api/lawyers.js) ───────────────────────────────────────
// Columns safe to show the public. CNIC, address, email, phone and WhatsApp
// are private and only returned to admins (?admin=1).
const PUBLIC_LAWYER_COLUMNS = [
  'id', 'name', 'full_name', 'specialization', 'practice_areas', 'experience', 'experience_years',
  'bio', 'city', 'bar_council', 'bar_number', 'fee_range', 'available_for_consultation',
  'profile_photo_url', 'linkedin', 'website', 'status', 'created_at',
].join(',');

export async function listLawyers(req, res) {
  // ?admin=… is admin-only (routes file).
  let query = supabase.from('lawyers').select(req.query.admin ? '*' : PUBLIC_LAWYER_COLUMNS);
  if (!req.query.admin) query = query.eq('status', 'approved');
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw error;
  res.status(200).json(data);
}

export async function createLawyer(req, res) {
  const { name, email, phone, bar_number, specialization, experience, bio } = req.body;
  const invalid = check(req.body, {
    name: { required: true, max: 100 }, email: { required: true, type: 'email' }, phone: { type: 'phone' },
    bar_number: { max: 50 }, specialization: { max: 300 }, experience: { max: 50 }, bio: { max: 3000 },
  });
  if (invalid) return res.status(400).json({ error: invalid });
  const { data, error } = await supabase.from('lawyers')
    .insert({ name, email, phone, bar_number, specialization, experience, bio, status: 'pending' })
    .select().single();
  if (error) throw error;
  res.status(201).json(data);
}

export async function updateLawyer(req, res) {
  const { id, status, name, email, phone, bar_number, specialization, experience, bio } = req.body;
  if (status !== undefined && !LAWYER_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const { data, error } = await supabase.from('lawyers')
    .update({ status, name, email, phone, bar_number, specialization, experience, bio })
    .eq('id', id).select().single();
  if (error) throw error;
  res.status(200).json(data);
}

export async function deleteLawyer(req, res) {
  const { error } = await supabase.from('lawyers').delete().eq('id', req.body.id);
  if (error) throw error;
  res.status(200).json({ ok: true });
}

// ── /api/lawyer-auth (was api/lawyer-auth.js) ───────────────────────────────
async function userFromToken(req) {
  const token = getBearerToken(req);
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error ? null : data?.user || null;
}

export async function lawyerAuthAction(req, res) {
  const {
    action, email, password,
    full_name, father_name, cnic, dob, gender, phone, whatsapp, city, address,
    bar_council, bar_reg_number, enrollment_date, experience_years,
    current_firm, designation, specialization, court_levels,
    law_degree, university, graduation_year, additional_qualifications, languages,
    bio, profile_photo_url, linkedin, website, fee_range, available_for_consultation,
  } = req.body;

  // Google sign-in: the browser already holds a Supabase session from Google
  // and sends its access token. Say who it is and whether a profile exists yet.
  if (action === 'google') {
    const user = await userFromToken(req);
    if (!user) return res.status(401).json({ error: 'Your Google sign-in has expired. Please try again.' });
    const { data: profile, error } = await supabase.from('lawyer_profiles').select('*').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return res.status(200).json({ user: { id: user.id, email: user.email }, profile: profile || null });
  }

  if (action === 'register') {
    // With a bearer token the lawyer signed in with Google: the profile is tied
    // to that account and no password is needed.
    const hasToken = !!getBearerToken(req);
    const googleUser = hasToken ? await userFromToken(req) : null;
    if (hasToken && !googleUser) return res.status(401).json({ error: 'Your Google sign-in has expired. Please sign in with Google again.' });
    const invalid = check(req.body, {
      email: googleUser ? { type: 'email' } : { required: true, type: 'email' },
      password: googleUser ? { max: 72 } : { required: true, max: 72 },
      full_name: { required: true, max: 100 }, father_name: { max: 100 }, cnic: { max: 20 },
      dob: { max: 20 }, gender: { max: 20 }, phone: { type: 'phone' }, whatsapp: { type: 'phone' },
      city: { max: 100 }, address: { max: 300 }, bar_council: { max: 100 }, bar_reg_number: { max: 50 },
      enrollment_date: { max: 20 }, current_firm: { max: 150 }, designation: { max: 100 },
      specialization: { max: 500 }, court_levels: { max: 300 }, law_degree: { max: 100 },
      university: { max: 150 }, additional_qualifications: { max: 1000 }, languages: { max: 200 },
      bio: { max: 3000 }, profile_photo_url: { max: 500 }, linkedin: { max: 300 }, website: { max: 300 },
      fee_range: { max: 100 },
    });
    if (invalid) return res.status(400).json({ error: invalid });
    if (!googleUser && String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    if (cnic && !/^[0-9-]{13,15}$/.test(String(cnic))) return res.status(400).json({ error: 'Please enter a valid CNIC (e.g. 35202-1234567-1)' });

    const profileRow = (userId, profileEmail) => ({
      user_id: userId,
      email: profileEmail,
      full_name, father_name, cnic, dob, gender, phone, whatsapp, city, address,
      bar_council, bar_number: bar_reg_number, enrollment_date,
      experience_years: parseInt(experience_years) || 0,
      current_firm, designation, specialization, court_levels, languages,
      law_degree, university,
      graduation_year: parseInt(graduation_year) || null,
      additional_qualifications,
      bio, profile_photo_url, linkedin, website, fee_range,
      available_for_consultation: available_for_consultation === 'Yes',
      approved: false,
    });

    if (googleUser) {
      const { data: existing, error: findError } = await supabase.from('lawyer_profiles').select('id').eq('user_id', googleUser.id).maybeSingle();
      if (findError) throw findError;
      if (existing) return res.status(409).json({ error: 'This Google account already has a lawyer profile. Please log in instead.' });
      const { error: insertError } = await supabase.from('lawyer_profiles').insert(profileRow(googleUser.id, googleUser.email));
      if (insertError) throw insertError;
      return res.status(201).json({ message: 'Registration successful. Awaiting approval.' });
    }

    const { data, error } = await createAuthClient().auth.signUp({
      email, password,
      options: { data: { full_name, role: 'lawyer' } },
    });
    if (error) throw error;
    // With email confirmation on, Supabase answers an already-registered email
    // with a placeholder user that has no identities. Give the same answer as a
    // new sign-up so the form can't be used to discover registered emails.
    const isNewUser = !!data.user && (data.user.identities?.length ?? 1) > 0;
    if (isNewUser) {
      const { error: profileError } = await supabase.from('lawyer_profiles').insert(profileRow(data.user.id, email));
      if (profileError) {
        // Don't leave a login without a profile behind: remove the new auth user
        // so the lawyer can simply try again.
        await supabase.auth.admin.deleteUser(data.user.id).catch(() => {});
        throw profileError;
      }
    }
    return res.status(201).json({ message: 'Registration successful. Awaiting approval.' });
  }

  if (action === 'login') {
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const { data, error } = await createAuthClient().auth.signInWithPassword({ email, password });
    if (error) return res.status(401).json({ error: error.message || 'Invalid login credentials' });
    const { data: profile } = await supabase.from('lawyer_profiles').select('*').eq('user_id', data.user.id).single();
    return res.status(200).json({ user: data.user, session: data.session, profile });
  }

  // Unknown action: the old function fell through to 405.
  methodNotAllowed(req, res);
}

export async function listLawyerProfiles(req, res) {
  // ?action=list is protected by requireUserIfListAction in the routes file.
  if (req.query.action === 'list') {
    const { data, error } = await supabase
      .from('lawyer_profiles')
      .select('id,full_name,phone,email,city,specialization,experience_years,bar_council,bar_number,bio,profile_photo_url,status,approved,created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return res.status(200).json(data);
  }
  const { data, error } = await supabase
    .from('lawyer_profiles')
    .select('id,full_name,city,specialization,experience_years,bar_council,bar_number,bio,profile_photo_url,court_levels,languages,current_firm,designation,fee_range,available_for_consultation,created_at')
    .eq('approved', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
  res.status(200).json(data);
}

export async function setLawyerProfileStatus(req, res) {
  const { id, status } = req.body;
  if (!LAWYER_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const approved = status === 'approved';
  const { data, error } = await supabase.from('lawyer_profiles').update({ status, approved }).eq('id', id).select().single();
  if (error) throw error;
  res.status(200).json(data);
}

// ── /api/lawyer-dashboard (was api/lawyer-dashboard.js) ─────────────────────
// All routes require a logged-in user (req.user set by requireUser).
export async function lawyerDashboardGet(req, res) {
  const { action } = req.query;
  const email = req.user.email;

  if (action === 'profile') {
    const { data, error } = await supabase.from('lawyers').select('*').eq('email', email).single();
    if (error) throw error;
    return res.status(200).json(data);
  }
  if (action === 'leads') {
    // Leads are client contact details: only lawyers an admin has approved may
    // see them. Anyone can create a pending "lawyers" row and a matching login.
    const { data: lawyer } = await supabase.from('lawyers').select('id,status').eq('email', email).maybeSingle();
    if (!lawyer) return res.status(404).json({ error: 'Lawyer not found' });
    if (lawyer.status !== 'approved') return res.status(403).json({ error: 'Your profile is awaiting approval' });
    const { data, error } = await supabase.from('contact_submissions').select('*').order('created_at', { ascending: false }).limit(20);
    if (error) throw error;
    return res.status(200).json(data || []);
  }
  if (action === 'stats') {
    const { data: lawyer } = await supabase.from('lawyers').select('id,profile_views,consultation_count').eq('email', email).single();
    return res.status(200).json(lawyer || {});
  }
  if (action === 'blogs') {
    const { data } = await supabase.from('blog_posts').select('id,title,category,published,created_at').eq('author', email).order('created_at', { ascending: false });
    return res.status(200).json(data || []);
  }
  methodNotAllowed(req, res);
}

export async function lawyerDashboardPut(req, res) {
  const { action, ...body } = req.body;
  const email = req.user.email;

  if (action === 'profile') {
    const allowed = ['full_name', 'phone', 'whatsapp', 'city', 'address', 'bio', 'practice_areas', 'bar_council', 'experience_years', 'fee_range', 'available_for_consultation', 'profile_photo_url', 'linkedin', 'website'];
    const update = {};
    allowed.forEach((k) => { if (body[k] !== undefined) update[k] = body[k]; });
    const invalid = check(update, {
      full_name: { max: 100 }, phone: { max: 30 }, whatsapp: { max: 30 }, city: { max: 100 }, address: { max: 300 },
      bio: { max: 3000 }, practice_areas: { max: 500 }, bar_council: { max: 100 }, experience_years: { type: 'int' },
      fee_range: { max: 100 }, profile_photo_url: { max: 500 }, linkedin: { max: 300 }, website: { max: 300 },
    });
    if (invalid) return res.status(400).json({ error: invalid });
    update.updated_at = new Date().toISOString();
    const { data, error } = await supabase.from('lawyers').update(update).eq('email', email).select().single();
    if (error) throw error;
    return res.status(200).json(data);
  }
  if (action === 'availability') {
    const { data, error } = await supabase.from('lawyers')
      .update({ available_for_consultation: body.status, updated_at: new Date().toISOString() })
      .eq('email', email).select('available_for_consultation').single();
    if (error) throw error;
    return res.status(200).json(data);
  }
  methodNotAllowed(req, res);
}
