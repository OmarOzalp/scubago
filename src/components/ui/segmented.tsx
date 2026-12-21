import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isHovered } from '@/components/ui/press';
import { Radius, Size, Space, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SegmentedProps<T extends string> = {
  /** `accessibilityLabel` is read instead of the label when the label is short for what it says ("Badges 18/51"). */
  options: { value: T; label: string; accessibilityLabel?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** What the choice is about, read before the options (e.g. "Account"). */
  accessibilityLabel?: string;
  /** 'tabs' switches between views (the default); 'choice' picks a setting, read as radio buttons. */
  kind?: 'tabs' | 'choice';
};

/**
 * Views of one page (`tabs`): words on a ruled line, the open one in ink with the line drawn heavier under it. A setting (`choice`):
 * boxes side by side, the chosen one on lighter stock with a sepia edge. 44 to hit.
 */
export function Segmented<T extends string>({ options, value, onChange, accessibilityLabel, kind = 'tabs' }: SegmentedProps<T>) {
  const theme = useTheme();
  const choice = kind === 'choice';
  return (
    <View
      accessibilityRole={choice ? 'radiogroup' : 'tablist'}
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, choice ? styles.boxes : { borderBottomWidth: 1, borderBottomColor: theme.rule }]}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole={choice ? 'radio' : 'tab'}
            accessibilityLabel={opt.accessibilityLabel}
            accessibilityState={choice ? { checked: selected } : { selected }}
            aria-checked={choice ? selected : undefined}
            aria-selected={choice ? undefined : selected}
            style={(state) => [
              styles.segment,
              choice
                ? [styles.box, { borderColor: selected ? theme.field : theme.rule, backgroundColor: selected ? theme.backgroundElement : isHovered(state) ? theme.hover : 'transparent' }]
                : { borderBottomColor: selected ? theme.textSecondary : 'transparent' },
              state.pressed && styles.pressed,
            ]}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={[styles.label, { color: selected ? theme.text : theme.textSecondary }]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
  boxes: {
    gap: Space.s2,
  },
  // The heavier line sits on the rule itself.
  segment: {
    flex: 1,
    minHeight: Size.hit,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.s1,
    borderBottomWidth: 2,
    marginBottom: -1,
  },
  box: {
    borderWidth: 1,
    borderBottomWidth: 1,
    marginBottom: 0,
    borderRadius: Radius.md,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    ...TypeScale.subheadStrong,
  },
});
