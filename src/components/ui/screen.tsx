import { createContext, use, type ReactNode, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { TitleText } from '@/components/ui/figures';
import { Paper } from '@/components/ui/paper';
import { isHovered } from '@/components/ui/press';
import { SiteFooter } from '@/components/ui/site-footer';
import { usePageChrome, type PageChrome } from '@/components/ui/web-frame';
import { MaxContentWidth, ReadingWidth, Size, Space, TabBarOverhang, TypeScale } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';

export type ScreenProps = Omit<ScrollViewProps, 'contentContainerStyle' | 'children'> & {
  children: ReactNode;
  /**
   * tab: a tab screen (no stack bar): pads for the status bar, and leaves room for the tab bar's raised Log
   * button. pushed (default): a page under the stack's bar; its ScreenTitle sits 8 under the bar. modal: a
   * sheet under its bar title.
   */
  kind?: 'tab' | 'pushed' | 'modal';
  /** false: the children fill the screen without scrolling (a map, a FlatList of their own). */
  scroll?: boolean;
  /**
   * On a website (medium and wide): `reading` (default) keeps the column 720 wide, for a page that is read
   * (You, help, a badge); `page` lets it grow to 1200, for a page laid out for the width (Home, the field guide,
   * a species). A phone's column is the same either way.
   */
  width?: 'reading' | 'page';
  /** Extra layout for the column (the gutter, the 16 between blocks and the bottom room stay). */
  contentStyle?: StyleProp<ViewStyle>;
  /** The scroll view itself, for a form that scrolls to a field. */
  scrollRef?: Ref<ScrollViewInstance>;
};

const GutterContext = createContext<number>(Space.s4);
/** The side gutter of the screen this is in (16 on a phone, 24 or 32 on a website), for a row that bleeds to the edges. */
export const useScreenGutter = () => use(GutterContext);

/**
 * The page: a sheet of the journal's paper, safe areas, a centred column 720 wide at most with the 16 gutter, and 16
 * between blocks (a Section adds 16 more above itself, so sections are 32 apart).
 *
 * On a website (medium and wide, docs/design.md "On the web") the column is 720 or 1200 wide with a 24 or 32
 * gutter, there is no tab bar to leave room for, a pushed page starts with its back link (and the actions its
 * phone bar had), and a long page ends with the site's footer. In a dialog it fills the dialog.
 */
export function Screen({ children, kind = 'pushed', scroll = true, width = 'reading', contentStyle, scrollRef, ...scrollProps }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const chrome = usePageChrome();
  const desktop = layout.desktop;
  const gutter = desktop ? (kind === 'modal' ? Space.s6 : layout.gutter) : Space.s4;
  const top = desktop
    ? kind === 'tab' ? Space.s8 : kind === 'pushed' ? Space.s4 : Space.s5
    : kind === 'tab' ? insets.top + Space.s3 : kind === 'pushed' ? Space.s2 : Space.s4;
  const bottom = desktop
    ? kind === 'modal' ? Space.s6 : Space.s12
    : kind === 'tab' ? TabBarOverhang + Space.s6 : insets.bottom + Space.s8;
  const maxWidth = !desktop ? MaxContentWidth : kind === 'modal' ? undefined : width === 'page' ? layout.maxWidth : ReadingWidth;
  const column = [styles.column, { paddingTop: top, paddingBottom: bottom, paddingHorizontal: gutter, maxWidth: maxWidth === undefined ? undefined : maxWidth + (desktop ? 2 * gutter : 0) }, contentStyle];
  // A pushed page on a website: the back link and the bar's actions, at the top of its own column.
  const bar = desktop && kind === 'pushed' && chrome && (chrome.back || chrome.actions) ? <PageBar back={chrome.back} actions={chrome.actions} /> : null;
  const footer = desktop && kind !== 'modal' && scroll ? <SiteFooter /> : null;
  if (!scroll) {
    return (
      <GutterContext value={gutter}>
        <View style={[styles.fill, { backgroundColor: theme.background }]}>
          <Paper />
          <View style={[styles.fill, column]}>
            {bar}
            {children}
          </View>
        </View>
      </GutterContext>
    );
  }
  return (
    <GutterContext value={gutter}>
      {/* The sheet stays put and the writing moves over it. */}
      <View style={[styles.fill, { backgroundColor: theme.background }]}>
        <Paper />
        <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" {...scrollProps} style={[styles.fill, scrollProps.style]} contentContainerStyle={desktop ? styles.grow : undefined}>
          <View style={column}>
            {bar}
            {children}
          </View>
          {footer}
        </ScrollView>
      </View>
    </GutterContext>
  );
}

/** A pushed page's top line on a website: "‹ Back" (or the section it belongs to) on the left, its actions on the right. */
function PageBar({ back, actions }: { back: PageChrome['back']; actions: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.pageBar}>
      {back ? (
        <Pressable onPress={back.onPress} accessibilityRole="link" accessibilityLabel={back.label === 'Back' ? 'Back' : `Back to ${back.label}`} style={styles.back}>
          {(state) => (
            <>
              <Icon name="chevronLeft" size={16} color={theme.tint} weight="bold" />
              <Text style={[TypeScale.subheadStrong, { color: theme.tint }, isHovered(state) && styles.underline]}>{back.label}</Text>
            </>
          )}
        </Pressable>
      ) : (
        <View />
      )}
      {actions ? <View style={styles.pageActions}>{actions}</View> : null}
    </View>
  );
}

export type ScreenTitleProps = {
  title: string;
  /** One line under the title (footnote, secondary). */
  subtitle?: string;
  /** IconButtons (or one small Button) on the right, centred on the title's first line. */
  actions?: ReactNode;
  /** Something that belongs to the title itself, right after it (Home's rename pencil). */
  accessory?: ReactNode;
  numberOfLines?: number;
};

/** A screen's title in `display`, read as a header, with optional actions on the right. */
export function ScreenTitle({ title, subtitle, actions, accessory, numberOfLines = 2 }: ScreenTitleProps) {
  const theme = useTheme();
  return (
    <View style={styles.titleRow}>
      <View style={styles.titleText}>
        <View style={styles.titleLine}>
          <TitleText accessibilityRole="header" numberOfLines={numberOfLines} style={[TypeScale.display, styles.shrink, { color: theme.text }]}>
            {title}
          </TitleText>
          {accessory}
        </View>
        {subtitle ? <Text style={[TypeScale.footnote, { color: theme.textSecondary }]}>{subtitle}</Text> : null}
      </View>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

export type SectionProps = {
  title: string;
  /** A plain tint link on the right ("Field guide ›"). */
  action?: { label: string; onPress: () => void; accessibilityLabel?: string; role?: 'link' | 'button' };
  /** Or anything else on the right (a count). */
  accessory?: ReactNode;
  children?: ReactNode;
  /** No 16 above (the first block under a title, or a section in a grid of its own). */
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** A Fell title over its content, 12 above it; 32 from the block before it. */
export function Section({ title, action, accessory, children, flush = false, style }: SectionProps) {
  const theme = useTheme();
  return (
    <View style={[styles.section, !flush && styles.sectionGap, style]}>
      <View style={styles.sectionHeader}>
        <TitleText accessibilityRole="header" numberOfLines={1} style={[TypeScale.section, styles.shrink, styles.grow, { color: theme.text }]}>
          {title}
        </TitleText>
        {accessory}
        {action ? <SectionLink {...action} /> : null}
      </View>
      {children}
    </View>
  );
}

/** "Field guide ›": a tint label and a small chevron, 44 to hit without making the header taller. */
export function SectionLink({ label, onPress, accessibilityLabel, role = 'link' }: { label: string; onPress: () => void; accessibilityLabel?: string; role?: 'link' | 'button' }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole={role} accessibilityLabel={accessibilityLabel ?? label} style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}>
      {(state) => (
        <>
          {/* Under the mouse (web) a link underlines, as a link on a website does. */}
          <Text style={[TypeScale.subheadStrong, { color: theme.tint }, isHovered(state) && styles.underline]}>{label}</Text>
          <Icon name="chevronRight" size={14} color={theme.tint} weight="bold" />
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Space.s4,
    gap: Space.s4,
  },
  pageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: Size.hit,
    marginBottom: -Space.s2,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: Size.hit,
    paddingRight: Space.s2,
  },
  pageActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.s3,
    minHeight: Size.hit,
  },
  titleText: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s1,
  },
  shrink: {
    flexShrink: 1,
  },
  grow: {
    flexGrow: 1,
  },
  // Centred on the title's first line (36), whatever is under it.
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s2,
    height: TypeScale.display.lineHeight,
  },
  section: {
    gap: Space.s3,
  },
  sectionGap: {
    marginTop: Space.s4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
    minHeight: 22,
  },
  underline: {
    textDecorationLine: 'underline',
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: Size.hit,
    marginVertical: -11,
    paddingLeft: Space.s2,
  },
});
