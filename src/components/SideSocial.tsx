import { useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { FacebookIcon, InstagramIcon, LinkedInIcon, TikTokIcon, WhatsAppIcon, YouTubeIcon } from './SocialIcons'

const LINKS = [
  { key: 'wa', label: 'Chat with us on WhatsApp', href: 'https://wa.me/923394249807', Icon: WhatsAppIcon },
  { key: 'fb', label: 'Facebook', href: 'https://www.facebook.com/61577203114572', Icon: FacebookIcon },
  { key: 'ig', label: 'Instagram', href: 'https://www.instagram.com/rai_associates10', Icon: InstagramIcon },
  { key: 'yt', label: 'YouTube', href: 'https://www.youtube.com/@raiandassociates', Icon: YouTubeIcon },
  { key: 'tt', label: 'TikTok', href: 'https://www.tiktok.com/@rai_associates', Icon: TikTokIcon },
  { key: 'li', label: 'LinkedIn', href: 'https://www.linkedin.com/company/rai-associates-law-firm', Icon: LinkedInIcon },
]

/** WhatsApp and the firm's social links on the left edge, tucked away behind an arrow. They slide out while the
 *  mouse is over them; a tap or the keyboard opens and closes them. */
export default function SideSocial() {
  const [open, setOpen] = useState(false)
  const openBeforePress = useRef(false)
  return (
    <div className={`ra-side-social ${open ? 'ra-side-social--open' : ''}`}
      onPointerEnter={e => { if (e.pointerType === 'mouse') setOpen(true) }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') setOpen(false) }}
      onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
      <div className="ra-side-social__links" id="side-social-links">
        {LINKS.map(({ key, label, href, Icon }) => (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer" className={`ra-side-social__link ra-side-social__${key}`} title={label} aria-label={label}><Icon size={18} /></a>
        ))}
      </div>
      <button type="button" className="ra-side-social__toggle" aria-expanded={open} aria-controls="side-social-links"
        aria-label={open ? 'Hide WhatsApp and social links' : 'Show WhatsApp and social links'}
        onPointerDown={e => { openBeforePress.current = e.pointerType !== 'mouse' && open }}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') openBeforePress.current = open }}
        onClick={() => setOpen(!openBeforePress.current)}>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  )
}
