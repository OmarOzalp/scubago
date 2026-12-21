import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { sketchPoints } from '@/lib/depth-sketch';

const HEIGHT = 92;
/** The water's surface and the deepest point, down the drawing. */
const TOP = 12;
const BOTTOM = 80;
/** Room on the left for the depths. */
const LEFT = 34;

/** A pen line through the points, a hair unsteady: the same wobble every time. */
function pen(points: { x: number; y: number }[], unsteady = 0.7): string {
  let step = 0;
  const wobble = () => Math.sin(++step * 2.399) * unsteady;
  return points
    .map((p, i) => {
      if (i === 0) return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      const from = points[i - 1];
      const mx = (from.x + p.x) / 2 + wobble();
      const my = (from.y + p.y) / 2 + wobble();
      return `Q${mx.toFixed(1)} ${my.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(' ');
}

/** Three short ripples on the surface line. */
const ripple = (x: number) => `M${x} ${TOP} q4 -3.4 8 0 t8 0 t8 0`;

export type DepthSketchProps = { maxDepthM: number; avgDepthM?: number; minutes?: number };

/**
 * The dive as a diver would sketch it in the margin: down from the surface to the deepest point, along, and up, with a wash of water
 * under it. It is worked out from the depths and the time on the page (the average depth sets how the bottom slopes), not from a
 * dive computer, so it carries no more figures than those.
 */
export function DepthSketch({ maxDepthM, avgDepthM, minutes }: DepthSketchProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const right = width - 2;
  const points = sketchPoints({ maxDepthM, avgDepthM, minutes }).map((p) => ({ x: LEFT + 10 + p.t * (right - LEFT - 20), y: TOP + p.depth * (BOTTOM - TOP) }));
  const label = { fontFamily: TypeScale.footnote.fontFamily, fontSize: TypeScale.footnote.fontSize, fill: theme.textSecondary } as const;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`A sketch of the dive, down to ${maxDepthM} metres and back up${minutes ? `, ${minutes} minutes` : ''}`}
      style={styles.box}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {width > LEFT + 40 ? (
        <Svg width={width} height={HEIGHT}>
          <Defs>
            <LinearGradient id="water" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={theme.twilight} stopOpacity={0.05} />
              <Stop offset="1" stopColor={theme.twilight} stopOpacity={0.24} />
            </LinearGradient>
          </Defs>
          <Path d={`${pen(points)} Z`} fill="url(#water)" />
          <Path d={`M${LEFT} ${TOP} L${right} ${TOP}`} stroke={theme.rule} strokeWidth={1} />
          <Path d={`M${LEFT} ${BOTTOM} L${LEFT + 6} ${BOTTOM}`} stroke={theme.textTertiary} strokeWidth={1} />
          {[0.18, 0.52, 0.8].map((at) => (
            <Path key={at} d={ripple(Math.round(LEFT + at * (right - LEFT)))} stroke={theme.textTertiary} strokeWidth={1.1} strokeLinecap="round" fill="none" />
          ))}
          <Path d={pen(points)} stroke={theme.textSecondary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <SvgText x={LEFT - 8} y={TOP + 5} textAnchor="end" {...label}>0</SvgText>
          <SvgText x={LEFT - 8} y={BOTTOM + 5} textAnchor="end" {...label}>{String(Math.round(maxDepthM))}</SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    height: HEIGHT,
  },
});
