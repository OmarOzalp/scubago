/**
 * What the public website tells browsers, search engines and link previews (src/lib/site-meta.ts):
 * a title per page, canonical scuba-go.com addresses, nothing personal indexed, and the sitemap,
 * robots.txt and share image in public/ kept in step with the catalogue.
 */
import { describe, expect, it } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';

import { SEED_SITES } from '@/data/sites';
import { CATALOG, UNLISTED_ID } from '@/lib/catalog';
import { addressOfFile, headTags, indexedPaths, pageMeta, robotsTxt, SHARE_IMAGE, sitemapXml, SITE_ORIGIN, withFirstPaintFonts, withHeadTags } from '@/lib/site-meta';

const PUBLIC = path.resolve(process.cwd(), 'public');

describe('page titles and descriptions', () => {
  it('names a species, a site and the fixed pages, with the site name after a middle dot', () => {
    expect(pageMeta('/species/grey-reef-shark')).toMatchObject({ title: 'Grey Reef Shark · ScubaGo', canonical: `${SITE_ORIGIN}/species/grey-reef-shark`, index: true });
    expect(pageMeta('/species/grey-reef-shark').description).toMatch(/^Grey Reef Shark \(Carcharhinus amblyrhynchos\): /);
    expect(pageMeta('/site/richelieu-rock')).toMatchObject({ title: 'Richelieu Rock · ScubaGo', canonical: `${SITE_ORIGIN}/site/richelieu-rock`, index: true });
    expect(pageMeta('/field-guide').title).toBe('Field guide · ScubaGo');
    expect(pageMeta('/')).toMatchObject({ canonical: `${SITE_ORIGIN}/`, index: true });
    expect(pageMeta('/').title).toMatch(/^ScubaGo · /);
  });

  it('keeps a diver’s own pages and the forms out of search, without a canonical', () => {
    for (const p of ['/logbook', '/dive/d-123', '/dive/[id]', '/sighting/s-1', '/you', '/auth', '/log/new', '/rewards', '/rewards/first-sighting', '/rewards/collections/set-reef-sharks', '/explore', '/perf']) {
      expect([p, pageMeta(p).index, pageMeta(p).canonical]).toEqual([p, false, undefined]);
      expect(pageMeta(p).title).toMatch(/ · ScubaGo$/);
    }
  });

  it('says plainly when there is no page, and never indexes it', () => {
    expect(pageMeta('/no-such-page')).toMatchObject({ title: 'Page not found · ScubaGo', index: false });
    expect(pageMeta('/species/not-a-species').index).toBe(false);
  });

  it('keeps every description to a search snippet', () => {
    for (const p of indexedPaths()) expect(pageMeta(p).description.length).toBeLessThanOrEqual(160);
  });
});

describe('the sitemap and robots.txt', () => {
  it('list every species and curated site page once, and nothing personal', () => {
    const paths = indexedPaths();
    expect(new Set(paths).size).toBe(paths.length);
    for (const s of CATALOG) if (s.id !== UNLISTED_ID) expect(paths).toContain(`/species/${s.id}`);
    for (const s of SEED_SITES) expect(paths).toContain(`/site/${s.id}`);
    for (const p of paths) expect(pageMeta(p).index).toBe(true);
  });

  it('are in public/ as the code makes them (npx tsx scripts/make-site-files.ts)', () => {
    expect(fs.readFileSync(path.join(PUBLIC, 'sitemap.xml'), 'utf8')).toBe(sitemapXml());
    expect(fs.readFileSync(path.join(PUBLIC, 'robots.txt'), 'utf8')).toBe(robotsTxt());
    expect(robotsTxt()).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`);
  });
});

describe('the head tags written into each pre-rendered page (scripts/site-head.ts)', () => {
  const shell = '<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/><link rel="manifest" href="/manifest.webmanifest"/></head><body><div id="root"></div></body></html>';

  it('finds each file’s address', () => {
    expect(addressOfFile('index.html')).toBe('/');
    expect(addressOfFile('species/grey-reef-shark.html')).toBe('/species/grey-reef-shark');
    expect(addressOfFile('dive/[id].html')).toBe('/dive/[id]');
    expect(addressOfFile('+not-found.html')).toBe('/+not-found');
  });

  it('puts the title, canonical, robots and preview tags in the head, escaped, once even if run twice', () => {
    const meta = pageMeta('/species/grey-reef-shark');
    const once = withHeadTags(shell, meta);
    expect(withHeadTags(once, meta)).toBe(once);
    expect(once).toContain('<title>Grey Reef Shark · ScubaGo</title>');
    expect(once).toContain(`<link rel="canonical" href="${SITE_ORIGIN}/species/grey-reef-shark"/>`);
    expect(once).toContain(`<meta property="og:image" content="${SITE_ORIGIN}${SHARE_IMAGE.path}" data-site-meta=""/>`);
    expect(once).toContain('<meta name="twitter:card" content="summary_large_image" data-site-meta=""/>');
    expect(headTags({ title: 'A "quoted" <b> & co', description: 'x', index: false })).toContain('<title>A &quot;quoted&quot; &lt;b&gt; &amp; co</title>');
    expect(withHeadTags(shell, pageMeta('/no-such-page'))).toContain('<meta name="robots" content="noindex, follow" data-site-meta=""/>');
  });
});

describe('the first load', () => {
  it('preloads only the fonts of the first paint; the others are left to load when used', () => {
    const font = (face: string) => `<link rel="preload" href="/assets/___node_modules/@expo-google-fonts/x/${face}.0123abcd.ttf" as="font" crossorigin=""/>`;
    const html = `<head>${['IMFellEnglish_400Regular', 'Alegreya_500Medium_Italic', 'AlegreyaSans_500Medium', 'AlegreyaSans_800ExtraBold'].map(font).join('')}<link rel="preload" href="/_expo/static/js/web/entry-1.js" as="script"/></head>`;
    expect(withFirstPaintFonts(html)).toBe(`<head>${font('IMFellEnglish_400Regular')}${font('AlegreyaSans_500Medium')}<link rel="preload" href="/_expo/static/js/web/entry-1.js" as="script"/></head>`);
  });
});

describe('the share image', () => {
  it('is in public/, 1200 x 630, and small enough for every link preview', () => {
    const file = path.join(PUBLIC, SHARE_IMAGE.path);
    const bytes = fs.readFileSync(file);
    expect(bytes.length).toBeLessThan(300_000);
    // The JPEG's frame header (SOF0) holds its height and width.
    const sof = bytes.indexOf(Buffer.from([0xff, 0xc0]));
    expect([bytes.readUInt16BE(sof + 7), bytes.readUInt16BE(sof + 5)]).toEqual([SHARE_IMAGE.width, SHARE_IMAGE.height]);
  });
});
