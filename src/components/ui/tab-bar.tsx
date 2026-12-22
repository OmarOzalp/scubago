import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Paper } from '@/components/ui/paper';
import { usePressScale } from '@/components/ui/press';
import { Elevation, OnFill, Radius, Size, Space, TabBarHeight, TypeScale } from '@/constants/theme';
import { useSchemeName, useTheme } from '@/hooks/use-theme';

const TAB_ICONS: Record<string, IconName> = {
  index: 'islet',
  map: 'sitePin',
  logbook: 'openBook',
  'field-guide': 'plateFish',
};

/** The red "Log a dive" slip sits in the middle of the bar, after this tab. */
const LOG_AFTER = 'map';
/** The tab the bar has no button for: the island explorer (src/app/(tabs)/explore.tsx), which stays mounted when it is closed. */
const HIDDEN_TAB = 'explore';

/**
 * The foot of the page: the page's own paper under a ruled line, four sections with their drawn signs (the open one inked heavier,
 * with the line drawn heavier over it), and the red slip that logs a dive standing up out of the middle.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  // The island explorer is a tab with no button of its own, and draws over the whole screen: no bar over it.
  if (state.routes[state.index]?.name === HIDDEN_TAB) return null;
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        { backgroundColor: theme.background, borderTopColor: theme.rule, paddingBottom: Math.max(insets.bottom, 6), minHeight: TabBarHeight + insets.bottom },
      ]}>
      <Paper />
      <View style={styles.row}>
        {state.routes.map((route, index) => {
          if (route.name === HIDDEN_TAB) return null;
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label = options.title ?? route.name;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const onLongPress = () => emitter.emit({ type: 'tabLongPress', target: route.key });
          return [
            <Tab
              key={route.key}
              label={label}
              icon={TAB_ICONS[route.name] ?? 'list'}
              focused={focused}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
            />,
            route.name === LOG_AFTER ? <LogDiveButton key="log-dive" /> : null,
          ];
        })}
      </View>
    </View>
  );
}

function Tab({
  label,
  icon,
  focused,
  accessibilityLabel,
  testID,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: IconName;
  focused: boolean;
  accessibilityLabel?: string;
  testID?: string;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const theme = useTheme();
  const colour = focused ? theme.text : theme.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      aria-selected={focused}
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.6 : 1 }]}>
      {focused ? <View style={[styles.open, { backgroundColor: theme.textSecondary }]} /> : null}
      <View style={styles.iconSlot}>
        <Icon name={icon} size={Size.iconBar} color={colour} weight={focused ? 'fill' : 'regular'} />
      </View>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.label, { color: colour }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function LogDiveButton() {
  const theme = useTheme();
  const scheme = useSchemeName();
  const scale = usePressScale();
  return (
    <Pressable
      onPress={() => router.push('/log/new')}
      accessibilityRole="button"
      accessibilityLabel="Log a dive"
      style={({ pressed }) => [styles.tab, styles.logTab, scale(pressed)]}>
      <View style={[styles.logSlip, { backgroundColor: theme.log, boxShadow: Elevation[scheme].raised }]}>
        <Icon name="nib" size={Size.iconBar} color={OnFill[scheme].log} />
      </View>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.label, { color: theme.text }]}>
        Log a dive
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: 1,
    paddingTop: Space.s2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: Space.s1,
  },
  tab: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    gap: 4,
  },
  iconSlot: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...TypeScale.footnoteStrong,
    lineHeight: 16,
  },
  // The open section's line, on the bar's own rule.
  open: {
    position: 'absolute',
    top: -Space.s2 - 1,
    width: 28,
    height: 2,
  },
  // The slip (40 high) rises 12 above the icons (28), so all five labels line up; it stands 4 above the bar
  // (less than TabBarOverhang, the room tab screens leave under their content).
  logTab: {
    marginTop: -12,
  },
  logSlip: {
    width: Size.tabBarLog,
    height: Size.iconButton,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
