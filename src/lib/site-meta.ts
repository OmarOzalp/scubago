/**
 * What the public website says about each page to browsers, search engines and link previews: its
 * title ("Grey Reef Shark · ScubaGo"), a description, the canonical https://scuba-go.com address,
 * whether it is worth indexing, and the share image. Pure: the root layout draws it into <head>
 * (src/components/site-meta/site-meta.tsx), and scripts/make-site-files.ts writes the sitemap from it.
 *
 * Only pages with the same content for everyone are indexed: home, the field guide and each
 * species, the sites and each curated site, how ScubaGo works, the credits. A diver's own log, dives,
 * sightings, rewards and the forms are theirs alone and say so (noindex).
 */
import { SEED_SITES, SITES_BY_ID } from '@/data/sites';
import { CATALOG, CATALOG_BY_ID, UNLISTED_ID } from '@/lib/catalog';
import { BADGES, COLLECTIONS } from '@/lib/rewards';

/** The site's own address: canonical links, the sitemap and the share image all use it. */
export const SITE_ORIGIN = 'https://scuba-go.com';
export const SITE_NAME = 'ScubaGo';

/** The link-preview image (public/og-image.jpg): a render of the island with the name, 1200 x 630. */
export const SHARE_IMAGE = { path: '/og-image.jpg', width: 1200, height: 630, alt: 'A ScubaGo island in a turquoise sea, with the ScubaGo name' } as const;

const HOME_DESCRIPTION =
  'Log your dives and the animals you meet, and each species you find comes to live on your own 3D island. A free dive log for the web and your phone.';

export interface PageMeta {
  /** The whole <title>. */
  title: string;
  description: string;
  /** The canonical address (indexed pages only). */
  canonical?: string;
  index: boolean;
}

const titled = (name: string) => `${name} · ${SITE_NAME}`;
const page = (name: string, description: string, path: string | null): PageMeta => ({
  title: titled(name),
  description,
  ...(path ? { canonical: SITE_ORIGIN + path, index: true } : { index: false }),
});
const PRIVATE = 'Your own dive log in ScubaGo.';

/** A description cut to about one search-result snippet, at a word. */
function snippet(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** The fixed pages, by address. `null` path: not indexed. */
const FIXED: Record<string, [name: string, description: string, indexed: boolean]> = {
  '/map': ['Dive sites', 'The world’s dive sites in ScubaGo: what lives at each, how deep it goes, and what divers have seen there.', true],
  '/field-guide': ['Field guide', `${CATALOG.filter((s) => s.id !== UNLISTED_ID).length} sharks, rays, turtles, whales and reef animals in ScubaGo’s field guide, each drawn as a hand-tinted plate.`, true],
  '/help': ['How ScubaGo works', 'How ScubaGo works: log a dive, find species, raise islands, earn badges, and keep your log safe with an account.', true],
  '/credits': ['Data & credits', 'Where ScubaGo’s species, photos, dive sites and sighting data come from, and their licences.', true],
  '/logbook': ['Logbook', PRIVATE, false],
  '/explore': ['Explore your ocean', PRIVATE, false],
  '/you': ['You', PRIVATE, false],
  '/auth': ['Sign in', 'Sign in to ScubaGo to back up your dive log and see it on any device.', false],
  '/log/new': ['Log a dive', PRIVATE, false],
  '/add-site': ['Add a dive site', PRIVATE, false],
  '/verify': ['Buddy code', PRIVATE, false],
  '/inspect': ['A closer look', PRIVATE, false],
  '/dive/edit': ['Edit page', PRIVATE, false],
  '/dive/sign': ['Buddy signature', PRIVATE, false],
  '/dive/count': ['Dives before ScubaGo', PRIVATE, false],
  '/rewards': ['Rewards', PRIVATE, false],
  '/rewards/passport': ['Passport', PRIVATE, false],
  '/rewards/islands': ['Your islands', PRIVATE, false],
  '/perf': ['Performance report', PRIVATE, false],
  '/design': ['Design', 'ScubaGo’s design system.', false],
};

/** The metadata for a page, from its address (`/species/grey-reef-shark`, `/dive/[id]` on a pre-rendered template). */
export function pageMeta(pathname: string): PageMeta {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
  if (path === '/') return { title: `${SITE_NAME} · A dive log that comes alive`, description: HOME_DESCRIPTION, canonical: `${SITE_ORIGIN}/`, index: true };
  const fixed = FIXED[path];
  if (fixed) return page(fixed[0], fixed[1], fixed[2] ? path : null);
  const [, section, id, more] = path.split('/');
  const known = id && !id.startsWith('[') ? decodeURIComponent(id) : undefined;
  if (section === 'species' && !more) {
    const species = known && known !== UNLISTED_ID ? CATALOG_BY_ID.get(known) : undefined;
    if (species) return page(species.commonName, snippet(`${species.commonName} (${species.scientificName}): ${species.blurb}`), path);
    return page('Species', 'A species in ScubaGo’s field guide.', null);
  }
  if (section === 'site' && !more) {
    const site = known ? SITES_BY_ID.get(known) : undefined;
    // Every site has a page; the curated ones are the ones worth a search engine's time (the rest are map pins).
    const curated = !!site && SEED_SITES.some((s) => s.id === site.id);
    if (site) return page(site.name, snippet(`${site.name}, ${site.region}, ${site.country}. ${site.blurb}`), curated ? path : null);
    return page('Dive site', 'A dive site in ScubaGo.', null);
  }
  if (section === 'dive' && !more) return page('A page of your log', PRIVATE, null);
  if (section === 'sighting' && !more) return page('A sighting', PRIVATE, null);
  if (section === 'rewards' && id === 'collections' && more) {
    const set = COLLECTIONS.find((c) => c.id === more);
    return page(set ? set.title : 'A set', PRIVATE, null);
  }
  if (section === 'rewards' && !more) {
    const badge = BADGES.find((b) => b.id === known);
    return page(badge ? badge.title : 'A badge', PRIVATE, null);
  }
  return { title: titled('Page not found'), description: 'There’s no page at this address.', index: false };
}

/** Every address the sitemap lists, in order: the fixed public pages, each species, each curated site. */
export function indexedPaths(): string[] {
  const fixed = ['/', ...Object.entries(FIXED).filter(([, [, , indexed]]) => indexed).map(([path]) => path)];
  const species = CATALOG.filter((s) => s.id !== UNLISTED_ID).map((s) => `/species/${s.id}`);
  const sites = SEED_SITES.filter((s) => SITES_BY_ID.has(s.id)).map((s) => `/site/${s.id}`);
  return [...fixed, ...species, ...sites];
}

/** public/sitemap.xml (scripts/make-site-files.ts writes it; a test keeps it up to date). */
export function sitemapXml(): string {
  const urls = indexedPaths().map((path) => `  <url><loc>${SITE_ORIGIN}${path === '/' ? '/' : path}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/** public/robots.txt: everything may be crawled (private pages carry noindex), and where the sitemap is. */
export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The <head> tags for a page: title, description, canonical, robots, Open Graph and Twitter card. */
export function headTags(meta: PageMeta): string {
  const image = SITE_ORIGIN + SHARE_IMAGE.path;
  const tags: [string, string, string][] = [
    ['name', 'description', meta.description],
    ['name', 'robots', meta.index ? 'index, follow' : 'noindex, follow'],
    ['property', 'og:site_name', SITE_NAME],
    ['property', 'og:type', 'website'],
    ['property', 'og:title', meta.title],
    ['property', 'og:description', meta.description],
    ...(meta.canonical ? [['property', 'og:url', meta.canonical] as [string, string, string]] : []),
    ['property', 'og:image', image],
    ['property', 'og:image:width', String(SHARE_IMAGE.width)],
    ['property', 'og:image:height', String(SHARE_IMAGE.height)],
    ['property', 'og:image:alt', SHARE_IMAGE.alt],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', meta.title],
    ['name', 'twitter:description', meta.description],
    ['name', 'twitter:image', image],
    ['name', 'twitter:image:alt', SHARE_IMAGE.alt],
  ];
  return [
    `<title>${escape(meta.title)}</title>`,
    ...(meta.canonical ? [`<link rel="canonical" href="${escape(meta.canonical)}"/>`] : []),
    ...tags.map(([key, name, content]) => `<meta ${key}="${name}" content="${escape(content)}" data-site-meta=""/>`),
  ].join('');
}

/** A pre-rendered page's HTML with its head tags (any earlier ones replaced), right after <head>. */
export function withHeadTags(html: string, meta: PageMeta): string {
  const clean = html.replace(/<title>[^<]*<\/title>/g, '').replace(/<link rel="canonical"[^>]*>/g, '').replace(/<meta [^>]*data-site-meta=""[^>]*>/g, '');
  return clean.replace(/<head>/, `<head>${headTags(meta)}`);
}

/** The address a file of the static build is served at: 'species/x.html' is '/species/x', 'index.html' '/'. */
export function addressOfFile(file: string): string {
  const path = `/${file.replace(/\\/g, '/').replace(/\.html$/, '')}`;
  return path === '/index' ? '/' : path.replace(/\/index$/, '');
}

/**
 * The faces worth fetching before the app's scripts: the titles (Fraunces 600) and Figtree's reading,
 * row and button weights. The rest (Fraunces 500 and its italic, Figtree 800, Courier Prime's stamps)
 * load when a page uses them; preloaded, all eight (452 KB of TTF) went ahead of the scripts the page
 * needs to work.
 */
export const FIRST_PAINT_FONTS = ['Fraunces_600SemiBold', 'Figtree_500Medium', 'Figtree_600SemiBold', 'Figtree_700Bold'] as const;

/** A pre-rendered page's HTML without the font preloads the first paint does not need. */
export function withFirstPaintFonts(html: string): string {
  return html.replace(/<link rel="preload" href="([^"]+\.(?:ttf|otf|woff2?))" as="font"[^>]*>/g, (tag, href: string) =>
    FIRST_PAINT_FONTS.some((face) => href.includes(`/${face}.`)) ? tag : '');
}
