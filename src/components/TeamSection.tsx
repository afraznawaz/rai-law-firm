import type { ReactNode } from 'react'
import { Award, Briefcase, Calendar, GraduationCap, Landmark, Phone, Scale, type LucideIcon } from 'lucide-react'
import Button from './ui/Button'
import { WhatsAppIcon } from './SocialIcons'

type Lawyer = {
  name: string
  position: string
  role: string
  membership: string
  /** 4:5 portrait. Use at least 740px wide so it stays sharp on high-density screens. */
  photo: { src: string; width: number; height: number }
  practiceAreas: string[]
  bio: string[]
  facts: { icon: LucideIcon; text: ReactNode }[]
}

const TEAM: Lawyer[] = [
  {
    name: 'Rai Haq Nawaz Kharal',
    position: 'Founder',
    role: 'Advocate High Court',
    membership: 'Punjab Bar Council — Practicing Since 1993',
    photo: { src: '/uploads/rai-haq-nawaz-hd.webp', width: 742, height: 928 },
    practiceAreas: ['High Court Practice', 'Civil Litigation', 'Revenue Law', 'Property Disputes', 'Constitutional Law'],
    bio: [
      'Rai Haq Nawaz Kharal is the Founder of RAI & Associates Law Firm, established in 1993. With over three decades of distinguished legal practice, he is a highly respected Advocate of the Lahore High Court. He began his legal career in 1993 and has since built an unparalleled reputation in civil litigation, revenue law, property disputes, and constitutional matters.',
      "His deep knowledge of Punjab's legal landscape and unwavering commitment to justice have made him one of Lahore's most trusted advocates. He has appeared before District Courts, the Lahore High Court, and the Supreme Court of Pakistan, successfully representing thousands of clients over his illustrious career. His expertise in land revenue matters, inheritance disputes, and property litigation is unmatched in the region.",
    ],
    facts: [
      { icon: Calendar, text: <>Practicing since <strong>1993</strong> — 30+ years</> },
      { icon: Landmark, text: 'Lahore High Court — Enrolled Advocate' },
      { icon: Scale, text: 'Supreme Court of Pakistan — Appearances' },
      { icon: Award, text: '1000s of clients successfully represented' },
    ],
  },
  {
    name: 'Rai Afraz Nawaz Kharal',
    position: 'CEO & Managing Partner',
    role: 'CEO — RAI & Associates',
    membership: 'Member, Lahore Tax Bar Association',
    photo: { src: '/uploads/rai-afraz-hd.webp', width: 738, height: 923 },
    practiceAreas: ['Tax Law Litigation', 'FIA Cases', 'Corporate Law', 'Cybercrime Defense', 'IPO & Trademark'],
    bio: [
      "Rai Afraz Nawaz Kharal is the CEO and Managing Partner of RAI & Associates Law Firm. Son of the Founder Rai Haq Nawaz Kharal, he carries forward the firm's legacy with modern legal expertise. Specialized in Tax Law Litigation and FIA Cases, he is a registered member of the Lahore Tax Bar Association.",
      'He has successfully represented hundreds of clients before FBR, tax tribunals, the Lahore High Court, and the Supreme Court of Pakistan. His expertise extends to cybercrime defense, FIA investigations, corporate law, intellectual property, and trademark registration. He holds a verified certificate from HarvardX in Contract Law and is committed to continuous legal education.',
    ],
    facts: [
      { icon: Landmark, text: <>Punjab Bar Reg. <strong>No. 144840</strong></> },
      { icon: Scale, text: 'Lahore Tax Bar Association — Member' },
      { icon: GraduationCap, text: 'HarvardX — Contract Law Certificate' },
      { icon: Briefcase, text: 'Tax Tribunals, LHC & Supreme Court' },
    ],
  },
]

export default function TeamSection() {
  return (
    <section id="team" className="ra-section ra-experts">
      <div className="ra-container">
        <div className="ra-section__header">
          <div className="ra-section__label">Meet Our Experts</div>
          <h2 className="ra-section__title">Our Legal Team</h2>
          <div className="ra-divider ra-divider--center" />
          <p className="ra-section__subtitle">Experienced advocates committed to delivering justice since 1993</p>
        </div>

        <div className="ra-team">
          {TEAM.map(l => (
            <article key={l.name} className="ra-lawyer">
              <img className="ra-lawyer__photo" src={l.photo.src} width={l.photo.width} height={l.photo.height} alt={`${l.name}, ${l.position}`} loading="lazy" decoding="async" />
              <div className="ra-lawyer__info">
                <p className="ra-lawyer__position">{l.position}</p>
                <h3 className="ra-lawyer__name">{l.name}</h3>
                <p className="ra-lawyer__role"><strong>{l.role}</strong></p>
                <p className="ra-lawyer__role">{l.membership}</p>
                <ul className="ra-lawyer__tags" aria-label="Practice areas">
                  {l.practiceAreas.map(a => <li key={a}>{a}</li>)}
                </ul>
                {l.bio.map(p => <p key={p} className="ra-lawyer__bio">{p}</p>)}
                <ul className="ra-lawyer__facts" aria-label="Credentials">
                  {l.facts.map((f, i) => <li key={i}><f.icon size={18} aria-hidden="true" /><span>{f.text}</span></li>)}
                </ul>
              </div>
              <div className="ra-lawyer__actions">
                <Button variant="primary" icon={<Phone />} href="tel:+923044840937">Call Now</Button>
                <Button variant="whatsapp" icon={<WhatsAppIcon />} href="https://wa.me/923394249807" target="_blank">WhatsApp</Button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
