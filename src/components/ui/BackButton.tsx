import { ArrowLeft } from 'lucide-react'
import Button from './Button'

interface Props {
  /** The page to go back to; the homepage unless set. */
  href?: string
  /** For a step back that has no address of its own. */
  onClick?: () => void
  children?: React.ReactNode
}

/** One "Back" button for every page: green capsule, white text, pinned top-left, just below the site navbar. */
export default function BackButton({ onClick, href = '/', children = 'Back to Home' }: Props) {
  const props = { variant: 'secondary' as const, icon: <ArrowLeft />, children }
  return (
    <div className="ra-back ra-back--under-nav">
      {onClick ? <Button {...props} onClick={onClick} /> : <Button {...props} href={href} />}
    </div>
  )
}
