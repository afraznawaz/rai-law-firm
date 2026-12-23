import supabase, { createAuthClient } from '../config/supabase.js';
import { env } from '../config/env.js';
import { methodNotAllowed } from '../middleware/errors.js';
import { check, checkRegistration, checkProfileEdit, LAWYER_STATUSES } from '../lib/validate.js';
import { getBearerToken, isAdminEmail } from '../middleware/auth.js';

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
    const badField = checkRegistration(req.body);
    if (badField) return res.status(400).json({ error: badField });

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
      options: { data: { full_name, role: 'lawyer' }, emailRedirectTo: `${env.siteUrl}/?login=confirmed` },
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
    let { data, error } = await createAuthClient().auth.signInWithPassword({ email, password });
    if (error && error.code === 'email_not_confirmed') {
      // Profiles approved before approval required a confirmed email.
      const { data: p } = await supabase.from('lawyer_profiles').select('user_id,approved').ilike('email', String(email).trim().replace(/[%_\\]/g, '\\$&')).maybeSingle();
      if (p?.approved && await confirmApprovedEmail(p.user_id)) {
        ({ data, error } = await createAuthClient().auth.signInWithPassword({ email, password }));
      } else {
        return res.status(401).json({ error: 'Please confirm your email first, using the link in the email we sent you. Check your spam folder if it has not arrived.' });
      }
    }
    if (error) return res.status(401).json({ error: error.message || 'Invalid login credentials' });
    const { data: profile } = await supabase.from('lawyer_profiles').select('*').eq('user_id', data.user.id).maybeSingle();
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
      .select('id,user_id,full_name,phone,email,city,specialization,experience_years,bar_council,bar_number,bio,profile_photo_url,status,approved,created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    // A registration reaches the admin's "pending" list once its email is
    // confirmed (link in the confirmation email, or Google sign-in).
    const confirmed = await confirmedUserIds();
    return res.status(200).json((data || []).map(({ user_id, ...p }) => ({
      ...p,
      // null: unknown, or a profile without a login (added by hand).
      email_confirmed: confirmed === null || !user_id ? null : confirmed.has(user_id),
    })));
  }
  const { data, error } = await supabase
    .from('lawyer_profiles')
    .select('id,full_name,city,specialization,experience_years,bar_council,bar_number,bio,profile_photo_url,court_levels,languages,current_firm,designation,fee_range,available_for_consultation,created_at')
    .eq('approved', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
  res.status(200).json(data);
}

// Ids of logins whose email is confirmed, or null if Supabase can't be asked.
async function confirmedUserIds() {
  const ids = new Set();
  try {
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      const users = data?.users || [];
      users.forEach((u) => { if (u.email_confirmed_at || u.confirmed_at) ids.add(u.id); });
      if (users.length < 1000) break;
    }
    return ids;
  } catch (e) {
    console.error('[lawyers] could not read email confirmation:', e.message);
    return null;
  }
}

async function isEmailConfirmed(userId) {
  if (!userId) return null;
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error || !data?.user) return null;
  return !!(data.user.email_confirmed_at || data.user.confirmed_at);
}

export async function setLawyerProfileStatus(req, res) {
  const { id, status } = req.body;
  if (!LAWYER_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const approved = status === 'approved';
  if (approved) {
    const { data: row } = await supabase.from('lawyer_profiles').select('user_id').eq('id', id).maybeSingle();
    if (row && (await isEmailConfirmed(row.user_id)) === false) {
      return res.status(409).json({ error: 'This lawyer has not confirmed their email yet. They can be approved once they click the link in the confirmation email.' });
    }
  }
  const { data, error } = await supabase.from('lawyer_profiles').update({ status, approved }).eq('id', id).select().single();
  if (error) throw error;
  res.status(200).json(data);
}

// Lawyers approved before approval required a confirmed email can still have
// an unconfirmed login: confirm it when they sign in with the right password.
// Never for an address on the admin list: admin rights are given by confirmed
// email (SECURITY_AUDIT SEC-01).
async function confirmApprovedEmail(userId) {
  try {
    const { data: { user } = {} } = await supabase.auth.admin.getUserById(userId);
    if (!user) return false;
    if (user.email_confirmed_at) return true;
    if (isAdminEmail(user.email)) return false;
    const { error } = await supabase.auth.admin.updateUserById(userId, { email_confirm: true });
    if (error) { console.error('[lawyers] confirm email failed:', error.message); return false; }
    return true;
  } catch (e) {
    console.error('[lawyers] confirm email failed:', e.message);
    return false;
  }
}

// ── /api/lawyer-dashboard (was api/lawyer-dashboard.js) ─────────────────────
// All routes require a logged-in user (req.user set by requireUser).
// The signed-in lawyer's own registration (lawyer_profiles), found by login id.
const ownProfile = (req, columns = '*') =>
  supabase.from('lawyer_profiles').select(columns).eq('user_id', req.user.id).maybeSingle();

export async function lawyerDashboardGet(req, res) {
  const { action } = req.query;

  if (action === 'profile') {
    const { data, error } = await ownProfile(req);
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'No lawyer profile is linked to this account. Please register as a lawyer first.' });
    return res.status(200).json(data);
  }
  if (action === 'leads') {
    // Leads are client contact details: only lawyers an admin has approved may
    // see them. Anyone can register and get a pending profile.
    const { data: lawyer } = await ownProfile(req, 'id,approved');
    if (!lawyer) return res.status(404).json({ error: 'Lawyer not found' });
    if (!lawyer.approved) return res.status(403).json({ error: 'Your profile is awaiting approval' });
    const { data, error } = await supabase.from('contact_submissions').select('id,name,email,phone,subject,message,created_at').order('created_at', { ascending: false }).limit(20);
    if (error) throw error;
    return res.status(200).json(data || []);
  }
  methodNotAllowed(req, res);
}

// Fields a lawyer may change themselves. Identity fields checked by the firm
// (name on CNIC, CNIC, bar council and number, date of birth) stay as approved.
const SELF_EDITABLE = ['phone', 'whatsapp', 'city', 'address', 'bio', 'specialization', 'experience_years',
  'current_firm', 'designation', 'fee_range', 'available_for_consultation', 'profile_photo_url', 'linkedin', 'website'];

export async function lawyerDashboardPut(req, res) {
  const { action, ...body } = req.body;

  if (action === 'profile') {
    const { data: current, error: findError } = await ownProfile(req);
    if (findError) throw findError;
    if (!current) return res.status(404).json({ error: 'Lawyer not found' });
    const update = {};
    SELF_EDITABLE.forEach((k) => { if (body[k] !== undefined) update[k] = body[k]; });
    if (update.available_for_consultation !== undefined) update.available_for_consultation = update.available_for_consultation === true || update.available_for_consultation === 'Yes';
    const invalid = check(update, {
      city: { max: 100 }, address: { max: 300 }, bio: { max: 3000 }, specialization: { max: 500 },
      current_firm: { max: 150 }, designation: { max: 100 }, fee_range: { max: 100 },
      profile_photo_url: { max: 500 }, linkedin: { max: 300 }, website: { max: 300 },
    }) || checkProfileEdit({ ...current, ...update });
    if (invalid) return res.status(400).json({ error: invalid });
    if (update.experience_years !== undefined) update.experience_years = Number(update.experience_years);
    const { data, error } = await supabase.from('lawyer_profiles').update(update).eq('user_id', req.user.id).select().single();
    if (error) throw error;
    return res.status(200).json(data);
  }
  if (action === 'availability') {
    const { data, error } = await supabase.from('lawyer_profiles')
      .update({ available_for_consultation: body.status === true || body.status === 'Yes' })
      .eq('user_id', req.user.id).select('available_for_consultation').single();
    if (error) throw error;
    return res.status(200).json(data);
  }
  methodNotAllowed(req, res);
}
