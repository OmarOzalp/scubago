/**
 * Writes the website's public/sitemap.xml and public/robots.txt from src/lib/site-meta.ts (every
 * species page and every curated site page, plus the fixed public pages). Run after adding species
 * or curated sites: `npx tsx scripts/make-site-files.ts`. A test fails while the files are stale.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { robotsTxt, sitemapXml } from '../src/lib/site-meta';

const publicDir = join(__dirname, '..', 'public');
writeFileSync(join(publicDir, 'sitemap.xml'), sitemapXml());
writeFileSync(join(publicDir, 'robots.txt'), robotsTxt());
console.log('wrote public/sitemap.xml and public/robots.txt');
