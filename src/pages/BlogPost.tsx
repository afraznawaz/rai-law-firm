import { WhatsAppIcon } from '../components/SocialIcons'
import { apiUrl } from '../lib/api'
import { useState, useEffect, useRef } from 'react'
import { useLiveVersion } from '../lib/live'
import Button from '../components/ui/Button'
import BackButton from '../components/ui/BackButton'
import { Calendar, CircleCheck, Eye, MessageCircle, PenLine, Phone } from 'lucide-react'
import { type ArticleRecord, articleHtml, articleDate, articleSeo, formatDate, useSeo } from '../lib/cms'
import { ArticleTags, AuthorBox, ArticleSocialLinks, FeaturedVideo } from '../components/ArticleExtras'

interface Comment {
  id: number
  user_name: string
  user_email: string
  comment: string
  created_at: string
}

interface Post extends ArticleRecord {
  comments?: Comment[]
}

export default function BlogPost({ slug, onBack }: { slug: string; onBack: () => void }) {
  const [post, setPost] = useState<Post | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [commentName, setCommentName] = useState('')
  const [commentEmail, setCommentEmail] = useState('')
  const [commentText, setCommentText] = useState('')
  const [commentSubmitted, setCommentSubmitted] = useState(false)
  const [commentLoading, setCommentLoading] = useState(false)

  const live = useLiveVersion('blog')
  const counted = useRef(false)

  // App renders this with key={slug}, so each post starts in the loading state.
  // It is read again (without the loading state) whenever the admin changes a blog post.
  useEffect(() => {
    fetch(apiUrl(`/api/blog?slug=${encodeURIComponent(slug)}`))
      .then(async r => {
        if (r.status === 404) { setPost(null); return }
        if (!r.ok) throw new Error('Could not load this post. Please try again.')
        const d: Post = await r.json()
        setPost(d); setLoadError('')
        if (counted.current) return
        counted.current = true
        fetch(apiUrl('/api/article-views'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ table: 'blog_posts', id: d.id }) }).catch(() => {})
      })
      .catch(e => setLoadError(e.message))
      .finally(() => setLoading(false))
  }, [slug, live])

  useSeo(articleSeo(post, `/blog/${slug}`))

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!post) return
    setCommentLoading(true)
    try {
      await fetch(apiUrl('/api/blog'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'comment', post_id: post.id, user_name: commentName, user_email: commentEmail, comment: commentText })
      })
      setCommentSubmitted(true)
      setCommentName(''); setCommentEmail(''); setCommentText('')
      // Refresh post to show new comment
      const res = await fetch(apiUrl(`/api/blog?slug=${slug}`))
      const data = await res.json()
      setPost(data)
    } catch (e) { console.error(e) }
    finally { setCommentLoading(false) }
  }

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
            <span><MessageCircle size={16} aria-hidden="true" /> {post.comments?.length || 0} comments</span>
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

          {/* Comments Section */}
          <div className="blog-post-comments">
            <h3 className="blog-post-comments__title">Comments ({post.comments?.length || 0})</h3>

            {/* Existing Comments */}
            {post.comments && post.comments.length > 0 ? (
              <div className="blog-post-comments__list">
                {post.comments.map(c => (
                  <div key={c.id} className="blog-comment">
                    <div className="blog-comment__avatar">{c.user_name.charAt(0).toUpperCase()}</div>
                    <div className="blog-comment__body">
                      <div className="blog-comment__header">
                        <span className="blog-comment__name">{c.user_name}</span>
                        <span className="blog-comment__date">{new Date(c.created_at).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      </div>
                      <p className="blog-comment__text">{c.comment}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="blog-post-comments__empty">No comments yet. Be the first to comment!</p>
            )}

            {/* Leave a Comment */}
            <div className="blog-post-comment-form">
              <h4 className="blog-post-comment-form__title">Leave a Comment</h4>
              {commentSubmitted ? (
                <div className="blog-post-comment-success"><CircleCheck size={16} aria-hidden="true" /> Your comment has been submitted!</div>
              ) : (
                <form onSubmit={handleComment}>
                  <div className="bpcf-row">
                    <div className="bpcf-group">
                      <label>Name *</label>
                      <input required placeholder="Your name" value={commentName} onChange={e => setCommentName(e.target.value)} />
                    </div>
                    <div className="bpcf-group">
                      <label>Email (optional)</label>
                      <input type="email" placeholder="your@email.com" value={commentEmail} onChange={e => setCommentEmail(e.target.value)} />
                    </div>
                  </div>
                  <div className="bpcf-group">
                    <label>Comment *</label>
                    <textarea required rows={4} placeholder="Write your comment here..." value={commentText} onChange={e => setCommentText(e.target.value)} />
                  </div>
                  <Button type="submit" variant="primary" disabled={commentLoading}>
                    {commentLoading ? 'Submitting...' : 'Post Comment'}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </article>
    </div>
  )
}
