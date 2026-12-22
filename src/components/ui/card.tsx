import type { ReactNode } from 'react';
import { Pressable, View, type AccessibilityRole, type AccessibilityState, type StyleProp, type ViewStyle } from 'react-native';

import { Elevation, Space } from '@/constants/theme';
import { isHovered, usePressScale } from '@/components/ui/press';
import { useSurface } from '@/components/ui/surface';
import { useSchemeName, useTheme } from '@/hooks/use-theme';

export type CardProps = {
  children: ReactNode;
  /** 16 inside (default), or none (a list, a picture to the edge). */
  padded?: boolean;
  /** `raised` only for what floats over other content (a sheet, a card over a map). */
  level?: 'card' | 'raised';
  /** Makes the whole card one button: it scales to 0.98 while pressed. */
  onPress?: () => void;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: AccessibilityState;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** A slip of lighter stock laid on the page: cut corners, a hair of shadow (dark: a hairline), 16 inside. For one thing worth lifting off the page; a list or a set of facts is ruled straight onto it. */
export function Card({ children, padded = true, level = 'card', onPress, accessibilityRole, accessibilityLabel, accessibilityHint, accessibilityState, testID, style }: CardProps) {
  const surface = useSurface(level);
  const scale = usePressScale();
  const scheme = useSchemeName();
  const theme = useTheme();
  // Under the mouse (web) a card that goes somewhere lifts: it rises 2 and its shadow deepens (at night, its hairline brightens).
  const lifted: ViewStyle = Elevation[scheme].cardBorder ? { borderColor: theme.textTertiary } : { boxShadow: Elevation[scheme].raised };
  // No `padding: 0` for a bare card: on the web that shorthand beats the card's own paddingVertical/paddingTop.
  const box: ViewStyle = padded ? { ...surface, padding: Space.s4 } : surface;
  if (!onPress) {
    return (
      <View testID={testID} accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityRole} style={[box, style]}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={accessibilityState}
      style={(state) => [box, isHovered(state) && lifted, scale(state.pressed, isHovered(state)), style]}>
      {children}
    </Pressable>
  );
}
