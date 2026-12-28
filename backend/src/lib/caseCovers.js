// Cover images chosen in /admin for Case Law. The case_laws table has no column for
// them, so they are kept as { caseId: link } in a private storage file.
import { readSiteData, writeSiteData } from './siteData.js';

const FILE = 'case-covers.json';
let covers = null; // read once, then kept in memory
let queue = Promise.resolve(); // one write at a time

export async function readCaseCovers() {
  if (!covers) {
    const stored = await readSiteData(FILE);
    covers ??= stored; // a cover may have been set while this was loading
  }
  return covers;
}

/** Sets (or, with null, removes) the cover of a case. Returns the link it had before. */
export function setCaseCover(id, url) {
  const run = queue.then(async () => {
    const next = { ...await readCaseCovers() };
    const old = next[id] || null;
    if (old === (url || null)) return old;
    if (url) next[id] = url; else delete next[id];
    await writeSiteData(FILE, next);
    covers = next;
    return old;
  });
  queue = run.catch(() => {});
  return run;
}
