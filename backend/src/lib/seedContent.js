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

// Gives items that were added without a PDF the PDF prepared for them, once. An item
// whose link or PDF was changed in /admin in the meantime is left as it is.
async function addFiles(table, items) {
  const { data: rows, error } = await supabase.from(table)
    .select(table === 'library_books' ? 'id,slug,file_url,description' : 'id,slug,file_url').in('slug', items.map((i) => i.slug));
  if (error) throw error;
  let changed = 0;
  for (const item of items) {
    const row = rows.find((r) => r.slug === item.slug);
    if (!row || (row.file_url || null) !== item.from) continue;
    const to = { ...item.to };
    if (item.append && row.description && !row.description.includes(item.append)) {
      const at = row.description.indexOf('\n\n## Related pages');
      to.description = at < 0 ? row.description + item.append : row.description.slice(0, at) + item.append + row.description.slice(at);
    }
    const { error: e } = await supabase.from(table).update(to).eq('id', row.id);
    if (e) throw new Error(`${item.slug}: ${e.message}`);
    changed += 1;
  }
  return changed;
}

// Gives items that have no cover picture the one prepared for them, once. A cover chosen
// in /admin is left as it is.
async function addCovers(table, items) {
  const field = items[0].field;
  const { data: rows, error } = await supabase.from(table).select(`id,slug,${field}`).in('slug', items.map((i) => i.slug));
  if (error) throw error;
  let changed = 0;
  for (const item of items) {
    const row = rows.find((r) => r.slug === item.slug);
    if (!row || (row[field] && row[field] !== item.replaces)) continue;
    const { error: e } = await supabase.from(table).update({ [field]: item.url }).eq('id', row.id);
    if (e) throw new Error(`${item.slug}: ${e.message}`);
    changed += 1;
  }
  return changed;
}

// Corrects wording in an item that is already in the database, once. Only the exact
// old sentence is replaced, so text rewritten in /admin is left as it is. With "hide",
// the item is unpublished instead; it can be published again in /admin.
async function correct({ table, slug, field, from, to, hide }) {
  if (hide) {
    const { data, error } = await supabase.from(table).update({ published: false }).eq('slug', slug).eq('published', true).select('id');
    if (error) throw error;
    return data.length > 0;
  }
  const { data: rows, error } = await supabase.from(table).select(`id,${field}`).eq('slug', slug);
  if (error) throw error;
  const text = rows[0]?.[field];
  if (!text?.includes(from) || text.includes(to)) return false;
  const { error: e } = await supabase.from(table).update({ [field]: text.replace(from, () => to) }).eq('id', rows[0].id);
  if (e) throw e;
  return true;
}

// Gives the starter blogs and articles their author's name, once. An item whose
// author was changed in /admin in the meantime is left as it is.
async function setAuthor(table, slugs, from, to) {
  const { data, error } = await supabase.from(table).update({ author: to }).in('slug', slugs).eq('author', from).select('id');
  if (error) throw error;
  return data.length;
}

export async function seedContent() {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) return;
  try {
    const { files, covers, corrections, authors, ...content } = buildContent(env.siteUrl);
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
    for (const [table, all] of Object.entries(files)) {
      const key = `${table}_files`;
      const items = all.filter((i) => done[table]?.includes(i.slug) && !done[key]?.includes(i.slug));
      if (!items.length) continue;
      try {
        const changed = await addFiles(table, items);
        done[key] = [...(done[key] || []), ...items.map((i) => i.slug)];
        await writeDone(done);
        console.log(`[content] ${table}: ${changed} PDFs added`);
        if (changed) broadcast(RESOURCE[table]);
      } catch (e) {
        console.warn(`[content] ${table}: PDFs not added (${e.message})`);
      }
    }
    for (const [table, all] of Object.entries(covers)) {
      const key = `${table}_covers`;
      const items = all.filter((i) => done[table]?.includes(i.slug) && !done[key]?.includes(i.slug));
      if (!items.length) continue;
      try {
        const changed = await addCovers(table, items);
        done[key] = [...(done[key] || []), ...items.map((i) => i.slug)];
        await writeDone(done);
        console.log(`[content] ${table}: ${changed} covers added`);
        if (changed) broadcast(RESOURCE[table]);
      } catch (e) {
        console.warn(`[content] ${table}: covers not added (${e.message})`);
      }
    }
    for (const [table, all] of Object.entries(authors.slugs)) {
      const key = `${table}_authors`;
      const slugs = all.filter((s) => done[table]?.includes(s) && !done[key]?.includes(s));
      if (!slugs.length) continue;
      try {
        const changed = await setAuthor(table, slugs, authors.from, authors.to);
        done[key] = [...(done[key] || []), ...slugs];
        await writeDone(done);
        console.log(`[content] ${table}: author set on ${changed} items`);
        if (changed) broadcast(RESOURCE[table]);
      } catch (e) {
        console.warn(`[content] ${table}: author not set (${e.message})`);
      }
    }
    // Posts written in /admin before the author's full name was used, once.
    for (const table of ['blog_posts', 'blog_articles']) {
      if (done.full_name_authors?.includes(table)) continue;
      try {
        const { data, error } = await supabase.from(table).update({ author: authors.to }).eq('author', 'Rai Afraz (Advocate)').select('id');
        if (error) throw error;
        done.full_name_authors = [...(done.full_name_authors || []), table];
        await writeDone(done);
        console.log(`[content] ${table}: full author name set on ${data.length} items`);
        if (data.length) broadcast(RESOURCE[table]);
      } catch (e) {
        console.warn(`[content] ${table}: full author name not set (${e.message})`);
      }
    }
    for (const c of corrections) {
      if (!done[c.table]?.includes(c.slug) || done.corrections?.includes(c.id)) continue;
      try {
        const changed = await correct(c);
        done.corrections = [...(done.corrections || []), c.id];
        await writeDone(done);
        console.log(`[content] ${c.id}: ${changed ? 'corrected' : 'nothing to correct'}`);
        if (changed) broadcast(RESOURCE[c.table]);
      } catch (e) {
        console.warn(`[content] ${c.id}: not corrected (${e.message})`);
      }
    }
  } catch (e) {
    console.warn(`[content] starter content not added: ${e.message}`);
  }
}
