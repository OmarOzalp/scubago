import { router, type Href } from 'expo-router';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Space, TypeScale } from '@/constants/theme';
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
 * resets the navigator. The banner's height (it wraps on a phone) is told to the screens (DemoBannerHeight).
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

/** "You're exploring a demo log", with the way out and the way to sign in, calm and always there. */
export function DemoBanner({ top = 0, onLayout }: { top?: number; onLayout?: (event: LayoutChangeEvent) => void }) {
  const theme = useTheme();
  const goToSection = useGoToSection();
  return (
    <View
      testID="demo-banner"
      accessibilityRole="summary"
      onLayout={onLayout}
      style={[styles.banner, { paddingTop: top + Space.s1, backgroundColor: theme.lagoonSoft, borderBottomColor: theme.rule }]}>
      <View style={styles.row}>
        <View style={styles.message}>
          <Icon name="logbook" size={20} color={theme.tint} />
          <Text style={[TypeScale.subheadStrong, styles.text, { color: theme.text }]}>You’re exploring a demo log</Text>
        </View>
        <View style={styles.actions}>
          <Button title="Sign in" variant="plain" size="md" onPress={() => router.push('/auth')} accessibilityHint="Asks to leave the demo first" style={styles.action} />
          <Button title="Start your own log" variant="primary" size="md" onPress={() => void startOwnLog(goToSection)} accessibilityHint="Closes the demo. Nothing from it is kept" style={styles.action} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  banner: { paddingBottom: Space.s1, paddingHorizontal: Space.s4, borderBottomWidth: StyleSheet.hairlineWidth },
  // One line on a wide window; on a phone the buttons go under the message.
  row: { width: '100%', maxWidth: MaxContentWidth * 2, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: Space.s4, rowGap: 0 },
  message: { flexDirection: 'row', alignItems: 'center', gap: Space.s2, paddingVertical: Space.s1, flexShrink: 1 },
  text: { flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Space.s2, marginLeft: 'auto' },
  action: { paddingHorizontal: Space.s3 },
});
