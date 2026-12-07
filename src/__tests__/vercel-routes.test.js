import { describe, expect, test } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';

/**
 * vercel.json sends an address the static build has no file for to the page that draws it (a dive,
 * a sighting, an imported site...). Each rule is a plain `/a/:param` pattern, tried in order, the
 * first that matches winning, so where it lands does not depend on regular-expression features
 * (lookaheads) or on whether the host checks its files before its rewrites: a fixed page such as
 * /dive/edit is named before /dive/:id. If the host answered a dive's address with another page's
 * HTML (the 404 page, say), React could not take it over and threw error #418.
 */
const ROOT = path.resolve(process.cwd());
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const APP = path.join(ROOT, 'src', 'app');

/** Every page the app has, as its address pattern ('/dive/[id]', '/species/[id]', '/rewards/passport'...). */
function routes(dir = APP, prefix = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      const segment = /^\(.*\)$/.test(entry.name) ? '' : `/${entry.name}`;
      out.push(...routes(path.join(dir, entry.name), prefix + segment));
    } else if (/\.tsx$/.test(entry.name) && !entry.name.startsWith('_') && !entry.name.startsWith('+')) {
      const name = entry.name.replace(/\.tsx$/, '');
      out.push(name === 'index' ? prefix || '/' : `${prefix}/${name}`);
    }
  }
  return out;
}
const PAGES = new Set(routes());

/** Where the host sends a path: the first rewrite whose source matches, or the path itself. */
function rewrite(url) {
  for (const { source, destination } of config.rewrites) {
    const names = [];
    const re = new RegExp(`^${source.replace(/:(\w+)/g, (_, name) => { names.push(name); return '([^/]+)'; })}$`);
    const m = re.exec(url);
    if (m) return names.reduce((to, name, i) => to.replace(`:${name}`, m[i + 1]), destination);
  }
  return url;
}

describe('vercel.json rewrites', () => {
  test('are plain patterns: no regular expressions to be read differently by the host', () => {
    for (const { source } of config.rewrites) expect(source).toMatch(/^(\/([\w-]+|:\w+))+$/);
  });

  test('land every address on the page that draws it', () => {
    const cases = {
      '/dive/d-mxdfhhf6-0pv3xk': '/dive/[id]',
      '/dive/edit': '/dive/edit',
      '/dive/sign': '/dive/sign',
      '/dive/count': '/dive/count',
      '/sighting/s-abc': '/sighting/[id]',
      '/site/osm-node-123': '/site/[id]',
      '/species/a-new-one': '/species/[id]',
      '/rewards/first-dive': '/rewards/[badge]',
      '/rewards/passport': '/rewards/passport',
      '/rewards/islands': '/rewards/islands',
      '/rewards/collections/set-reef-sharks': '/rewards/collections/[id]',
    };
    for (const [url, page] of Object.entries(cases)) {
      expect([url, rewrite(url)]).toEqual([url, page]);
      expect(PAGES.has(page)).toBe(true);
    }
  });

  test('send a fixed page to itself, whatever comes after it in the list', () => {
    for (const page of PAGES) if (!page.includes('[')) expect(rewrite(page)).toBe(page);
  });
});
