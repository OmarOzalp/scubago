import { Children, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Space } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-layout';

export type GridProps = {
  children: ReactNode;
  /** How many across, per breakpoint (`{ compact: 1, medium: 2, wide: 3 }`): medium falls back to compact, wide to medium. */
  columns: { compact: number; medium?: number; wide?: number };
  /** Between columns (12 by default, as between sibling cards). */
  gap?: number;
  /** Between rows; the column gap by default. */
  rowGap?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * The responsive grid (docs/design.md, "On the web"): its children in equal columns, as many across as the
 * breakpoint says, wrapping into rows. Each child is stretched to its column (a Card fills it). One column on
 * a phone is the same as a plain stack of cards.
 */
export function Grid({ children, columns, gap = Space.s3, rowGap, style }: GridProps) {
  const n = Math.max(1, Math.floor(useResponsive(columns)));
  const width = `${100 / n}%` as const;
  return (
    <View style={[styles.grid, { marginHorizontal: -gap / 2, rowGap: rowGap ?? gap }, style]}>
      {Children.toArray(children).map((child, i) => (
        <View key={i} style={[styles.cell, { width, paddingHorizontal: gap / 2 }]}>
          {child}
        </View>
      ))}
    </View>
  );
}

export type ColumnsProps = {
  /** The leading column (a detail page's picture and facts). */
  start: ReactNode;
  /** The column beside it, which takes the rest of the width (the page's records and lists). */
  end: ReactNode;
  /** The leading column's share of the width (0.42 by default). */
  startShare?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Two columns side by side, 32 apart, each a stack of blocks 16 apart: a detail page laid out for a website
 * (a species, a site). Use it only at medium and wide; a phone stacks the same blocks in one column.
 */
export function Columns({ start, end, startShare = 0.42, style }: ColumnsProps) {
  return (
    <View style={[styles.columns, style]}>
      <View style={[styles.column, { flex: startShare }]}>{start}</View>
      <View style={[styles.column, { flex: 1 - startShare }]}>{end}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.s8,
  },
  column: {
    gap: Space.s4,
    minWidth: 0,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    flexDirection: 'column',
  },
});
