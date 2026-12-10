import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, type ViewStyle } from 'react-native';

import { Motion } from '@/constants/theme';

const EASE = `cubic-bezier(${Motion.easing.join(', ')})`;

/** Whether the phone (or browser) asks for reduced motion; follows it as it changes. */
export function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    void Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.()).then(
      (value) => {
        if (live) setReduced(!!value);
      },
      () => {},
    );
    const subscription = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (value) => setReduced(!!value));
    return () => {
      live = false;
      subscription?.remove?.();
    };
  }, []);
  return reduced;
}

/**
 * Press feedback for cards and buttons: scale to 0.98 while pressed. On the web the change eases over
 * Motion.press (120 ms); on a phone the scale is set at once (it is 2%, too small to read as a jump).
 * Under Reduce Motion nothing scales. Never a "sink".
 */
export function usePressScale(): (pressed: boolean, lift?: boolean) => ViewStyle {
  const reduced = useReduceMotion();
  return (pressed, lift = false) => {
    if (reduced) return {};
    // A card under the mouse rises 2 (web only: `lift` is a hover); pressed, it settles back as it scales.
    const scale: ViewStyle = { transform: [{ translateY: lift && !pressed ? -2 : 0 }, { scale: pressed ? Motion.pressScale : 1 }] };
    if (Platform.OS !== 'web') return { transform: [{ scale: pressed ? Motion.pressScale : 1 }] };
    return { ...scale, transitionProperty: 'transform, background-color, box-shadow, opacity', transitionDuration: `${Motion.standard}ms`, transitionTimingFunction: EASE } as ViewStyle;
  };
}

/**
 * Whether a Pressable is under the mouse: the web only (react-native-web hands its style function
 * `hovered`; a phone has no hover, and its state never says so).
 */
export function isHovered(state: { pressed: boolean; hovered?: boolean }): boolean {
  return Platform.OS === 'web' && !!state.hovered;
}

/**
 * Whether a press on a link is the app's to follow: a tap, or a plain left click. A click with Cmd, Ctrl, Shift or Alt held, or
 * with another button, is the browser's (a new tab or window, a download), as expo-router's own Link leaves it.
 */
export function isPlainClick(e: { nativeEvent?: unknown }): boolean {
  const m = (e.nativeEvent ?? e) as { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean; button?: number };
  return !(m.metaKey || m.ctrlKey || m.shiftKey || m.altKey || (m.button ?? 0) !== 0);
}

/** Web only: background colour eases on press (rows); elsewhere it changes at once. */
export const pressColorTransition: ViewStyle =
  Platform.OS === 'web' ? ({ transitionProperty: 'background-color', transitionDuration: `${Motion.press}ms`, transitionTimingFunction: EASE } as ViewStyle) : {};
