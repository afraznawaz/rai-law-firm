import BackButton from '../components/ui/BackButton'
import { Mail, MapPin, Phone } from 'lucide-react'
export default function TermsOfService() {
  return (
    <div className="ra-legal-page">
      <BackButton />
      <div className="ra-legal-page__hero">
        <h1>Terms of Service</h1>
        <p>Last updated: January 1, 2025</p>
      </div>
      <div className="ra-legal-page__body">
        <div className="ra-legal-page__container">
          <section>
            <h2>1. Acceptance of Terms</h2>
            <p>By accessing and using <strong>raiandassociates.com.pk</strong>, you accept and agree to be bound by these Terms of Service.</p>
          </section>
          <section>
            <h2>2. No Attorney-Client Relationship</h2>
            <p>Accessing this website does not create an attorney-client relationship. Such a relationship is established only through a formal written engagement agreement.</p>
          </section>
          <section>
            <h2>3. Intellectual Property</h2>
            <p>All content on this website is the property of RAI & Associates Law Firm and protected by Pakistani copyright law.</p>
          </section>
          <section>
            <h2>4. Governing Law</h2>
            <p>These Terms are governed by the laws of Pakistan. Any disputes shall be subject to the exclusive jurisdiction of the courts of Lahore, Punjab, Pakistan.</p>
          </section>
          <section>
            <h2>5. Contact</h2>
            <div className="ra-legal-page__contact">
              <p><strong>RAI & Associates Law Firm</strong></p>
              <p><MapPin size={16} aria-hidden="true" /> R&A Law Firm, 3-Fane Road, Tehreem Building, Lahore</p>
              <p><Phone size={16} aria-hidden="true" /><a href="tel:+923044840937">+92 304 484 0937</a></p>
              <p><Mail size={16} aria-hidden="true" /><a href="mailto:afrazrai4457@gmail.com">afrazrai4457@gmail.com</a></p>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
