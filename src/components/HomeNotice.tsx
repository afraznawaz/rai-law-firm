import { CheckCircle2, X } from 'lucide-react'
import { clearNotice, useNotice } from '../lib/notice'

export default function HomeNotice() {
  const notice = useNotice()
  if (!notice) return null
  return (
    <div className="ra-notice" role="status">
      <CheckCircle2 size={20} aria-hidden="true" />
      <p>{notice.text}{notice.action && <> <a href={notice.action.href}>{notice.action.label}</a></>}</p>
      <button type="button" aria-label="Close message" onClick={clearNotice}><X size={18} aria-hidden="true" /></button>
    </div>
  )
}
