import { View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Radius, Size } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ProgressBarProps = {
  /** 0 to 1. */
  fraction: number;
  /** Where the fill starts when it appears, 0 to 1 (default 0): a bar that moved fills from the old value to the new one. */
  from?: number;
  /** The line; sepia by default. */
  color?: string;
  accessibilityLabel: string;
  /** The real figures, for screen readers (e.g. 4 of 8 species). */
  max: number;
  now: number;
};

/**
 * One quiet line: a pale rule, inked in as far as it has got, eased in once when it appears (not under Reduce Motion). Given `from`,
 * the step just gained is red (red means new).
 */
export function ProgressBar({ fraction, from = 0, color, accessibilityLabel, max, now }: ProgressBarProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const share = (n: number) => `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%` as const;
  const width = share(fraction);
  const gained = from > 0 && from < fraction;
  const grow: ViewStyle = reduced
    ? {}
    : ({
        animationName: { from: { width: share(from) } },
        animationDuration: '900ms',
        animationDelay: '200ms',
        animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        animationFillMode: 'backwards',
      } as ViewStyle);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max, now }}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={now}
      style={{ height: Size.progress, borderRadius: Radius.sm, backgroundColor: theme.backgroundSelected, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', width, borderRadius: Radius.sm, backgroundColor: gained ? theme.stamp : (color ?? theme.progress) }, grow]} />
      {gained ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: share(from), backgroundColor: color ?? theme.progress }} /> : null}
    </View>
  );
}
