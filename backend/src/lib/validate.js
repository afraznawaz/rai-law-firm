import { sanitizeRichHtml, htmlToText } from './sanitize.js';

// Small input checks shared by the controllers. Each returns an error message
// (string) or null, so handlers can answer 400 with a clear reason.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+()\-\s]{6,30}$/;

export const isEmail = (v) => typeof v === 'string' && v.length <= 254 && EMAIL_RE.test(v);
export const isPhone = (v) => typeof v === 'string' && PHONE_RE.test(v);

// rules: { field: { max, required, type: 'email' | 'phone' } }
export function check(body, rules) {
  for (const [field, r] of Object.entries(rules)) {
    const v = body[field];
    const empty = v === undefined || v === null || v === '';
    if (empty) {
      if (r.required) return `${field} is required`;
      continue;
    }
    if (r.type === 'bool') { if (typeof v !== 'boolean') return `${field} is invalid`; continue; }
    if (r.type === 'int') { if (!Number.isFinite(Number(v))) return `${field} is invalid`; continue; }
    if (typeof v !== 'string' && typeof v !== 'number') return `${field} is invalid`;
    const s = String(v);
    if (r.max && s.length > r.max) return `${field} is too long`;
    if (r.type === 'email' && !isEmail(s)) return 'Please enter a valid email address';
    if (r.type === 'phone' && !isPhone(s)) return 'Please enter a valid phone number';
    if (r.oneOf && !r.oneOf.includes(s)) return `${field} is invalid`;
  }
  return null;
}

export const LAWYER_STATUSES = ['pending', 'approved', 'rejected', 'suspended'];
export const BOOKING_STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];

// ── Admin CMS field specs (used by controllers/cms.controller.js) ──────────

// Validates and normalises a request body against a field spec.
//
//   spec = { title: { type: 'string', required: true, max: 200 }, ... }
//
// Types: string, text, html, url, slug, bool, int, datetime, enum, tags, social.
// Returns { data, errors }: data holds only the fields in the spec (and, when
// `partial` is true, only those present in the body); errors maps field -> message.

export const SOCIAL_PLATFORMS = ['facebook', 'instagram', 'youtube', 'tiktok', 'linkedin', 'x', 'whatsapp', 'website'];

const URL_RE = /^(https?:\/\/[^\s<>"']+|\/[^\s<>"']*)$/i;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

const empty = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

function checkField(name, rule, raw) {
  const label = rule.label || name.replace(/_/g, ' ');
  if (empty(raw) || (rule.type === 'html' && !htmlToText(raw) && !/<(img|iframe|video)\b/i.test(String(raw)))) {
    if (rule.required) return { error: `${label} is required` };
    if (rule.type === 'bool') return { value: rule.default ?? false };
    if (rule.type === 'tags' || rule.type === 'social') return { value: [] };
    if (rule.type === 'int') return { value: rule.default ?? 0 };
    if (rule.type === 'datetime') return { value: null };
    return { value: rule.default ?? null };
  }

  switch (rule.type) {
    case 'string':
    case 'text': {
      const v = String(raw).trim();
      const max = rule.max ?? (rule.type === 'string' ? 300 : 5000);
      if (v.length > max) return { error: `${label} must be ${max} characters or fewer` };
      return { value: v };
    }
    case 'html': {
      const v = sanitizeRichHtml(raw);
      const max = rule.max ?? 500_000;
      if (v.length > max) return { error: `${label} is too long` };
      return { value: v };
    }
    case 'url': {
      const v = String(raw).trim();
      if (v.length > 2000 || !URL_RE.test(v)) return { error: `${label} must be a valid http(s) link` };
      return { value: v };
    }
    case 'color': {
      const v = String(raw).trim();
      if (!/^#[0-9a-f]{6}$/i.test(v)) return { error: `${label} must be a hex colour like #1a5276` };
      return { value: v.toLowerCase() };
    }
    case 'slug': {
      const v = String(raw).trim().toLowerCase();
      if (!SLUG_RE.test(v) || v.length > 120) return { error: 'URL slug may only use lowercase letters, numbers and single dashes' };
      return { value: v };
    }
    case 'bool':
      if (typeof raw === 'boolean') return { value: raw };
      if (raw === 'true' || raw === 1 || raw === '1') return { value: true };
      if (raw === 'false' || raw === 0 || raw === '0') return { value: false };
      return { error: `${label} must be true or false` };
    case 'int': {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < (rule.min ?? -1e9) || n > (rule.max ?? 1e9)) return { error: `${label} must be a whole number` };
      return { value: n };
    }
    case 'datetime': {
      // "now" = the server's current time, so a publish is not pushed into
      // the future (or past) by a wrong clock on the admin's computer.
      if (raw === 'now') return { value: new Date().toISOString() };
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return { error: `${label} must be a valid date` };
      return { value: d.toISOString() };
    }
    case 'enum': {
      const v = String(raw).trim();
      if (!rule.values.includes(v)) return { error: `${label} must be one of: ${rule.values.join(', ')}` };
      return { value: v };
    }
    case 'tags': {
      const list = Array.isArray(raw) ? raw : String(raw).split(',');
      const tags = [...new Set(list.map((t) => String(t).trim()).filter(Boolean))];
      if (tags.length > 20) return { error: 'Use at most 20 tags' };
      if (tags.some((t) => t.length > 50)) return { error: 'Each tag must be 50 characters or fewer' };
      return { value: tags };
    }
    case 'social': {
      if (!Array.isArray(raw)) return { error: 'Social links must be a list' };
      const links = raw.filter((l) => l && !empty(l.url));
      if (links.length > 12) return { error: 'Use at most 12 social links' };
      for (const l of links) {
        if (!SOCIAL_PLATFORMS.includes(l.platform)) return { error: `Unknown social platform "${l.platform}"` };
        if (!/^https?:\/\/[^\s<>"']+$/i.test(String(l.url).trim())) return { error: `The ${l.platform} link must be a valid http(s) URL` };
      }
      return { value: links.map((l) => ({ platform: l.platform, url: String(l.url).trim(), ...(l.label ? { label: String(l.label).slice(0, 60) } : {}) })) };
    }
    default:
      return { error: `Unsupported field ${name}` };
  }
}

export function validate(spec, body, { partial = false } = {}) {
  const data = {};
  const errors = {};
  for (const [name, rule] of Object.entries(spec)) {
    if (partial && !(name in body)) continue;
    const { value, error } = checkField(name, rule, body[name]);
    if (error) errors[name] = error[0].toUpperCase() + error.slice(1);
    else data[name] = value;
  }
  return { data, errors };
}

export function parseId(raw) {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// Lawyer registration: the same rules the form shows field by field, so a
// request that skips the form gets the same answer. Returns a message or null.
const PK_PHONE_RE = /^(?:\+92|0092|92|0)\d{9,10}$/;
const NAME_RE = /^[A-Za-z\u0600-\u06FF][A-Za-z\u0600-\u06FF .'-]*$/;
const HTTP_URL_RE = /^https?:\/\/[^\s<>"']+\.[^\s<>"']+$/i;
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const ageOn = (from, to) => {
  const a = new Date(from), b = new Date(to);
  let y = b.getUTCFullYear() - a.getUTCFullYear();
  if (b.getUTCMonth() < a.getUTCMonth() || (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())) y--;
  return y;
};

export function checkRegistration(b, now = new Date()) {
  const str = (k) => (b[k] === undefined || b[k] === null ? '' : String(b[k]).trim());
  const today = now.toISOString().slice(0, 10);
  const phoneOk = (v) => /^[0-9+\-\s()]+$/.test(v) && PK_PHONE_RE.test(v.replace(/[\s\-()]/g, ''));

  for (const [k, label] of [['full_name', 'Full name'], ['father_name', "Father's name"]]) {
    const v = str(k);
    if (!v) return `${label} is required`;
    if (v.length < 3 || !NAME_RE.test(v)) return `Please enter a valid ${label.toLowerCase()}`;
  }
  if (!/^\d{5}-\d{7}-\d$/.test(str('cnic'))) return 'Please enter a valid CNIC (e.g. 35202-1234567-1)';
  const dob = str('dob');
  if (!isDate(dob) || dob > today) return 'Please enter a valid date of birth';
  if (ageOn(dob, today) < 21) return 'You must be at least 21 years old to register';
  if (!str('city')) return 'City is required';
  if (!phoneOk(str('phone'))) return 'Please enter a valid phone number';
  if (str('whatsapp') && !phoneOk(str('whatsapp'))) return 'Please enter a valid WhatsApp number';
  if (b.password !== undefined && b.password !== '' && !(/[A-Za-z]/.test(String(b.password)) && /\d/.test(String(b.password)))) {
    return 'Password must include at least one letter and one number';
  }
  if (!str('bar_council')) return 'Bar council is required';
  if (!/^[A-Za-z0-9/\-\s]{2,50}$/.test(str('bar_reg_number'))) return 'Please enter a valid bar registration number';
  const enr = str('enrollment_date');
  if (enr && (!isDate(enr) || enr > today)) return 'Please enter a valid enrollment date';
  const exp = str('experience_years');
  if (!/^\d{1,2}$/.test(exp) || Number(exp) > 60) return 'Years of experience must be a whole number from 0 to 60';
  if (!str('specialization')) return 'Select at least one practice area';
  if (!str('law_degree')) return 'Law degree is required';
  const gy = Number(str('graduation_year'));
  if (!/^\d{4}$/.test(str('graduation_year')) || gy < 1950 || gy > now.getUTCFullYear()) return 'Please enter a valid graduation year';
  if (str('university').length < 3) return 'University / law school is required';
  if (str('bio').length < 50) return 'Professional bio must be at least 50 characters';
  for (const [k, label] of [['linkedin', 'LinkedIn link'], ['website', 'Website link']]) {
    if (str(k) && !HTTP_URL_RE.test(str(k))) return `${label} must start with https://`;
  }
  return null;
}

// A lawyer editing their own profile from the dashboard: the registration rules
// for the fields they can change.
export function checkProfileEdit(p) {
  const str = (k) => (p[k] === undefined || p[k] === null ? '' : String(p[k]).trim());
  const phoneOk = (v) => /^[0-9+\-\s()]+$/.test(v) && PK_PHONE_RE.test(v.replace(/[\s\-()]/g, ''));
  if (!phoneOk(str('phone'))) return 'Please enter a valid phone number';
  if (str('whatsapp') && !phoneOk(str('whatsapp'))) return 'Please enter a valid WhatsApp number';
  if (!str('city')) return 'City is required';
  const exp = str('experience_years');
  if (!/^\d{1,2}$/.test(exp) || Number(exp) > 60) return 'Years of experience must be a whole number from 0 to 60';
  if (!str('specialization')) return 'Select at least one practice area';
  if (str('bio').length < 50) return 'Professional bio must be at least 50 characters';
  for (const [k, label] of [['linkedin', 'LinkedIn link'], ['website', 'Website link'], ['profile_photo_url', 'Photo link']]) {
    if (str(k) && !HTTP_URL_RE.test(str(k))) return `${label} must start with https://`;
  }
  return null;
}
