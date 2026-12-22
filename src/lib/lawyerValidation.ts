// Field checks for the lawyer registration form. Each check returns an error
// message for the visitor, or '' when the value is fine.

export type LawyerForm = Record<string, string>

export const PRACTICE_AREAS = ['Tax Law', 'Criminal Law', 'Civil Litigation', 'Family Law', 'Corporate Law', 'Constitutional Law', 'Property & Revenue Law', 'Intellectual Property', 'Cybercrime & FIA', 'Environmental Law', 'Banking & Finance', 'Labour Law', 'Immigration Law', 'General Practice']
export const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Bahawalpur', 'Sargodha', 'Sukkur', 'Larkana', 'Abbottabad', 'Mardan', 'Dera Ghazi Khan', 'Other']

const NAME_RE = /^[A-Za-z\u0600-\u06FF][A-Za-z\u0600-\u06FF .'-]*$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Pakistani mobile or landline: 03001234567, +923001234567, 0423xxxxxxx …
const PHONE_DIGITS_RE = /^(?:\+92|0092|92|0)\d{9,10}$/
const URL_RE = /^https?:\/\/[^\s<>"']+\.[^\s<>"']+$/i

const today = () => new Date().toISOString().slice(0, 10)
const yearsBetween = (from: string, to: string) => {
  const a = new Date(from), b = new Date(to)
  let y = b.getFullYear() - a.getFullYear()
  if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) y--
  return y
}

export const CURRENT_YEAR = new Date().getFullYear()

// "3520212345671" → "35202-1234567-1" while typing.
export function formatCnic(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 13)
  if (d.length <= 5) return d
  if (d.length <= 12) return `${d.slice(0, 5)}-${d.slice(5)}`
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`
}

function name(v: string, label: string) {
  const s = v.trim()
  if (!s) return `${label} is required`
  if (s.length < 3) return `${label} must be at least 3 characters`
  if (s.length > 100) return `${label} must be 100 characters or fewer`
  if (!NAME_RE.test(s)) return `${label} can only contain letters, spaces, dots and hyphens`
  return ''
}

function phone(v: string, label: string, required: boolean) {
  const s = v.trim()
  if (!s) return required ? `${label} is required` : ''
  if (!/^[0-9+\-\s()]+$/.test(s) || !PHONE_DIGITS_RE.test(s.replace(/[\s\-()]/g, ''))) {
    return `Enter a valid Pakistani number, e.g. 0300-1234567`
  }
  return ''
}

function url(v: string, label: string, host?: string) {
  const s = v.trim()
  if (!s) return ''
  if (s.length > 300) return `${label} is too long`
  if (!URL_RE.test(s)) return `Enter a full link starting with https://`
  if (host) {
    try { if (!new URL(s).hostname.toLowerCase().endsWith(host)) return `Enter a ${host} profile link` } catch { return `Enter a full link starting with https://` }
  }
  return ''
}

// Checks for one field. `ctx` carries values that depend on other fields.
export function checkField(field: string, f: LawyerForm, ctx: { google: boolean; areas: string[] }): string {
  const v = (f[field] ?? '').toString()
  const s = v.trim()
  switch (field) {
    case 'full_name': return name(v, 'Full name')
    case 'father_name': return name(v, "Father's name")
    case 'cnic':
      if (!s) return 'CNIC number is required'
      if (!/^\d{5}-\d{7}-\d$/.test(s)) return 'Enter all 13 digits, e.g. 35202-1234567-1'
      return ''
    case 'dob': {
      if (!s) return 'Date of birth is required'
      if (s > today()) return 'Date of birth cannot be in the future'
      const age = yearsBetween(s, today())
      if (age < 21) return 'You must be at least 21 years old to register'
      if (age > 100) return 'Please check the date of birth'
      return ''
    }
    case 'city': return s ? '' : 'City is required'
    case 'phone': return phone(v, 'Phone number', true)
    case 'whatsapp': return phone(v, 'WhatsApp number', false)
    case 'address': return s.length > 300 ? 'Address must be 300 characters or fewer' : ''
    case 'email':
      if (ctx.google) return ''
      if (!s) return 'Email address is required'
      if (s.length > 254 || !EMAIL_RE.test(s)) return 'Enter a valid email address, e.g. name@example.com'
      return ''
    case 'password':
      if (ctx.google) return ''
      if (!v) return 'Password is required'
      if (v.length < 8) return 'Password must be at least 8 characters'
      if (v.length > 72) return 'Password must be 72 characters or fewer'
      if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Use at least one letter and one number'
      return ''
    case 'bar_council': return s ? '' : 'Bar council is required'
    case 'bar_reg_number':
      if (!s) return 'Bar registration number is required'
      if (!/^[A-Za-z0-9/\-\s]{2,50}$/.test(s)) return 'Use only letters, numbers, "/" and "-"'
      return ''
    case 'enrollment_date': {
      if (!s) return ''
      if (s > today()) return 'Enrollment date cannot be in the future'
      if (f.dob && yearsBetween(f.dob, s) < 18) return 'Enrollment date must be after your 18th birthday'
      return ''
    }
    case 'experience_years': {
      if (!s) return 'Years of experience is required'
      if (!/^\d{1,2}$/.test(s) || Number(s) > 60) return 'Enter a whole number from 0 to 60'
      if (f.dob && Number(s) > Math.max(0, yearsBetween(f.dob, today()) - 18)) return 'Experience is more than your age allows'
      return ''
    }
    case 'current_firm': return s.length > 150 ? 'Must be 150 characters or fewer' : ''
    case 'designation': return s.length > 100 ? 'Must be 100 characters or fewer' : ''
    case 'practice_areas': return ctx.areas.length ? '' : 'Select at least one practice area'
    case 'law_degree': return s ? '' : 'Law degree is required'
    case 'graduation_year': {
      if (!s) return 'Graduation year is required'
      const y = Number(s)
      if (!/^\d{4}$/.test(s) || y < 1950 || y > CURRENT_YEAR) return `Enter a year from 1950 to ${CURRENT_YEAR}`
      if (f.dob && y - new Date(f.dob).getFullYear() < 16) return 'Graduation year is too soon after your date of birth'
      return ''
    }
    case 'university':
      if (!s) return 'University / law school is required'
      if (s.length < 3) return 'Must be at least 3 characters'
      if (s.length > 150) return 'Must be 150 characters or fewer'
      return ''
    case 'additional_qualifications': return s.length > 1000 ? 'Must be 1000 characters or fewer' : ''
    case 'bio':
      if (!s) return 'Professional bio is required'
      if (s.length < 50) return `Write at least 50 characters (${s.length}/50)`
      if (s.length > 3000) return 'Bio must be 3000 characters or fewer'
      return ''
    case 'fee_range': return s.length > 100 ? 'Must be 100 characters or fewer' : ''
    case 'linkedin': return url(v, 'LinkedIn link', 'linkedin.com')
    case 'website': return url(v, 'Website')
    default: return ''
  }
}

export const STEP_FIELDS: Record<number, string[]> = {
  1: ['full_name', 'father_name', 'cnic', 'dob', 'city', 'phone', 'whatsapp', 'address', 'email', 'password'],
  2: ['bar_council', 'bar_reg_number', 'enrollment_date', 'experience_years', 'current_firm', 'designation', 'practice_areas'],
  3: ['law_degree', 'graduation_year', 'university', 'additional_qualifications'],
  4: ['bio', 'fee_range', 'linkedin', 'website'],
}
