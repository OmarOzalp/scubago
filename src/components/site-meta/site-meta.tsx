import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { pageMeta, SHARE_IMAGE, SITE_ORIGIN } from '@/lib/site-meta';

/**
 * Keeps the browser's <head> right as the diver moves between pages on the web: the tab's title,
 * and the description, canonical, robots and link-preview tags (src/lib/site-meta.ts). A direct load
 * already has them: scripts/site-head.ts writes each pre-rendered page's into its HTML at build time,
 * so a search engine or a link preview reads them without running the app. Nothing on a phone.
 */
export function SiteMeta() {
  const pathname = usePathname();
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const meta = pageMeta(pathname);
    document.title = meta.title;
    const set = (selector: string, value: string | undefined) => {
      const tag = document.head.querySelector(selector);
      if (tag) tag.setAttribute(selector.startsWith('link') ? 'href' : 'content', value ?? '');
    };
    set('meta[name="description"]', meta.description);
    set('meta[name="robots"]', meta.index ? 'index, follow' : 'noindex, follow');
    set('meta[property="og:title"]', meta.title);
    set('meta[property="og:description"]', meta.description);
    set('meta[name="twitter:title"]', meta.title);
    set('meta[name="twitter:description"]', meta.description);
    set('meta[property="og:image"]', SITE_ORIGIN + SHARE_IMAGE.path);
    // A canonical address only for a page that has one: elsewhere it would claim the wrong page.
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (meta.canonical) {
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      canonical.setAttribute('href', meta.canonical);
    } else canonical?.remove();
  }, [pathname]);
  return null;
}
