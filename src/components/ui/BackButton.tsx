import { ArrowLeft } from 'lucide-react'
import Button from './Button'

interface Props {
  onClick?: () => void
  href?: string
  children?: React.ReactNode
  /** kept for older call sites; every page now sits under the site navbar */
  underNav?: boolean
}

/** One "Back" button for every page: green capsule, white text, pinned top-left, just below the site navbar. */
export default function BackButton({ onClick, href, children = 'Back to Home' }: Props) {
  return (
    <div className="ra-back ra-back--under-nav">
      <Button variant="secondary" icon={<ArrowLeft />} onClick={onClick} href={href}>{children}</Button>
    </div>
  )
}
