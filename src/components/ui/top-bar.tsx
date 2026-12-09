import { Image } from 'expo-image';
import { Link, router, useIsFocused, usePathname, useSegments, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { isHovered } from '@/components/ui/press';
import { OnFill, Radius, Size, Space, TopBarHeight, TypeScale } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useSchemeName, useTheme } from '@/hooks/use-theme';
import { useAppStore } from '@/lib/store';

/** The four sections of the site, in the order the phone's tab bar has them. */
export const SECTIONS: readonly { href: Href & string; label: string }[] = [
  { href: '/', label: 'Home' },
  { href: '/map', label: 'Sites' },
  { href: '/logbook', label: 'Logbook' },
  { href: '/field-guide', label: 'Field guide' },
];

/**
 * The section a page belongs to, for the top bar's current link: a species is in the field guide, a site in
 * Sites, a page of the log in the Logbook. Null for a page of its own (You, help, credits).
 */
export function sectionOf(pathname: string): string | null {
  if (pathname === '/' || pathname === '/index') return '/';
  if (pathname === '/map' || pathname.startsWith('/site/')) return '/map';
  if (pathname === '/logbook' || pathname.startsWith('/dive/') || pathname.startsWith('/sighting/')) return '/logbook';
  if (pathname === '/field-guide' || pathname.startsWith('/species/') || pathname.startsWith('/rewards')) return '/field-guide';
  return null;
}

/** The app's own address for the static web logo (public/icon-192.png): the manta on lagoon. */
const LOGO = { uri: '/icon-192.png' };

/**
 * The web's top bar at medium and wide (docs/design.md, "On the web"): a white bar with a hairline under it,
 * the ScubaGo mark, the four sections as links (the current one in tint, underlined by a bar), and on the
 * right the coral "Log a dive" button and the diver's own button (their initial once signed in). It stays at
 * the top while the page scrolls under it. The island explorer has no bar: it is the whole window.
 */
export function TopBar() {
  const theme = useTheme();
  // The page under a dialog keeps its own section lit: the address is the dialog's while it is open.
  const address = usePathname();
  const focused = useIsFocused();
  const [pathname, setPathname] = useState(address);
  if (focused && pathname !== address) setPathname(address);
  // On a tab, a section link is a plain tab switch. dismissTo there would be aimed at the tab navigator, which has no
  // POP_TO, so the click would do nothing (expo-router 58). Over a page or a dialog it closes back to the section.
  const onTabs = (useSegments() as readonly string[])[0] === '(tabs)';
  const { gutter, maxWidth, wide } = useLayout();
  if (pathname === '/explore') return null;
  const current = sectionOf(pathname);
  return (
    <View role="banner" style={[styles.bar, { backgroundColor: theme.backgroundElement, borderBottomColor: theme.rule }]}>
      <View style={[styles.inner, { maxWidth: maxWidth + 2 * gutter, paddingHorizontal: gutter }]}>
        <Link href="/" dismissTo={!onTabs} asChild>
          <Pressable accessibilityLabel="ScubaGo, home" style={styles.brand}>
            <Image source={LOGO} style={styles.logo} accessibilityIgnoresInvertColors />
            {wide ? <Text style={[TypeScale.title, { color: theme.text }]}>ScubaGo</Text> : null}
          </Pressable>
        </Link>
        <View role="navigation" aria-label="Sections" style={styles.links}>
          {SECTIONS.map((s) => (
            <SectionLink key={s.href} href={s.href} label={s.label} current={current === s.href} dismiss={!onTabs} />
          ))}
        </View>
        <View style={styles.end}>
          <Button title="Log a dive" variant="log" size="md" icon="plus" onPress={() => router.push('/log/new')} />
          <AccountButton current={pathname === '/you'} />
        </View>
      </View>
    </View>
  );
}

/**
 * A section of the site: a real link (it opens in a new tab with a middle or Cmd click). On a tab it switches tabs;
 * over a page or a dialog (`dismiss`) it goes back to that section rather than stacking a second copy of it over the page.
 */
function SectionLink({ href, label, current, dismiss }: { href: Href & string; label: string; current: boolean; dismiss: boolean }) {
  const theme = useTheme();
  return (
    <Link href={href} dismissTo={dismiss} asChild>
      <Pressable aria-current={current ? 'page' : undefined} accessibilityLabel={label} style={styles.link}>
        {(state) => {
          const hover = isHovered(state);
          return (
            <>
              <View style={[styles.linkPill, { backgroundColor: hover && !current ? theme.hover : 'transparent' }]}>
                <Text numberOfLines={1} style={[TypeScale.bodyStrong, { color: current ? theme.tint : hover ? theme.text : theme.textSecondary }]}>
                  {label}
                </Text>
              </View>
              <View style={[styles.underline, { backgroundColor: current ? theme.tint : 'transparent' }]} />
            </>
          );
        }}
      </Pressable>
    </Link>
  );
}

/** The diver's own page: their initial on lagoon once signed in, a person otherwise. */
function AccountButton({ current }: { current: boolean }) {
  const theme = useTheme();
  const scheme = useSchemeName();
  const user = useAppStore((s) => s.user);
  const initial = user?.username?.trim().charAt(0).toUpperCase();
  const onPress = (e: { preventDefault: () => void; nativeEvent?: unknown }) => {
    // A plain click opens the page here (a second click on it doesn't stack it twice); a Cmd or middle click is the browser's.
    const m = (e.nativeEvent ?? e) as { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; button?: number };
    if (m.metaKey || m.ctrlKey || m.shiftKey || (m.button ?? 0) !== 0) return;
    e.preventDefault();
    if (!current) router.push('/you');
  };
  return (
    <Link href="/you" asChild onPress={onPress}>
      <Pressable accessibilityLabel={user ? `You, signed in as ${user.username}` : 'You'} aria-current={current ? 'page' : undefined} style={styles.account}>
        {(state) => (
          <View
            style={[
              styles.avatar,
              initial
                ? { backgroundColor: theme.lagoon }
                : { backgroundColor: isHovered(state) || current ? theme.backgroundSelected : theme.hover },
              current && { borderColor: theme.tint, borderWidth: 2 },
            ]}>
            {initial ? (
              <Text style={[TypeScale.bodyStrong, { color: OnFill[scheme].lagoon }]}>{initial}</Text>
            ) : (
              <Icon name="account" size={Size.icon} color={theme.text} />
            )}
          </View>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: TopBarHeight,
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
  inner: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s6,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s2,
    minHeight: Size.hit,
  },
  logo: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
  },
  links: {
    flex: 1,
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: Space.s1,
  },
  link: {
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  linkPill: {
    paddingHorizontal: Space.s3,
    minHeight: Size.chip,
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  underline: {
    position: 'absolute',
    left: Space.s3,
    right: Space.s3,
    bottom: 0,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  end: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
  },
  account: {
    width: Size.hit,
    height: Size.hit,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
