// Small JSON files kept in a private Supabase Storage bucket, for data that has no database table.
import supabase from '../config/supabase.js';

const BUCKET = 'site-data';

/** The file's content, or {} when it does not exist yet. Throws when it can't be read, so that nothing is overwritten by mistake. */
export async function readSiteData(file) {
  const { data: bucket, error } = await supabase.storage.getBucket(BUCKET);
  if (error && !/not found/i.test(error.message)) throw error;
  if (!bucket) {
    const made = await supabase.storage.createBucket(BUCKET, { public: false });
    if (made.error) throw made.error;
    return {};
  }
  const { data: files, error: listError } = await supabase.storage.from(BUCKET).list('', { search: file });
  if (listError) throw listError;
  if (!files.some((f) => f.name === file)) return {};
  const { data, error: readError } = await supabase.storage.from(BUCKET).download(file);
  if (readError) throw readError;
  return JSON.parse(await data.text());
}

export async function writeSiteData(file, data) {
  const { error } = await supabase.storage.from(BUCKET)
    .upload(file, Buffer.from(JSON.stringify(data)), { contentType: 'application/json', upsert: true, cacheControl: '0' });
  if (error) throw error;
}
