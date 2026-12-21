import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radius, Size, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TagTone = 'neutral' | 'action' | 'log' | 'fresh' | 'danger';

export type TagProps = {
  label: string;
  /** A meaning from the theme... */
  tone?: TagTone;
  /** ...or a colour of its own (a rarity tier): a soft fill of it, and `text` for the (contrast-checked) lettering. */
  color?: string;
  text?: string;
  /** A state that will change (waiting to sync): a dashed edge. */
  dashed?: boolean;
  /** Kept for old callers: tags are one size (13 is the floor). */
  small?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * A small slip naming a state: a soft fill, strong text. `tone="fresh"` is what is new or first: no slip, the word alone in red
 * italics, as somebody would write it in.
 */
export function Tag({ label, tone = 'neutral', color, text, dashed = false, accessibilityLabel, style }: TagProps) {
  const theme = useTheme();
  const tones: Record<TagTone, { fill: string; ink: string }> = {
    neutral: { fill: theme.backgroundSelected, ink: theme.textSecondary },
    action: { fill: theme.actionSoft, ink: theme.tint },
    log: { fill: theme.logSoft, ink: theme.stamp },
    fresh: { fill: 'transparent', ink: theme.stamp },
    danger: { fill: theme.dangerSoft, ink: theme.danger },
  };
  // A colour of its own is laid on at 15% (two hex digits of alpha), with its edge only when dashed.
  const fill = color ? `${color}26` : tones[tone].fill;
  const ink = text ?? (color ? theme.text : tones[tone].ink);
  const written = tone === 'fresh' && !color;
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[styles.tag, written && styles.bare, { backgroundColor: fill }, dashed && { borderWidth: 1, borderStyle: 'dashed', borderColor: color ?? theme.textTertiary }, style]}>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={[written ? styles.written : styles.label, { color: ink }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    minHeight: Size.tag,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bare: {
    paddingHorizontal: 0,
  },
  label: {
    ...TypeScale.footnoteStrong,
  },
  written: {
    ...TypeScale.scientific,
  },
});
