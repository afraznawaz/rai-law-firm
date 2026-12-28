import BackButton from '../components/ui/BackButton'
import { MapPin, MessageCircle, Phone } from 'lucide-react'
export default function Disclaimer() {
  return (
    <div className="ra-legal-page">
      <BackButton />
      <div className="ra-legal-page__hero">
        <h1>Legal Disclaimer</h1>
        <p>Last updated: January 1, 2025</p>
      </div>
      <div className="ra-legal-page__body">
        <div className="ra-legal-page__container">
          <section>
            <h2>General Disclaimer</h2>
            <p>The information on this website is provided for general informational and educational purposes only. It is not intended to constitute legal advice.</p>
          </section>
          <section>
            <h2>No Attorney-Client Relationship</h2>
            <p>Submitting a contact form or sending an email does not create an attorney-client relationship. Such a relationship is only established through a formal written engagement agreement.</p>
          </section>
          <section>
            <h2>Limitation of Liability</h2>
            <p>RAI & Associates shall not be liable for any loss or damage arising from reliance on any information contained on this website.</p>
          </section>
          <section>
            <h2>Contact for Legal Advice</h2>
            <div className="ra-legal-page__contact">
              <p><strong>RAI & Associates Law Firm</strong></p>
              <p><MapPin size={16} aria-hidden="true" /> R&A Law Firm, 3-Fane Road, Tehreem Building, Lahore</p>
              <p><Phone size={16} aria-hidden="true" /><a href="tel:+923044840937">+92 304 484 0937</a></p>
              <p><MessageCircle size={16} aria-hidden="true" /><a href="https://wa.me/923394249807" target="_blank" rel="noopener noreferrer">WhatsApp: +92 339 424 9807</a></p>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
