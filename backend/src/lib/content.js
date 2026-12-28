// Reads the website's starter content (backend/src/content/*.md) and turns it
// into database rows. Used by lib/seedContent.js at startup.
//
// File format: entries start with "=== slug", then "key: value" lines, a line
// with "---", and the text. The text is a small Markdown subset: "## heading",
// "### heading", "- item", "1. item", "| table | row |", **bold** and
// [text](link). A blank line starts a new paragraph.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../content/', import.meta.url));

export function parseEntries(text) {
  return text.split(/^=== /m).slice(1).map((chunk) => {
    const lines = chunk.split('\n');
    const entry = { slug: lines[0].trim() };
    const cut = lines.indexOf('---');
    if (cut < 1) throw new Error(`Content entry "${entry.slug}" has no "---" line`);
    for (const line of lines.slice(1, cut)) {
      const m = line.match(/^([a-z_]+):\s*(.*)$/);
      if (m) entry[m[1]] = m[2].trim();
    }
    entry.body = lines.slice(cut + 1).join('\n').trim();
    return entry;
  });
}

const load = (name) => parseEntries(readFileSync(`${DIR}${name}.md`, 'utf8'));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g, '<a href="$2">$1</a>');

export function toHtml(md) {
  const out = [];
  let para = [], list = null, table = null;
  const flush = () => {
    if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`);
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`);
    if (table) {
      const row = (cells, tag) => `<tr>${cells.map((c) => `<${tag}>${inline(c)}</${tag}>`).join('')}</tr>`;
      out.push(`<table><thead>${row(table[0], 'th')}</thead><tbody>${table.slice(1).map((r) => row(r, 'td')).join('')}</tbody></table>`);
    }
    para = []; list = null; table = null;
  };
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    let m;
    if (!line) flush();
    else if ((m = line.match(/^(#{2,3}) (.*)$/))) { flush(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); }
    else if ((m = line.match(/^(?:-|(\d+)\.) (.*)$/))) {
      const tag = m[1] ? 'ol' : 'ul';
      if (!list || list.tag !== tag) { flush(); list = { tag, items: [] }; }
      list.items.push(m[2]);
    } else if (/^\|.*\|$/.test(line)) {
      if (!table) { flush(); table = []; }
      table.push(line.slice(1, -1).split('|').map((c) => c.trim()));
    } else {
      if (list || table) flush();
      para.push(line);
    }
  }
  flush();
  return out.join('\n');
}

const SERVICES = {
  'tax-law': 'Tax law', 'civil-litigation': 'Civil litigation', 'corporate-law': 'Corporate law', 'property-law': 'Property law',
  'family-law': 'Family law', 'criminal-defense': 'Criminal defense', 'contract-drafting': 'Contract drafting',
  'constitutional-law': 'Constitutional law', 'intellectual-property': 'Intellectual property', 'cybercrime-fia': 'Cybercrime and FIA',
  'environmental-law': 'Environmental law', 'revenue-law': 'Revenue law',
};

const ISSUERS = {
  federal: { author: 'Government of Pakistan', publisher: 'Pakistan Code', url: 'https://www.pakistancode.gov.pk/english/index.php' },
  fbr: { author: 'Government of Pakistan', publisher: 'Federal Board of Revenue', url: 'https://www.fbr.gov.pk/Categ/Acts-Rules-Ordinances/75' },
  punjab: { author: 'Government of the Punjab', publisher: 'Punjab Laws Online', url: 'https://punjablaws.gov.pk/' },
};

const NOTE = 'This is general information as the law stood in December 2026. It is not legal advice for your case. Laws, fees and time limits change, so check the current position or speak to a lawyer before you act.';

// Author shown on the starter blogs and articles.
const ARTICLE_AUTHOR = 'Rai Afraz Nawaz Kharal';

const isDraft = (e) => e.publish === 'draft';

/** All starter rows, by table. `siteUrl` is used for the links to our own PDF guides. */
export function buildContent(siteUrl) {
  const site = siteUrl.replace(/\/$/, '');
  const acts = load('acts'), guides = load('guides'), cases = load('cases'), articles = load('articles'), blogs = load('blogs');

  // Pages that "related:" may point to. Unpublished cases are left out.
  const titles = new Map();
  for (const [prefix, list] of [['/e-library/', acts], ['/e-library/', guides], ['/case-law/', cases], ['/articles/', articles], ['/blog/', blogs]]) {
    for (const e of list) if (!isDraft(e)) titles.set(prefix + e.slug, e.title);
  }
  const related = (e, heading) => {
    const items = (e.related || '').split(',').map((s) => s.trim()).filter(Boolean).map((r) => {
      if (SERVICES[r]) return `- [${SERVICES[r]}: how we can help](/services/${r})`;
      return titles.has(r) ? `- [${titles.get(r)}](${r})` : null;
    }).filter(Boolean);
    return items.length ? `\n\n## ${heading}\n${items.join('\n')}` : '';
  };

  // Cover pictures that are part of the website: public/images/covers and public/library/covers.
  const articleCover = (e) => `${site}/images/covers/${e.slug}.jpg`;
  const actCover = (e) => `${site}/library/covers/${e.slug}.jpg`;

  const article = (e) => ({
    title: e.title, slug: e.slug, category: e.category, excerpt: e.excerpt,
    content: toHtml(`${e.body}${related(e, 'Related pages')}\n\n**Please note:** ${NOTE}`),
    content_format: 'html', author: ARTICLE_AUTHOR, published: !isDraft(e),
    tags: (e.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
    seo_description: e.excerpt, seo_keywords: e.tags || null, cover_image: articleCover(e),
  });

  // PDFs that are part of the website (public/library, public/case-files, public/guides).
  const file = (e) => (e.pdf ? { file_url: `${site}${e.pdf}`, pages: Number(e.pages), file_size: Number(e.size) } : null);
  // When our PDF is only a summary, the page also links to the official text.
  const officialText = (e) => (/-summary\.pdf$/.test(e.pdf || '') ? `\n\n[Read the full official text](${e.source})` : '');

  const act = (e) => {
    const from = ISSUERS[e.issuer];
    if (!from) throw new Error(`Unknown issuer for "${e.slug}"`);
    return {
      title: e.title, slug: e.slug, category: e.category, year: Number(e.year), language: 'English',
      author: from.author, publisher: from.publisher, file_url: e.source || from.url, ...file(e), cover_url: actCover(e),
      description: `${e.body}${officialText(e)}${related(e, 'Related pages')}`, featured: e.featured === 'yes', published: !isDraft(e),
    };
  };
  const guide = (e) => ({
    title: e.title, slug: e.slug, category: e.category, year: Number(e.year), language: 'English',
    author: 'Rai & Associates', publisher: 'Rai & Associates', ...file(e), cover_url: `${site}${e.pdf.replace(/\.pdf$/, '.jpg')}`,
    description: `${e.body}${related(e, 'Related pages')}`, featured: e.featured === 'yes', published: !isDraft(e),
  });
  const caseLaw = (e) => ({
    title: e.title, slug: e.slug, citation: e.citation, court: e.court, year: Number(e.year), category: e.category,
    parties: e.parties || null, judges: e.judges || null, decision_date: e.decision_date || null,
    summary: `${e.body}${related(e, 'Related pages')}`, file_url: file(e)?.file_url ?? null, published: !isDraft(e),
  });

  // Items added before their PDF was: { slug, from: the link they were added with, to: new values }.
  const files = {
    library_books: acts.filter((e) => e.pdf).map((e) => ({
      slug: e.slug, from: e.source || ISSUERS[e.issuer].url, to: file(e), append: officialText(e),
    })),
    case_laws: cases.filter((e) => e.pdf).map((e) => ({ slug: e.slug, from: null, to: { file_url: file(e).file_url } })),
  };

  // Covers for items added before they had one: { slug, field, url, replaces }. "replaces" is an
  // automatic cover (old_cover in the content file) that the new one may take the place of.
  const covers = {
    library_books: acts.map((e) => ({ slug: e.slug, field: 'cover_url', url: actCover(e), replaces: e.old_cover || null })),
    blog_articles: articles.map((e) => ({ slug: e.slug, field: 'cover_image', url: articleCover(e), replaces: null })),
    blog_posts: blogs.map((e) => ({ slug: e.slug, field: 'cover_image', url: articleCover(e), replaces: null })),
  };

  // Changes made after publishing: { id, table, slug, field, from, to } with the wording as stored
  // in the database, or { id, table, slug, hide: true } for an item to unpublish until it is checked.
  const corrections = JSON.parse(readFileSync(`${DIR}corrections.json`, 'utf8')).map((c) => {
    if (c.hide) return c;
    return c.table === 'library_books'
      ? { ...c, field: 'description' } : { ...c, field: 'content', from: inline(c.from), to: inline(c.to) };
  });

  // The starter blogs and articles were first published under the firm's name.
  const authors = { from: 'Rai & Associates', to: ARTICLE_AUTHOR, slugs: { blog_articles: articles.map((e) => e.slug), blog_posts: blogs.map((e) => e.slug) } };

  return {
    files, covers, corrections, authors,
    library_books: [...guides.map(guide), ...acts.map(act)],
    case_laws: cases.map(caseLaw),
    blog_articles: articles.map(article),
    blog_posts: blogs.map(article),
  };
}
