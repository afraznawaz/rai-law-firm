import { House } from 'lucide-react'
import Button from '../components/ui/Button'
import { useSeo } from '../lib/cms'

export default function NotFound() {
  useSeo({ title: 'Page not found', url: '/', type: 'website', noindex: true })
  return (
    <div className="ra-notfound">
      <p className="ra-notfound__code">404</p>
      <h1>Page not found</h1>
      <p>This address does not exist on our website, or the page has been moved.</p>
      <div className="ra-notfound__actions">
        <Button variant="primary" icon={<House />} href="/">Go to the homepage</Button>
        <Button variant="outline" href="/services">Legal services</Button>
        <Button variant="outline" href="/#contact">Contact us</Button>
      </div>
    </div>
  )
}
