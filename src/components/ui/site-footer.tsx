import { Link, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isHovered } from '@/components/ui/press';
import { PageLayout, Size, Space, TypeScale } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';

const LINKS: { href: Href & string; label: string }[] = [
  { href: '/help', label: 'How ScubaGo works' },
  { href: '/credits', label: 'Data & credits' },
];

/**
 * The website's footer (medium and wide), at the end of a page that scrolls: a hairline, ScubaGo and the
 * year, and the pages about the app. A phone has none (You holds the same links).
 */
export function SiteFooter() {
  const theme = useTheme();
  const { gutter, breakpoint } = useLayout();
  const year = new Date().getFullYear();
  return (
    <View role="contentinfo" style={[styles.footer, { borderTopColor: theme.rule }]}>
      <View style={[styles.inner, { maxWidth: PageLayout[breakpoint].maxWidth + 2 * gutter, paddingHorizontal: gutter }]}>
        <Text style={[TypeScale.footnote, { color: theme.textSecondary }]}>ScubaGo · {year}</Text>
        <View style={styles.links}>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} asChild>
              <Pressable style={styles.link}>
                {(state) => <Text style={[TypeScale.footnoteStrong, { color: isHovered(state) ? theme.tint : theme.textSecondary }, isHovered(state) && styles.underline]}>{l.label}</Text>}
              </Pressable>
            </Link>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    marginTop: 'auto',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inner: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.s4,
    paddingVertical: Space.s5,
  },
  links: {
    flexDirection: 'row',
    gap: Space.s6,
  },
  link: {
    minHeight: Size.hit,
    justifyContent: 'center',
  },
  underline: {
    textDecorationLine: 'underline',
  },
});
