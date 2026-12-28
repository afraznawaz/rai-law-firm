import BackButton from '../components/ui/BackButton'
import { Mail, MapPin, Phone } from 'lucide-react'
export default function PrivacyPolicy() {
  return (
    <div className="ra-legal-page">
      <BackButton />
      <div className="ra-legal-page__hero">
        <h1>Privacy Policy</h1>
        <p>Last updated: January 1, 2025</p>
      </div>
      <div className="ra-legal-page__body">
        <div className="ra-legal-page__container">
          <section>
            <h2>1. Introduction</h2>
            <p>RAI & Associates Law Firm (<strong>"we," "our," or "us"</strong>) is committed to protecting your personal information and your right to privacy.</p>
          </section>
          <section>
            <h2>2. Information We Collect</h2>
            <ul>
              <li>Full name and contact details (phone, email)</li>
              <li>Legal matter description submitted via contact form</li>
              <li>IP address and browser type</li>
              <li>Pages visited and time spent on site</li>
            </ul>
          </section>
          <section>
            <h2>3. How We Use Your Information</h2>
            <ul>
              <li>Respond to your legal inquiries and consultation requests</li>
              <li>Provide and improve our legal services</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>
          <section>
            <h2>4. Attorney-Client Privilege & Confidentiality</h2>
            <p>All communications regarding legal matters are treated as <strong>strictly confidential</strong>. Information shared for legal advice will not be disclosed without your explicit consent.</p>
          </section>
          <section>
            <h2>5. Contact Us</h2>
            <div className="ra-legal-page__contact">
              <p><strong>RAI & Associates Law Firm</strong></p>
              <p><MapPin size={16} aria-hidden="true" /> R&A Law Firm, 3-Fane Road, Tehreem Building, Lahore, Pakistan</p>
              <p><Phone size={16} aria-hidden="true" /><a href="tel:+923044840937">+92 304 484 0937</a></p>
              <p><Mail size={16} aria-hidden="true" /><a href="mailto:afrazrai4457@gmail.com">afrazrai4457@gmail.com</a></p>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
