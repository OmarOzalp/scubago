import { router, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { createContext, use, useEffect, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import { TopBar } from '@/components/ui/top-bar';
import { useSurface } from '@/components/ui/surface';
import { DialogWidth, Radius, Scrim, Size, Space, TypeScale } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';

/**
 * The routes that open over the page (a sheet on a phone): on a website, centred dialogs with a scrim
 * (src/app/_layout.tsx makes them transparent there, so the page stays under them).
 */
export const DIALOG_ROUTES = ['log/new', 'add-site', 'auth', 'inspect', 'verify', 'dive/edit', 'dive/sign', 'dive/count'] as const;
/** The dialogs a little wider (the Log flow's grid of animals, the 3D viewer); these also take the window's height. */
const WIDE_DIALOGS = new Set<string>(['log/new', 'inspect']);
/** Dialogs with a list or a form that fills them: as tall as the window allows, whatever is in them. */
const TALL_DIALOGS = new Set<string>(['log/new', 'inspect', 'add-site', 'dive/edit']);

export const isDialogRoute = (name: string) => (DIALOG_ROUTES as readonly string[]).includes(name);

/** What a pushed page's stack bar held, for the page to show at the top of its own column on a website (Screen). */
export type PageChrome = { back: { label: string; onPress: () => void } | null; actions: ReactNode };
const PageChromeContext = createContext<PageChrome | null>(null);
/** The back link and the bar's actions of the page this is on, on a website; null on a phone (the stack's bar has them). */
export const usePageChrome = () => use(PageChromeContext);

/** The bits of a route's stack options the frame reads (a modal's title, its header buttons). */
type FrameOptions = {
  title?: string;
  headerLeft?: (props: { tintColor?: string; canGoBack?: boolean; label?: string }) => ReactNode;
  headerRight?: (props: { tintColor?: string; canGoBack?: boolean }) => ReactNode;
};
type FrameNavigation = { canGoBack: () => boolean; goBack: () => void; isFocused: () => boolean };

/** Where each pushed page goes back to when there is nothing under it (it was opened from a link). */
function homeOf(name: string): { label: string; href: '/' | '/map' | '/logbook' | '/field-guide' } {
  if (name.startsWith('site/')) return { label: 'Sites', href: '/map' };
  if (name.startsWith('dive/') || name.startsWith('sighting/')) return { label: 'Logbook', href: '/logbook' };
  if (name.startsWith('species/') || name.startsWith('rewards/')) return { label: 'Field guide', href: '/field-guide' };
  return { label: 'Home', href: '/' };
}

/** The tab screens' names in the browser's tab (the window title). */
const TAB_TITLES: Record<string, string> = { '/map': 'Dive sites', '/logbook': 'Logbook', '/field-guide': 'Field guide', '/explore': 'Explore your ocean' };
/** Pages whose stack title is left empty (they print their own name) and say nothing better themselves. */
const ROUTE_TITLES: Record<string, string> = { 'rewards/islands': 'Your islands', 'rewards/passport': 'Passport', 'rewards/index': 'Badges', 'dive/[id]': 'Logbook page', 'sighting/[id]': 'Sighting', '+not-found': 'Page not found' };

/** "Whale Shark · ScubaGo": the page's own title first, as a browser tab shows it; Home is just ScubaGo. */
export function documentTitle(routeName: string, optionsTitle: string | undefined, pathname: string): string {
  const own = routeName === '(tabs)' ? TAB_TITLES[pathname] : optionsTitle?.trim() || ROUTE_TITLES[routeName];
  return own ? `${own} · ScubaGo` : 'ScubaGo · your dive log and island';
}

/** The window title of the page on show (Head only speaks for the focused screen). */
function DocumentTitle({ routeName, title }: { routeName: string; title?: string }) {
  const pathname = usePathname();
  return (
    <Head>
      <title>{documentTitle(routeName, title, pathname)}</title>
    </Head>
  );
}

/**
 * Every screen of the root stack, on the web (the stack's `screenLayout`). On a phone-sized window it adds
 * nothing. At medium and wide it lays the screen out as a website's page: the top bar over every page, and a
 * modal route as a centred dialog over the page it opened from. The screen keeps its place in the tree
 * whatever the width (only what is around it comes and goes), so a resize never starts it over.
 */
export function WebFrame({ route, navigation, options, children }: { route: { name: string }; navigation: FrameNavigation; options: FrameOptions; children: ReactNode }) {
  const { desktop } = useLayout();
  const title = typeof options.title === 'string' ? options.title : undefined;
  if (isDialogRoute(route.name)) {
    return (
      <Dialog name={route.name} navigation={navigation} options={options} desktop={desktop}>
        {children}
        <DocumentTitle routeName={route.name} title={title} />
      </Dialog>
    );
  }
  const pushed = route.name !== '(tabs)' && route.name !== '+not-found';
  const back = pushed
    ? navigation.canGoBack()
      ? { label: 'Back', onPress: () => navigation.goBack() }
      : (() => {
          const home = homeOf(route.name);
          return { label: home.label, onPress: () => router.replace(home.href) };
        })()
    : null;
  const chrome: PageChrome | null = desktop ? { back, actions: options.headerRight?.({ canGoBack: navigation.canGoBack() }) ?? null } : null;
  return (
    <View style={styles.fill}>
      {desktop ? <TopBar /> : null}
      <PageChromeContext value={chrome}>
        <View style={styles.fill}>{children}</View>
      </PageChromeContext>
      <DocumentTitle routeName={route.name} title={title} />
    </View>
  );
}

/** Close a dialog: back to the page under it, or Home when it was opened from a link. */
function close(navigation: FrameNavigation) {
  if (navigation.canGoBack()) navigation.goBack();
  else router.replace('/');
}

function Dialog({ name, navigation, options, desktop, children }: { name: string; navigation: FrameNavigation; options: FrameOptions; desktop: boolean; children: ReactNode }) {
  const theme = useTheme();
  const surface = useSurface('raised', Radius.xl);
  const size = useWindowDimensions();
  // Esc closes the dialog on top (the one with the focus), as a website's dialog does.
  useEffect(() => {
    if (!desktop || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && navigation.isFocused()) {
        e.preventDefault();
        close(navigation);
      }
    };
    globalThis.addEventListener?.('keydown', onKey);
    return () => globalThis.removeEventListener?.('keydown', onKey);
  }, [desktop, navigation]);
  const wide = WIDE_DIALOGS.has(name);
  const width = Math.min(wide ? DialogWidth.wide : DialogWidth.regular, size.width - 2 * Space.s6);
  const maxHeight = size.height - 2 * Space.s12;
  const title = typeof options.title === 'string' ? options.title : '';
  return (
    <View style={[styles.fill, desktop && styles.centre]}>
      {desktop ? <Pressable accessibilityLabel="Close" style={[StyleSheet.absoluteFill, styles.scrim]} onPress={() => close(navigation)} tabIndex={-1} /> : null}
      <View
        role={desktop ? 'dialog' : undefined}
        aria-modal={desktop ? true : undefined}
        aria-label={desktop ? title || undefined : undefined}
        style={desktop ? [surface, styles.card, { width, maxHeight, backgroundColor: theme.background }, TALL_DIALOGS.has(name) && { height: maxHeight }] : styles.fill}>
        {desktop ? (
          <View style={[styles.header, { borderBottomColor: theme.rule }]}>
            <View style={styles.side}>{options.headerLeft?.({ tintColor: theme.text, canGoBack: navigation.canGoBack() }) ?? null}</View>
            <Text accessibilityRole="header" numberOfLines={1} style={[TypeScale.headline, styles.title, { color: theme.text }]}>
              {title}
            </Text>
            <View style={[styles.side, styles.end]}>
              {options.headerRight?.({ tintColor: theme.text, canGoBack: navigation.canGoBack() }) ?? null}
              <IconButton icon="close" on="bar" accessibilityLabel="Close" onPress={() => close(navigation)} />
            </View>
          </View>
        ) : null}
        <View style={desktop ? styles.body : styles.fill}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  centre: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrim: {
    backgroundColor: Scrim,
  },
  card: {
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: Size.hit + Space.s4,
    paddingHorizontal: Space.s3,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  side: {
    minWidth: 88,
    flexDirection: 'row',
    alignItems: 'center',
  },
  end: {
    justifyContent: 'flex-end',
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
  body: {
    flexShrink: 1,
    flexGrow: 1,
  },
});
