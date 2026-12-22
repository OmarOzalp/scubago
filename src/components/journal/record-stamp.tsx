import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Mask, Rect, Text as SvgText } from 'react-native-svg';
import { useId } from 'react';

import { useStampIn } from '@/components/journal/stamp';
import { Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Where the rubber didn't take the ink: specks and a few dry patches, always the same ones for the same seed. */
function wear(seed: number) {
  let s = (seed * 9301 + 49297) % 233280;
  const next = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const specks = Array.from({ length: 78 }, () => ({ cx: next() * 112, cy: next() * 112, r: 0.25 + next() ** 3 * 1.5 }));
  const patches = Array.from({ length: 5 }, () => ({ cx: next() * 112, cy: next() * 112, rx: 7 + next() * 15, ry: 4 + next() * 9, turn: next() * 180 }));
  return { specks, patches };
}

export type RecordStampProps = {
  /** Two short words, one above the other ("First", "record"). */
  words: [string, string];
  /** In small capitals under them ("DIVE 52"). */
  line?: string;
  size?: number;
  rotate?: number;
  /** Comes down on the page when it first appears. */
  animate?: boolean;
  delay?: number;
  /** What a screen reader says; without it the stamp is decorative. */
  accessibilityLabel?: string;
  color?: string;
};

/**
 * The rubber stamp of a record, in the app's one red and its one round shape: round means a record. Inked unevenly, as a stamp is.
 */
export function RecordStamp({ words, line, size = 84, rotate = -8, animate = false, delay = 0, accessibilityLabel, color }: RecordStampProps) {
  const theme = useTheme();
  const ink = color ?? theme.stamp;
  const motion = useStampIn(rotate, delay);
  const id = `ink-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { specks, patches } = wear(words.join('').length * 7 + (line?.length ?? 0));
  return (
    <Animated.View
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
      style={[{ width: size, height: size }, animate ? motion : { transform: [{ rotate: `${rotate}deg` }] }]}>
      <Svg width={size} height={size} viewBox="0 0 112 112">
        <Defs>
          <Mask id={id} x="0" y="0" width="112" height="112" maskUnits="userSpaceOnUse">
            <Rect width="112" height="112" fill="#fff" />
            {patches.map((p, i) => <Ellipse key={`p${i}`} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} fill="#777" opacity={0.7} transform={`rotate(${p.turn} ${p.cx} ${p.cy})`} />)}
            {specks.map((p, i) => <Circle key={`s${i}`} cx={p.cx} cy={p.cy} r={p.r} fill="#000" />)}
          </Mask>
        </Defs>
        <G mask={`url(#${id})`} opacity={0.92}>
          <Circle cx="56" cy="56" r="52" fill="none" stroke={ink} strokeWidth="3" />
          <Circle cx="56" cy="56" r="45.5" fill="none" stroke={ink} strokeWidth="1.2" />
          <SvgText x="56" y={line ? 49 : 54} textAnchor="middle" fontFamily={Type.display} fontSize="19" fill={ink}>{words[0]}</SvgText>
          <SvgText x="56" y={line ? 67 : 73} textAnchor="middle" fontFamily={Type.display} fontSize="19" fill={ink}>{words[1]}</SvgText>
          {line ? <SvgText x="56" y="84" textAnchor="middle" fontFamily={Type.label} fontSize="11.5" letterSpacing="0.5" fill={ink}>{line}</SvgText> : null}
        </G>
      </Svg>
    </Animated.View>
  );
}
