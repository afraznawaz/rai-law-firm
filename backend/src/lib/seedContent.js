// Adds the starter content (backend/src/content) to the database once.
//
// Runs at every start but only ever adds what was never added before:
//  - the slugs already handled are remembered in a private storage file, so an
//    item that the admin deleted or renamed does not come back;
//  - an item whose slug already exists is left as it is. The one exception is a
//    library book with an empty description, which gets the prepared one.
// Everything added can be edited or deleted in /admin like any other item.
import supabase from '../config/supabase.js';
import { env } from '../config/env.js';
import { buildContent } from './content.js';
import { broadcast } from './live.js';

const BUCKET = 'site-data';
const FILE = 'seeded-content.json';
const RESOURCE = { library_books: 'library', case_laws: 'caselaws', blog_articles: 'blog-articles', blog_posts: 'blog' };

// { table: [slug, ...] }. Throws when the record can't be read, so that nothing is added twice.
async function readDone() {
  const { data: bucket, error } = await supabase.storage.getBucket(BUCKET);
  if (error && !/not found/i.test(error.message)) throw error;
  if (!bucket) {
    const made = await supabase.storage.createBucket(BUCKET, { public: false });
    if (made.error) throw made.error;
    return {};
  }
  const { data: files, error: listError } = await supabase.storage.from(BUCKET).list('', { search: FILE });
  if (listError) throw listError;
  if (!files.some((f) => f.name === FILE)) return {};
  const { data, error: readError } = await supabase.storage.from(BUCKET).download(FILE);
  if (readError) throw readError;
  return JSON.parse(await data.text());
}

async function writeDone(done) {
  const { error } = await supabase.storage.from(BUCKET)
    .upload(FILE, Buffer.from(JSON.stringify(done)), { contentType: 'application/json', upsert: true, cacheControl: '0' });
  if (error) throw error;
}

async function seedTable(table, rows, start) {
  const { data: existing, error } = await supabase.from(table)
    .select(table === 'library_books' ? 'id,slug,description' : 'id,slug').in('slug', rows.map((r) => r.slug));
  if (error) throw error;
  const bySlug = new Map(existing.map((r) => [r.slug, r]));
  const added = [];
  for (const [i, row] of rows.entries()) {
    const old = bySlug.get(row.slug);
    if (old) {
      if (table === 'library_books' && !old.description) {
        const { error: e } = await supabase.from(table).update({ description: row.description }).eq('id', old.id);
        if (e) throw e;
        added.push(row.slug);
      }
      continue;
    }
    // Lists show the newest first: a second apart keeps the order of the content files.
    const at = new Date(start - i * 1000).toISOString();
    const dates = table.startsWith('blog_') ? { created_at: at, published_at: at } : { created_at: at };
    const { error: e } = await supabase.from(table).insert({ ...row, ...dates });
    if (e) throw new Error(`${row.slug}: ${e.message}`);
    added.push(row.slug);
  }
  return added;
}

export async function seedContent() {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) return;
  try {
    const content = buildContent(env.siteUrl);
    const done = await readDone();
    const start = Date.now();
    for (const [table, all] of Object.entries(content)) {
      const rows = all.filter((r) => !done[table]?.includes(r.slug));
      if (!rows.length) continue;
      try {
        const added = await seedTable(table, rows, start);
        done[table] = [...(done[table] || []), ...rows.map((r) => r.slug)];
        await writeDone(done);
        console.log(`[content] ${table}: ${added.length} items added`);
        if (added.length) broadcast(RESOURCE[table]);
      } catch (e) {
        // For example a table that was not created yet: tried again at the next start.
        console.warn(`[content] ${table}: not added (${e.message})`);
      }
    }
  } catch (e) {
    console.warn(`[content] starter content not added: ${e.message}`);
  }
}
