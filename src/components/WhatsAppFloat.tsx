import { WhatsAppIcon } from './SocialIcons'

/** Floating "chat with us" button, bottom left. Collapses to a round icon on phones. */
export default function WhatsAppFloat() {
  return (
    <a href="https://wa.me/923394249807" target="_blank" rel="noopener noreferrer" className="ra-wa-chat" aria-label="Chat with us on WhatsApp">
      <span className="ra-wa-chat__icon" aria-hidden="true"><WhatsAppIcon size={24} /></span>
      <span className="ra-wa-chat__label">WhatsApp Us</span>
    </a>
  )
}
