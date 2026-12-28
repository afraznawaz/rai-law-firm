import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import './Button.css'

// The one button used across the site. Every button has the same capsule
// shape, height, minimum width and hover/press animation; only the colour
// (variant) changes. Pass `href` to render it as a link that looks the same.

export type ButtonVariant =
  | 'primary'        // gold, main call to action
  | 'secondary'      // dark green
  | 'outline'        // gold border, dark text (light backgrounds)
  | 'outline-light'  // gold border, white text (dark backgrounds)
  | 'whatsapp'       // WhatsApp green
  | 'danger'         // destructive actions

type BaseProps = {
  variant?: ButtonVariant
  /** Icon shown before the label (e.g. a lucide-react icon element). */
  icon?: ReactNode
  /** Icon shown after the label. */
  iconRight?: ReactNode
  /** Stretch to the full width of the parent. */
  fullWidth?: boolean
  /** Only the look, for a card that is itself a link. */
  asLabel?: boolean
  children?: ReactNode
}

type AsButton = BaseProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined }
type AsLink = BaseProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }

export type ButtonProps = AsButton | AsLink

export default function Button(props: ButtonProps) {
  const { variant = 'primary', icon, iconRight, fullWidth, asLabel, className, children, ...rest } = props
  const cls = ['rbtn', `rbtn--${variant}`, fullWidth ? 'rbtn--full' : '', className || ''].filter(Boolean).join(' ')
  const content = (
    <>
      {icon && <span className="rbtn__icon" aria-hidden="true">{icon}</span>}
      {children != null && <span className="rbtn__label">{children}</span>}
      {iconRight && <span className="rbtn__icon" aria-hidden="true">{iconRight}</span>}
    </>
  )

  if (asLabel) return <span className={cls}>{content}</span>

  if (typeof (rest as AsLink).href === 'string') {
    const { href, target, rel, ...anchorRest } = rest as AnchorHTMLAttributes<HTMLAnchorElement>
    const safeRel = target === '_blank' ? (rel || 'noopener noreferrer') : rel
    return <a href={href} target={target} rel={safeRel} className={cls} {...anchorRest}>{content}</a>
  }

  const { type = 'button', ...buttonRest } = rest as ButtonHTMLAttributes<HTMLButtonElement>
  return <button type={type} className={cls} {...buttonRest}>{content}</button>
}
