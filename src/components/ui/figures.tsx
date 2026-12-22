import { Children, type ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { Type } from '@/constants/theme';

/** Figures, with the marks inside a number ("1,204", "18.5", "3/4"). */
const FIGURES = /(\d+(?:[.,:/]\d+)*)/;

/**
 * The words of a Fell title with its figures set in Alegreya: Fell's own figures are old style, and its 1 reads as an I ("Dive 51",
 * "56 of 140 species"). Anything that isn't plain text is left as it is, and so is a title with no figure in it.
 */
export function withFigures(children: ReactNode, size?: number): ReactNode {
  const parts = Children.toArray(children);
  if (parts.length === 0 || !parts.every((part) => typeof part === 'string' || typeof part === 'number')) return children;
  const words = parts.join('');
  if (!/\d/.test(words)) return children;
  // Alegreya stands a little taller than Fell at the same size.
  const style: TextStyle = { fontFamily: Type.numeral, fontVariant: ['lining-nums'], ...(size ? { fontSize: Math.round(size * 0.93) } : null) };
  return words.split(FIGURES).map((part, i) => (i % 2 ? <Text key={i} style={style}>{part}</Text> : part));
}

/** A line of Fell (a screen's title, a section's), with its figures set to match. */
export function TitleText({ children, style, ...rest }: TextProps) {
  const size = (StyleSheet.flatten(style as StyleProp<TextStyle>) ?? {}).fontSize;
  return (
    <Text style={style} {...rest}>
      {withFigures(children, typeof size === 'number' ? size : undefined)}
    </Text>
  );
}
