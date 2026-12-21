import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Paper } from '@/components/ui/paper';
import { Elevation, Radius } from '@/constants/theme';
import { useSchemeName, useTheme } from '@/hooks/use-theme';

/** The white border of a print, all round its picture. */
export const PRINT_BORDER = 9;
const CORNER = 26;

/**
 * A photographic print tipped onto the page: a border of lighter stock, a lean of a degree or so, and four paper corners holding it
 * down. Home's is a window on the living island; a species' photograph is the plain kind.
 */
export function Print({ children, lean = -1.2, corners = true, style }: { children: ReactNode; lean?: number; corners?: boolean; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const scheme = useSchemeName();
  return (
    <View style={[{ transform: [{ rotate: `${lean}deg` }] }, style]}>
      <View style={[styles.border, { backgroundColor: theme.backgroundElement, boxShadow: Elevation[scheme].raised }]}>
        <Paper sheet="stock" />
        <View style={styles.picture}>{children}</View>
      </View>
      {corners ? (['tl', 'tr', 'br', 'bl'] as const).map((at, i) => (
        <View key={at} aria-hidden pointerEvents="none" style={[styles.corner, CORNERS[at], { transform: [{ rotate: `${i * 90}deg` }] }]}>
          <Svg width={CORNER} height={CORNER} viewBox="0 0 26 26">
            <Path d="M0 0H25L0 25Z" fill={theme.desk} />
            <Path d="M25 0L0 25" stroke={theme.textTertiary} strokeOpacity={0.55} strokeWidth={0.8} />
          </Svg>
        </View>
      )) : null}
    </View>
  );
}

const OUT = -5;
const CORNERS = StyleSheet.create({
  tl: { left: OUT, top: OUT },
  tr: { right: OUT, top: OUT },
  br: { right: OUT, bottom: OUT },
  bl: { left: OUT, bottom: OUT },
});

const styles = StyleSheet.create({
  border: {
    padding: PRINT_BORDER,
    borderRadius: Radius.sm,
  },
  picture: {
    overflow: 'hidden',
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
  },
});
