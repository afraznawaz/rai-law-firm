// Pieces shown around a Blog post / Legal Article body: tags, author box,
// the article's own social links, and its featured video.
import { Tag } from 'lucide-react'
import { FacebookIcon, InstagramIcon, YouTubeIcon, TikTokIcon, WhatsAppIcon, LinkedInIcon } from './SocialIcons'
import VideoEmbed from './VideoEmbed'
import { SOCIAL_PLATFORMS, type ArticleRecord, type SocialLink } from '../lib/cms'

const XIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
)
const WebIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15.3 15.3 0 0 1 0 20M12 2a15.3 15.3 0 0 0 0 20" /></svg>
)
const ICONS: Record<SocialLink['platform'], (p: { size?: number }) => React.ReactElement> = {
  facebook: FacebookIcon, instagram: InstagramIcon, youtube: YouTubeIcon, tiktok: TikTokIcon, whatsapp: WhatsAppIcon, linkedin: LinkedInIcon, x: XIcon, website: WebIcon,
}

export function ArticleTags({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null
  return (
    <div className="cms-article-tags">
      <span className="cms-article-tags__label"><Tag size={15} aria-hidden="true" /> Tags:</span>
      {tags.map(t => <span key={t} className="cms-article-tag">{t}</span>)}
    </div>
  )
}

export function AuthorBox({ article }: { article: ArticleRecord }) {
  if (!article.author || (!article.author_bio && !article.author_image && !article.author_title)) return null
  return (
    <aside className="cms-author" aria-label="About the author">
      {article.author_image
        ? <img className="cms-author__photo" src={article.author_image} alt={article.author} loading="lazy" />
        : <div className="cms-author__initial" aria-hidden="true">{article.author.charAt(0).toUpperCase()}</div>}
      <div>
        <div className="cms-author__label">About the author</div>
        <div className="cms-author__name">{article.author}</div>
        {article.author_title && <div className="cms-author__title">{article.author_title}</div>}
        {article.author_bio && <p className="cms-author__bio">{article.author_bio}</p>}
      </div>
    </aside>
  )
}

/** The article's own social links. Returns null when it has none, so the page can show its defaults. */
export function ArticleSocialLinks({ links, title = 'Follow Us on Social Media' }: { links?: SocialLink[]; title?: string }) {
  const valid = (links || []).filter(l => /^https?:\/\//i.test(l.url))
  if (!valid.length) return null
  return (
    <div className="cms-social">
      <h3>{title}</h3>
      <div className="cms-social__links">
        {valid.map((l, i) => {
          const meta = SOCIAL_PLATFORMS.find(p => p.value === l.platform)
          const Icon = ICONS[l.platform] || WebIcon
          return (
            <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className="cms-social__btn" style={{ background: meta?.color || '#0d3d1e' }}>
              <Icon size={18} /> <span>{l.label || meta?.label || 'Link'}</span>
            </a>
          )
        })}
      </div>
    </div>
  )
}

export function FeaturedVideo({ url, className = 'cms-video-block' }: { url?: string | null; className?: string }) {
  if (!url) return null
  return <div className={className}><VideoEmbed url={url} /></div>
}
