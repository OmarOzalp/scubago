import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, Keyframe, ReduceMotion } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useSchemeName, useTheme } from '@/hooks/use-theme';

const DURATION = 520;
/** As in app.json's expo-splash-screen: the overlay takes over from the native splash without a jump. */
const MARK = { width: 200, height: 200 } as const;
const MARKS = { light: require('@/assets/images/splash-icon.png'), dark: require('@/assets/images/splash-icon-dark.png') } as const;

const page = new Keyframe({
  0: { opacity: 1 },
  35: { opacity: 1 },
  100: { opacity: 0, easing: Easing.out(Easing.quad) },
});
// One stroke forward and the manta is gone, off the top of the page.
const glide = new Keyframe({
  0: { transform: [{ translateY: 0 }, { scale: 1 }] },
  100: { transform: [{ translateY: -90 }, { scale: 1.12 }], easing: Easing.in(Easing.cubic) },
});

/** The app opening: the native splash's page and manta, which swims off as the page clears to the app. */
export function SplashOverlay() {
  const theme = useTheme();
  const scheme = useSchemeName();
  const [stage, setStage] = useState<'held' | 'leaving' | 'gone'>('held');
  if (stage === 'gone') return null;
  const style = [styles.page, { backgroundColor: theme.background }];
  const mark = <Image style={MARK} source={MARKS[scheme]} />;
  if (stage === 'held') {
    return (
      <View aria-hidden style={style} onLayout={() => { SplashScreen.hideAsync().catch(() => undefined).finally(() => setStage('leaving')); }}>
        {mark}
      </View>
    );
  }
  return (
    <Animated.View
      aria-hidden
      style={style}
      entering={page.duration(DURATION).reduceMotion(ReduceMotion.Never).withCallback((finished) => {
        'worklet';
        if (finished) scheduleOnRN(setStage, 'gone');
      })}>
      <Animated.View entering={glide.duration(DURATION).reduceMotion(ReduceMotion.System)}>{mark}</Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
});
