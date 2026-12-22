import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { BottomBar } from '@/components/dive/bottom-bar';
import { Facts } from '@/components/journal/facts';
import { INK_MS, PENCIL_MS } from '@/components/journal/ink-in';
import { Plate } from '@/components/journal/plate';
import { RecordStamp } from '@/components/journal/record-stamp';
import { Button } from '@/components/ui/button';
import { TitleText } from '@/components/ui/figures';
import { Paper } from '@/components/ui/paper';
import { Colors, Space, TypeScale } from '@/constants/theme';
import { useSchemeName, useTheme } from '@/hooks/use-theme';
import { announce } from '@/lib/announce';
import { CATALOG } from '@/lib/catalog';
import { thump } from '@/lib/haptics';
import { CATEGORY_LABEL, RARITY_LABEL, RARITY_TEXT } from '@/lib/rarity';
import type { Species } from '@/lib/types';

/** The stamp starts down as the pen lifts, and meets the page a little over half way through its fall. */
const STAMP_AT = PENCIL_MS + INK_MS + 100;
const STAMP_LANDS = STAMP_AT + 330;

/** Comes up out of the page once the stamp has landed. */
const settle = (reduced: boolean, delay: number): ViewStyle | null =>
  reduced
    ? null
    : ({
        animationName: { '0%': { opacity: 0 }, '100%': { opacity: 1 } },
        animationDuration: '320ms',
        animationDelay: `${delay}ms`,
        animationFillMode: 'both',
      } as ViewStyle);

/**
 * An animal the diver has just logged for the first time: its plate goes from pencil to ink and is stamped with the dive. Everything is
 * on the page from the start for a screen reader, and the buttons never wait for the drawing. Under Reduce Motion it is all simply there.
 */
export function FirstRecord({
  species,
  index,
  of,
  guideCount,
  diveNumber,
  width,
  onNext,
  onMeet,
}: {
  species: Species;
  /** Which of the new animals this is, from 1. */
  index: number;
  of: number;
  /** How many species the field guide holds with this one. */
  guideCount: number;
  diveNumber?: number;
  width: number;
  onNext: () => void;
  /** To the animal in the water by the diver's island; absent for one that doesn't live there. */
  onMeet?: () => void;
}) {
  const theme = useTheme();
  const scheme = useSchemeName();
  const reduced = useReducedMotion();
  const column = Math.min(440, width);

  useEffect(() => {
    announce(`New in your field guide: ${species.commonName}, ${guideCount} of ${CATALOG.length}.`);
    const timer = setTimeout(() => void thump(), reduced ? 0 : STAMP_LANDS);
    return () => clearTimeout(timer);
  }, [species.commonName, guideCount, reduced]);

  return (
    <View style={styles.fill}>
      <Paper />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={[styles.column, { width: column - 2 * Space.s4 }]}>
          <Text style={[TypeScale.subheadStrong, styles.center, { color: theme.textSecondary }]}>
            {of > 1 ? `New to your guide, ${index} of ${of}` : 'New to your guide'}
          </Text>
          <Plate
            species={species}
            width={column - 2 * Space.s4}
            found
            inking
            lean={index % 2 ? -0.9 : 0.8}
            stamp={<RecordStamp color={Colors.light.stamp} words={['First', 'record']} line={diveNumber ? `DIVE ${diveNumber}` : undefined} animate delay={STAMP_AT} />}
          />
          <TitleText accessibilityRole="header" style={[TypeScale.display, { color: theme.text }]}>
            {species.commonName}
          </TitleText>
          <Animated.View style={settle(reduced, STAMP_LANDS)}>
            <Facts
              facts={[
                { label: 'Family', value: CATEGORY_LABEL[species.category] },
                { label: 'Rarity', value: RARITY_LABEL[species.rarity], color: RARITY_TEXT[scheme][species.rarity] },
                { label: 'In your guide', value: String(guideCount), unit: `of ${CATALOG.length}` },
              ]}
            />
          </Animated.View>
        </View>
      </ScrollView>
      <BottomBar maxWidth={440}>
        {/* Side by side, so a small phone keeps room for the plate and its facts. */}
        <View style={styles.buttons}>
          {onMeet ? <Button title="See it swim" variant="secondary" onPress={onMeet} style={styles.button} /> : null}
          <Button title={index < of ? 'Next animal' : 'Next'} variant="log" onPress={onNext} style={styles.button} />
        </View>
      </BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: Space.s6 },
  column: { gap: Space.s5 },
  center: { textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: Space.s3 },
  button: { flex: 1, paddingHorizontal: Space.s2 },
});
