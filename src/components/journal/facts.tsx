import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { isHovered } from '@/components/ui/press';
import { Size, Space, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type Fact = {
  label: string;
  value: ReactNode;
  /** Smaller, after the value ("m", "min"). */
  unit?: string;
  /** The value's colour, where it means something (a rarity). */
  color?: string;
  /** The fact opens something under it. */
  onPress?: () => void;
  expanded?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

/** Facts side by side between two ruled lines, a label over each value, as on a printed form. Read, never written in: no boxes. */
export function Facts({ facts, style }: { facts: readonly Fact[]; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { borderColor: theme.rule }, style]}>
      {facts.map((fact, i) => {
        const body = (
          <>
            <View style={styles.label}>
              <Text numberOfLines={2} maxFontSizeMultiplier={1.4} style={[TypeScale.footnote, styles.shrink, { color: theme.textSecondary }]}>{fact.label}</Text>
              {fact.onPress ? <Icon name="chevronDown" size={13} color={theme.textSecondary} weight="bold" style={fact.expanded ? styles.flip : undefined} /> : null}
            </View>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.4} adjustsFontSizeToFit style={[TypeScale.headline, { color: fact.color ?? theme.text }]}>
              {fact.value}
              {fact.unit ? <Text style={[TypeScale.callout, { color: theme.textSecondary }]}> {fact.unit}</Text> : null}
            </Text>
          </>
        );
        const cell = [styles.cell, i > 0 && [styles.divided, { borderColor: theme.rule }]];
        return fact.onPress ? (
          <Pressable
            key={fact.label}
            onPress={fact.onPress}
            accessibilityRole="button"
            accessibilityLabel={fact.accessibilityLabel ?? fact.label}
            accessibilityHint={fact.accessibilityHint}
            aria-expanded={fact.expanded}
            accessibilityState={{ expanded: fact.expanded }}
            style={(state) => [cell, (state.pressed || isHovered(state)) && { backgroundColor: theme.hover }]}>
            {body}
          </Pressable>
        ) : (
          <View key={fact.label} accessible accessibilityLabel={fact.accessibilityLabel} style={cell}>
            {body}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  cell: {
    flex: 1,
    minWidth: 0,
    minHeight: Size.hit,
    paddingVertical: Space.s2 + 2,
    gap: 2,
  },
  divided: {
    borderLeftWidth: 1,
    paddingLeft: Space.s3,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s1,
  },
  shrink: {
    flexShrink: 1,
  },
  flip: {
    transform: [{ rotate: '180deg' }],
  },
});
