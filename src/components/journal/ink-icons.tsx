import Svg, { Circle, Path } from 'react-native-svg';

/**
 * The five signs the journal draws for itself, for the places its bar goes: an islet with a palm, a pin, a nib, an open book, a fish.
 * One pen line of 1.5 on a 24 box, as the rest of the app's icons are at their size; the section you are in is inked heavier.
 */
type Props = { size?: number; color?: string; weight?: string };

function drawn(paths: string[], dot?: { cx: number; cy: number; r: number; filled?: boolean }) {
  return function InkIcon({ size = 24, color = 'currentColor', weight = 'regular' }: Props) {
    const line = weight === 'fill' || weight === 'bold' ? 2 : 1.5;
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        {paths.map((d) => <Path key={d} d={d} stroke={color} strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" />)}
        {dot ? <Circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={dot.filled ? color : 'none'} stroke={dot.filled ? 'none' : color} strokeWidth={line} /> : null}
      </Svg>
    );
  };
}

export const IsletIcon = drawn(['M3 17c2.6-1.6 5.4-1.6 8 0s5.4 1.6 8 0', 'M6.5 14.5c.8-3 2.9-5 5.5-5s4.7 2 5.5 5', 'M12 9.5V5.5M12 5.5c-1.5-1.4-3.4-1.5-4.6-.6M12 5.5c1.5-1.4 3.4-1.5 4.6-.6']);
export const SitePinIcon = drawn(['M12 21s-6.5-5.6-6.5-10.6a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z'], { cx: 12, cy: 10.4, r: 2.3 });
export const NibIcon = drawn(['M15.2 4.3l4.5 4.5L9.4 19.1l-5.6 1.1 1.1-5.6z', 'M13.4 6.1l4.5 4.5']);
export const OpenBookIcon = drawn(['M3 5.6c2.7-1 5.7-1 9 .6 3.3-1.6 6.3-1.6 9-.6v13.2c-2.7-1-5.7-1-9 .6-3.3-1.6-6.3-1.6-9-.6z', 'M12 6.2v13.2']);
export const PlateFishIcon = drawn(['M2.8 12c3.3-4.6 8.6-5.8 12.6-2.6L20.2 6v12l-4.8-3.4C11.4 17.8 6.1 16.6 2.8 12z'], { cx: 7.6, cy: 11.2, r: 0.9, filled: true });
