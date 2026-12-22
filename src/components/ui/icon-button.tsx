import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { isHovered, usePressScale } from '@/components/ui/press';
import { Radius, Size } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type IconButtonProps = {
  icon: IconName;
  onPress: () => void;
  /** What it does: required, since the button has no words. */
  accessibilityLabel: string;
  accessibilityHint?: string;
  /** Where it is: on the page (default) or on a bar. Either way it is the icon alone, with a soft square under a press. */
  on?: 'page' | 'bar';
  role?: 'button' | 'link';
  disabled?: boolean;
  /** The icon's colour; the theme's ink by default. */
  color?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** One icon, 44 to hit: drawn straight on the paper, with no disc under it. */
export function IconButton({ icon, onPress, accessibilityLabel, accessibilityHint, role = 'button', disabled = false, color, testID, style }: IconButtonProps) {
  const theme = useTheme();
  const scale = usePressScale();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.hit, { opacity: disabled ? 0.4 : 1 }, scale(pressed && !disabled), style]}>
      {(state) => (
        <View
          style={[
            styles.square,
            { backgroundColor: state.pressed ? theme.backgroundSelected : isHovered(state) && !disabled ? theme.hover : 'transparent' },
          ]}>
          <Icon name={icon} size={Size.iconBar} color={color ?? theme.textSecondary} weight={icon === 'more' ? 'bold' : 'regular'} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: Size.hit,
    height: Size.hit,
    minHeight: Size.hit,
    alignItems: 'center',
    justifyContent: 'center',
  },
  square: {
    width: Size.iconButton,
    height: Size.iconButton,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
