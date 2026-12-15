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
