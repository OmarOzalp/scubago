/**
 * After `expo export -p web`: writes each pre-rendered page's <title>, description, canonical,
 * robots and link-preview tags into its HTML (src/lib/site-meta.ts), so search engines and link
 * previews read them without running the app; and keeps only the first paint's fonts preloaded (the
 * others load when a page uses them). `npm run build:web` runs it on dist/.
 *
 *   npx tsx scripts/site-head.ts dist
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { addressOfFile, pageMeta, withFirstPaintFonts, withHeadTags } from '../src/lib/site-meta';

const dist = process.argv[2] ?? 'dist';

function* pages(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== '_expo' && name !== 'assets') yield* pages(full);
    } else if (name.endsWith('.html')) yield full;
  }
}

let count = 0;
for (const file of pages(dist)) {
  const html = readFileSync(file, 'utf8');
  writeFileSync(file, withFirstPaintFonts(withHeadTags(html, pageMeta(addressOfFile(relative(dist, file))))));
  count++;
}
console.log(`site-head: wrote the head tags of ${count} pages in ${dist}`);
