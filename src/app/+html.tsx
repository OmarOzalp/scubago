import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { PageColor } from '@/constants/page-color';
import { Breakpoints, Colors } from '@/constants/theme';

const FocusRing = { light: Colors.light.stamp, dark: Colors.dark.stamp };

// The HTML shell for the web build (`npx expo export --platform web`). Besides
// Expo's defaults it adds what a phone needs to install ScubaGo from the
// browser as a home-screen web app: a full-screen launch, the app icon, and
// `viewport-fit=cover` so the tab bar clears the iPhone home indicator. The
// icons and manifest live in `public/`. See docs/ios-distribution.md.
//
// The app's scripts and styles come in through `headNodes` and `bodyNodes`: a
// page without them is the pre-rendered HTML alone, which never starts.

export default function Root({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />

        <meta name="application-name" content="ScubaGo" />
        <meta name="apple-mobile-web-app-title" content="ScubaGo" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={PageColor.light} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={PageColor.dark} />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        {/* The build adds favicon.ico (16 and 32); a sharper icon for high-density tabs and bookmarks. */}
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
        <link rel="manifest" href="/manifest.webmanifest" />

        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: '#root { visibility: visible !important; }' }} />
        </noscript>
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

// The page's paper before the app starts (the tiles of ui/paper.web.tsx); a visible ring for whatever the keyboard reaches (the app's own
// fields draw their own); and, in a window wider than a phone, the pre-rendered page (drawn for a phone) kept
// hidden until the app has laid it out for the width and marked <html data-layout> (src/app/_layout.tsx).
const responsiveBackground = `
body { background: ${PageColor.light} url(/paper/page-light.jpg) 0 0 / 256px 150px; }
@media (prefers-color-scheme: dark) { body { background: ${PageColor.dark} url(/paper/page-dark.jpg) 0 0 / 256px 150px; } }
:focus-visible { outline: 2px solid ${FocusRing.light} !important; outline-offset: 2px; }
@media (prefers-color-scheme: dark) { :focus-visible { outline-color: ${FocusRing.dark} !important; } }
input:focus-visible, textarea:focus-visible { outline: none !important; }
@media (min-width: ${Breakpoints.medium}px) { html:not([data-layout]) #root { visibility: hidden; } }`;
