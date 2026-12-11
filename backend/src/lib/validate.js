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
