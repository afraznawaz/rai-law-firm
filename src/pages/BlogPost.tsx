import { WhatsAppIcon } from '../components/SocialIcons'
import { apiUrl } from '../lib/api'
import { useState, useEffect, useRef } from 'react'
import { useLiveVersion } from '../lib/live'
import Button from '../components/ui/Button'
import BackButton from '../components/ui/BackButton'
import { Calendar, Eye, MessageCircle, PenLine, Phone } from 'lucide-react'
import { type ArticleRecord, articleHtml, articleDate, articleSeo, formatDate, useSeo } from '../lib/cms'
import ArticleComments from '../components/ArticleComments'
import { ArticleTags, AuthorBox, ArticleSocialLinks, FeaturedVideo } from '../components/ArticleExtras'

export default function BlogPost({ slug, onBack }: { slug: string; onBack: () => void }) {
  const [post, setPost] = useState<ArticleRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [commentCount, setCommentCount] = useState(0)

  const live = useLiveVersion('blog')
  const counted = useRef(false)

  // App renders this with key={slug}, so each post starts in the loading state.
  // It is read again (without the loading state) whenever the admin changes a blog post.
  useEffect(() => {
    fetch(apiUrl(`/api/blog?slug=${encodeURIComponent(slug)}`))
      .then(async r => {
        if (r.status === 404) { setPost(null); return }
        if (!r.ok) throw new Error('Could not load this post. Please try again.')
        const d: ArticleRecord = await r.json()
        setPost(d); setLoadError('')
        if (counted.current) return
        counted.current = true
        fetch(apiUrl('/api/article-views'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ table: 'blog_posts', id: d.id }) }).catch(() => {})
      })
      .catch(e => setLoadError(e.message))
      .finally(() => setLoading(false))
  }, [slug, live])

  useSeo(articleSeo(post, `/blog/${slug}`))

  if (loading) return <div className="blog-post-loading"><div className="blog-post-spinner" /></div>
  if (loadError || !post || !post.title) return (
    <div className="blog-post-page">
      <BackButton onClick={onBack} underNav>Back to Blogs</BackButton>
      <div className="cms-public-state">
        <h2>{loadError ? 'Something went wrong' : 'Post not found'}</h2>
        <p>{loadError || 'This post may have been moved or unpublished.'}</p>
      </div>
    </div>
  )

  return (
    <div className="blog-post-page">
      <BackButton onClick={onBack} underNav>Back to Blogs</BackButton>

      <article className="blog-post-wrap">
        {/* Hero Image */}
        {(post.cover_image || post.image_url) && (
          <div className="blog-post-hero">
            <img src={post.cover_image || post.image_url || undefined} alt={post.title} className="blog-post-hero__img" />
            <div className="blog-post-hero__overlay" />
            <div className="blog-post-hero__content">
              <span className="blog-post-cat">{post.category}</span>
              <h1 className="blog-post-title">{post.title}</h1>
            </div>
          </div>
        )}
        {!(post.cover_image || post.image_url) && (
          <div className="blog-post-body-wrap" style={{ paddingBottom: 0 }}>
            <span className="blog-post-cat" style={{ display: 'inline-block', marginBottom: 10 }}>{post.category}</span>
            <h1 className="blog-post-title" style={{ color: 'var(--green-dark)' }}>{post.title}</h1>
          </div>
        )}

        <div className="blog-post-body-wrap">
          {/* Meta bar */}
          <div className="blog-post-meta">
            <span><PenLine size={16} aria-hidden="true" /> {post.author}</span>
            <span><Calendar size={16} aria-hidden="true" /> {formatDate(articleDate(post), 'long')}</span>
            <span className="blog-post-views"><Eye size={16} aria-hidden="true" /> {post.views?.toLocaleString() || 0} views</span>
            <span><MessageCircle size={16} aria-hidden="true" /> {commentCount} {commentCount === 1 ? 'comment' : 'comments'}</span>
          </div>

          {/* Content */}
          <div className="blog-post-body cms-content" dangerouslySetInnerHTML={{ __html: articleHtml(post) }} />

          <ArticleTags tags={post.tags} />

          {/* Featured video */}
          {post.video_url && (
            <div className="blog-post-video">
              <h3 className="blog-post-video__title">Watch Video</h3>
              <FeaturedVideo url={post.video_url} className="" />
            </div>
          )}

          <AuthorBox article={post} />

          {/* Follow Us: the post's own links if it has any, else the firm's accounts */}
          <ArticleSocialLinks links={post.social_links} />
          {!post.social_links?.some(l => l.url) && <div className="blog-post-follow">
            <h3 className="blog-post-follow__title">Follow Us on Social Media</h3>
            <div className="blog-post-follow__links">
              <a href="https://www.facebook.com/61577203114572" target="_blank" rel="noopener noreferrer" className="bpf-btn bpf-btn--fb">Facebook R&A</a>
              <a href="https://www.facebook.com/raiafraz10" target="_blank" rel="noopener noreferrer" className="bpf-btn bpf-btn--fb">Rai Afraz</a>
              <a href="https://www.youtube.com/@raiandassociates" target="_blank" rel="noopener noreferrer" className="bpf-btn bpf-btn--yt">YouTube</a>
              <a href="https://www.tiktok.com/@rai_associates" target="_blank" rel="noopener noreferrer" className="bpf-btn bpf-btn--tt">TikTok</a>
              <a href="https://www.instagram.com/rai_associates10" target="_blank" rel="noopener noreferrer" className="bpf-btn bpf-btn--ig">Instagram</a>
              <a href="https://wa.me/923394249807" target="_blank" rel="noopener noreferrer" className="bpf-btn bpf-btn--wa">WhatsApp</a>
            </div>
          </div>}

          {/* CTA */}
          <div className="blog-post-cta">
            <h3>Need Legal Advice?</h3>
            <p>Contact Rai & Associates for a free consultation today.</p>
            <div className="blog-post-cta__btns">
              <Button variant="primary" icon={<Phone />} href="tel:+923044840937">Call: +92 304 484 0937</Button>
              <Button variant="whatsapp" icon={<WhatsAppIcon />} href="https://wa.me/923394249807" target="_blank">WhatsApp Us</Button>
            </div>
          </div>

          <ArticleComments articleId={post.id} articleType="blog_post" onCount={setCommentCount} />
        </div>
      </article>
    </div>
  )
}
