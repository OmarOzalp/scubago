import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import OceanSound from './ocean-sound';
import { Icon } from '@/components/icon';
import { OnWater, Radius, Size, Space, TypeScale } from '@/constants/theme';
import type { Habitat } from '@/lib/home';

function Awake() {
  useKeepAwake('scubago-zen', { suppressDeactivateWarnings: true });
  return null;
}

export function ZenMode({ name, bottom, habitat, visible, paused, onPause, exit, reduced }: {
  name: string; bottom: number; habitat: Habitat; visible: boolean; paused: boolean;
  onPause: () => void; exit: () => void; reduced: boolean;
}) {
  const [muted, setMuted] = useState(false);
  const [controls, setControls] = useState(true);
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!controls || paused || !visible) return;
    const timer = setTimeout(() => setControls(false), 5200);
    return () => clearTimeout(timer);
  }, [controls, paused, visible, muted]);
  useEffect(() => {
    const fade = Animated.timing(opacity, { toValue: controls ? 1 : 0, duration: reduced ? 0 : controls ? 180 : 650, useNativeDriver: Platform.OS !== 'web' });
    fade.start();
    return () => fade.stop();
  }, [controls, opacity, reduced]);
  return <View style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={exit}>
    {visible && !paused && <Awake />}
    <OceanSound zen habitat={habitat} playing={visible && !paused && !muted} />
    <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button"
      accessibilityLabel={controls ? 'Hide Zen controls' : 'Show Zen controls'}
      onPress={() => setControls(value => !value)} />
    <Animated.View pointerEvents={controls ? 'box-none' : 'none'} accessibilityElementsHidden={!controls}
      importantForAccessibility={controls ? 'auto' : 'no-hide-descendants'} style={[styles.dock, { opacity, bottom: bottom + Space.s5 }]}>
      <View style={styles.panel}>
        <View style={styles.row}>
          <Icon name="waves" color={OnWater.night.light} size={20} />
          <Text numberOfLines={1} style={styles.name}>{name}</Text>
        </View>
        <Text style={styles.hint}>{paused ? 'Zen Mode paused' : 'Tap the water to show or hide controls'}</Text>
        <View style={styles.row}>
          <Pressable style={styles.key} accessibilityRole="button" accessibilityLabel={paused ? 'Resume Zen Mode' : 'Pause Zen Mode'}
            onPress={onPause}>
            <Icon name={paused ? 'play' : 'pause'} color={OnWater.panel} size={21} />
          </Pressable>
          <Pressable style={styles.key} accessibilityRole="switch" accessibilityLabel="Zen sounds"
            accessibilityState={{ checked: !muted }} onPress={() => setMuted(value => !value)}>
            <Icon name={muted ? 'muted' : 'sound'} color={OnWater.panel} size={21} />
          </Pressable>
          <Pressable style={styles.exit} accessibilityRole="button" accessibilityLabel="Exit Zen Mode" onPress={exit}>
            <Text style={styles.exitText}>Exit Zen Mode</Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: Space.s4, right: Space.s4, alignItems: 'center' },
  panel: { backgroundColor: OnWater.marker, borderRadius: Radius.lg, padding: Space.s3, gap: Space.s2, maxWidth: '100%' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Space.s2 },
  name: { ...TypeScale.headline, color: OnWater.panel, flexShrink: 1 },
  hint: { ...TypeScale.footnoteStrong, textAlign: 'center', color: OnWater.night.light },
  key: { width: Size.hit, height: Size.hit, borderRadius: Radius.pill, backgroundColor: 'rgba(255,255,255,.12)', alignItems: 'center', justifyContent: 'center' },
  exit: { minHeight: Size.hit, borderRadius: Radius.pill, paddingHorizontal: Space.s4, backgroundColor: OnWater.panel, justifyContent: 'center', flexShrink: 1 },
  exitText: { ...TypeScale.subheadStrong, color: OnWater.ink, textAlign: 'center' },
});
