import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { useStampIn } from '@/components/journal/stamp';
import { TitleText } from '@/components/ui/figures';
import { Radius, Space, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { milestoneName } from '@/lib/dives';

/** A small stable number from text, so a centre's stamp always lands the same way. */
function hashOf(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) >>> 0;
  return h;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const stampDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`;
};

/**
 * A dive centre's stamp, as in a passport: drawn by the app from the name the diver wrote, in the violet of a stamp pad and at an
 * angle that depends on the name. Square, since round means a record. It says on its face that it isn't verified: no centre has
 * stamped it.
 */
export function CentreStamp({ name, divedOn, number, animate = false, style }: { name: string; divedOn: string; number: number; animate?: boolean; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const h = hashOf(name.toLowerCase());
  const rotate = ((h % 9) - 4) * 1.1 - 1;
  const ink = theme.violet;
  const motion = useStampIn(rotate, 200);
  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Stamp: ${name}, ${stampDate(divedOn).toLowerCase()}, dive ${number}. Drawn from the name you wrote; not verified by the centre.`}
      style={[
        styles.stamp,
        { borderColor: ink },
        animate ? motion : { transform: [{ rotate: `${rotate}deg` }] },
        style,
      ]}>
      <View style={[styles.stampInner, { borderColor: ink }]}>
        <Text numberOfLines={2} style={[styles.stampName, { color: ink }]}>
          {name.toUpperCase()}
        </Text>
        <Text style={[styles.stampLine, { color: ink }]}>{stampDate(divedOn)}</Text>
        <Text style={[styles.stampSmall, { color: ink }]}>Not verified</Text>
      </View>
    </Animated.View>
  );
}

/** The bookplate on a milestone page (the 25th, 50th, 100th… dive): a printed label pasted into the book. */
export function Bookplate({ at, siteName, style }: { at: number; siteName?: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`Milestone: your ${milestoneName(at)} dive${siteName ? `, at ${siteName}` : ''}`}
      style={[styles.plate, { backgroundColor: theme.freshSoft, borderColor: theme.textTertiary }, style]}>
      <View style={[styles.plateInner, { borderColor: theme.textTertiary }]}>
        <Icon name="medal" size={28} wash={theme.fresh} washOpacity={0.9} />
        <TitleText style={[TypeScale.section, { color: theme.text }]}>{`Your ${milestoneName(at)} dive`}</TitleText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: { borderWidth: 2, borderRadius: Radius.md, padding: 2, alignSelf: 'flex-start', maxWidth: 220, opacity: 0.88 },
  stampInner: { borderWidth: 1, borderRadius: Radius.sm, paddingVertical: Space.s2, paddingHorizontal: Space.s3, alignItems: 'center', gap: 1 },
  stampName: { ...TypeScale.stamp, letterSpacing: 1, textAlign: 'center' },
  stampLine: { ...TypeScale.stamp },
  stampSmall: { ...TypeScale.footnote },
  plate: { borderWidth: 1, borderRadius: Radius.sm, padding: 4 },
  plateInner: { borderWidth: 1, paddingVertical: Space.s3, paddingHorizontal: Space.s3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Space.s2 },
});
