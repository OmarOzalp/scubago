import { router, type Href } from 'expo-router';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { MaxContentWidth, Size, Space, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { announce } from '@/lib/announce';
import { useGoToSection } from '@/lib/sections';
import { useAppStore } from '@/lib/store';

/**
 * How tall the demo banner is (points), for a screen sized to the window rather than laid out under the banner (the explorer, which is the
 * window's size so that its scene is never resized by what is around it): it is that much shorter, so nothing of it is pushed off the bottom.
 * 0 without the banner (the demo off, or no DemoFrame, as on a screen in a test); null while the banner is up but not measured yet (a page
 * loaded straight into the demo, until its first layout), so such a screen can wait for it rather than be sized twice.
 */
export const DemoBannerHeight = createContext<number | null>(0);
export const useDemoBannerHeight = () => useContext(DemoBannerHeight);

/**
 * The app's frame while the demo log is on: the banner across the top of every screen, and the screens
 * under it (they then leave no room of their own for the status bar: the banner has taken it). Off, it
 * is a plain full-size view, and the tree is the same either way, so turning the demo on or off never
 * resets the navigator. The banner's height (it can wrap at a large text size) is told to the screens (DemoBannerHeight).
 */
export function DemoFrame({ children }: { children: ReactNode }) {
  const demo = useAppStore((s) => s.demo);
  // The app's safe areas (expo-router provides them; without them, as in a test, there is nothing to take).
  const insets = useContext(SafeAreaInsetsContext);
  const [height, setHeight] = useState<number | null>(null);
  return (
    <View style={styles.frame}>
      {demo ? <DemoBanner top={insets?.top ?? 0} onLayout={({ nativeEvent: { layout } }) => setHeight(layout.height)} /> : null}
      <SafeAreaInsetsContext.Provider value={demo && insets ? { ...insets, top: 0 } : insets}>
        <DemoBannerHeight.Provider value={demo ? height : 0}>
          <View style={styles.frame}>{children}</View>
        </DemoBannerHeight.Provider>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

/**
 * Leaves the demo (nothing from it is kept) and goes to Home, where the diver's own empty log is: `goToSection` is the caller's
 * useGoToSection(), which closes the page or dialog this was pressed on rather than stacking Home over it.
 */
export async function startOwnLog(goToSection: (href: Href) => void): Promise<void> {
  await useAppStore.getState().leaveDemo();
  announce('Demo closed. This is your own log.');
  goToSection('/');
}

/** One quiet line across the top of every screen: that this is a demo log, the way to sign in and the way out. */
export function DemoBanner({ top = 0, onLayout }: { top?: number; onLayout?: (event: LayoutChangeEvent) => void }) {
  const theme = useTheme();
  const goToSection = useGoToSection();
  return (
    <View
      testID="demo-banner"
      accessibilityRole="summary"
      onLayout={onLayout}
      style={[styles.banner, { paddingTop: top, backgroundColor: theme.actionSoft, borderBottomColor: theme.rule }]}>
      <View style={styles.row}>
        <Text accessibilityLabel="You’re exploring a demo log" style={[TypeScale.subhead, styles.message, { color: theme.textSecondary }]}>
          Demo log
        </Text>
        <View style={styles.actions}>
          <BannerLink title="Sign in" onPress={() => router.push('/auth')} accessibilityHint="Asks to leave the demo first" />
          <BannerLink title="Start your own log" onPress={() => void startOwnLog(goToSection)} accessibilityHint="Closes the demo. Nothing from it is kept" />
        </View>
      </View>
    </View>
  );
}

/** Its words underlined, 44 to hit. */
function BannerLink({ title, onPress, accessibilityHint }: { title: string; onPress: () => void; accessibilityHint: string }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={accessibilityHint} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <Text style={[TypeScale.subheadStrong, styles.underline, { color: theme.tint }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  banner: { paddingHorizontal: Space.s4, borderBottomWidth: 1 },
  // One line, on a phone too; at a large text size the links go under the words.
  row: { width: '100%', maxWidth: MaxContentWidth * 2, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: Space.s4 },
  message: { flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Space.s5, marginLeft: 'auto' },
  link: { minHeight: Size.hit, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
});
