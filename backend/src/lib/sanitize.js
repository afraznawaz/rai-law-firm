import sanitizeHtml from 'sanitize-html';

// Video hosts whose players may be embedded in article content.
export const EMBED_HOSTS = [
  'www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com',
  'player.vimeo.com', 'www.facebook.com', 'www.instagram.com', 'www.tiktok.com',
];

// Allow-list for the rich content editor (Blogs and Legal Articles).
// Anything not listed here (scripts, event handlers, styles other than
// text-align, iframes from other hosts, javascript: links) is removed.
const OPTIONS = {
  allowedTags: [
    'p', 'br', 'hr', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'mark',
    'a', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'span', 'div',
    'figure', 'figcaption', 'img', 'iframe', 'video', 'source',
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel', 'title'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    iframe: ['src', 'title', 'allow', 'allowfullscreen', 'frameborder', 'loading'],
    video: ['src', 'controls', 'poster', 'preload', 'width', 'height'],
    source: ['src', 'type'],
    div: ['class'],
    figure: ['class'],
    th: ['colspan', 'rowspan'],
    td: ['colspan', 'rowspan'],
    '*': ['style'],
  },
  allowedClasses: { div: ['cms-embed'], figure: ['cms-figure', 'cms-video'] },
  allowedStyles: { '*': { 'text-align': [/^(left|right|center|justify)$/] } },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'], video: ['http', 'https'], source: ['http', 'https'] },
  allowProtocolRelative: false,
  allowedIframeHostnames: EMBED_HOSTS,
  // drop players/images whose source was removed as unsafe
  exclusiveFilter: (frame) => ['iframe', 'img'].includes(frame.tag) && !frame.attribs.src,
  transformTags: {
    a: (tagName, attribs) => {
      const out = { ...attribs };
      if (out.target === '_blank') out.rel = 'noopener noreferrer';
      return { tagName, attribs: out };
    },
    img: (tagName, attribs) => ({ tagName, attribs: { loading: 'lazy', ...attribs } }),
  },
};

export function sanitizeRichHtml(html) {
  return sanitizeHtml(String(html ?? ''), OPTIONS).trim();
}

// Plain text from HTML (for "is the article empty?" checks).
export function htmlToText(html) {
  return sanitizeHtml(String(html ?? ''), { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim();
}
