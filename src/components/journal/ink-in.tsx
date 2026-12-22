import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { SpeciesArt } from '@/components/species-art';
import { Engraving } from '@/constants/theme';
import type { Species } from '@/lib/types';

/** How long the pencil drawing is left to be seen, and how long the pen takes over it (milliseconds). */
export const PENCIL_MS = 650;
export const INK_MS = 1500;

const NIB = 28;

/** Slides from `from` to `to` points across, while the pen works. */
function across(from: number, to: number): ViewStyle {
  return {
    animationName: { '0%': { transform: [{ translateX: from }] }, '100%': { transform: [{ translateX: to }] } },
    animationDuration: `${INK_MS}ms`,
    animationDelay: `${PENCIL_MS}ms`,
    animationTimingFunction: 'ease-in-out',
    animationFillMode: 'both',
  } as ViewStyle;
}

/**
 * An animal's drawing as it goes from pencil to ink: the outline, then the engraving drawn over it from one side to the other, with the
 * nib at its edge. Only transforms move (a window sliding one way over a drawing sliding the other), so a phone draws nothing again
 * while it runs. Under Reduce Motion the drawing is inked from the start.
 */
export function InkIn({ species, width, paper }: { species: Species; width: number; paper: string }) {
  const reduced = useReducedMotion();
  const ink = <SpeciesArt species={species} width={width} found paper={paper} />;
  if (reduced) return ink;
  return (
    <View style={{ width }}>
      <SpeciesArt species={species} width={width} found={false} paper={paper} />
      <View style={[StyleSheet.absoluteFill, styles.clip]}>
        <Animated.View style={[styles.clip, { width, backgroundColor: paper }, across(-width, 0)]}>
          <Animated.View style={across(width, 0)}>{ink}</Animated.View>
        </Animated.View>
      </View>
      <Animated.View style={[styles.nib, across(-NIB / 3, width - NIB / 3)]}>
        <Animated.View style={nibStyle}>
          <Icon name="nib" size={NIB} color={Engraving.ink} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Up and down with the strokes, and gone once the last is made. */
const nibStyle = {
  animationName: {
    '0%': { opacity: 0, transform: [{ translateY: 18 }] },
    '8%': { opacity: 1, transform: [{ translateY: 4 }] },
    '26%': { transform: [{ translateY: 26 }] },
    '44%': { transform: [{ translateY: 2 }] },
    '62%': { transform: [{ translateY: 24 }] },
    '80%': { transform: [{ translateY: 6 }] },
    '94%': { opacity: 1, transform: [{ translateY: 20 }] },
    '100%': { opacity: 0, transform: [{ translateY: 12 }] },
  },
  animationDuration: `${INK_MS}ms`,
  animationDelay: `${PENCIL_MS}ms`,
  animationTimingFunction: 'ease-in-out',
  animationFillMode: 'both',
} as ViewStyle;

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  nib: { position: 'absolute', left: 0, top: '22%' },
});
