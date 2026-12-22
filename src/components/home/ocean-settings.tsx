import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icon';
import { Colors, Elevation, OnWater, Radius, Size, Space, TypeScale } from '@/constants/theme';
import { localLight, OCEAN_LIGHTS, type LightChoice } from '@/lib/ocean-light';

export function useOceanLight(choice: LightChoice, visible: boolean) {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    if (choice !== 'local' || !visible) return;
    const check = () => setHour(new Date().getHours());
    check();
    const timer = setInterval(check, 60000);
    return () => clearInterval(timer);
  }, [choice, visible]);
  return choice === 'local' ? localLight(hour) : choice;
}

const labels = { day: 'Day', sunset: 'Sunset', night: 'Night' };

export function OceanSettings({ top, bottom, mode, sound, onLight, onSound, dismiss, startZen, island }: {
  top: number; bottom: number; mode: LightChoice; sound: boolean; onLight: (light: LightChoice) => void;
  onSound: () => void; dismiss: () => void;
  startZen?: () => void; island?: string;
}) {
  return <View style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={dismiss}>
    <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={dismiss} />
    <View style={[styles.panel, { marginTop: top, marginBottom: bottom }]}>
      <ScrollView contentContainerStyle={styles.inside} bounces={false}>
        <View style={styles.row}>
          <Text style={styles.title}>Living ocean</Text>
          <Pressable accessibilityLabel="Close ocean settings" accessibilityRole="button" style={styles.close} onPress={dismiss}>
            <Icon name="close" size={20} color={OnWater.ink} />
          </Pressable>
        </View>
        <View style={styles.row}>
          {OCEAN_LIGHTS.map((key) => {
            const tone = OnWater[key], selected = mode === key;
            return <Pressable key={key} accessibilityLabel={labels[key]} accessibilityRole="button"
              accessibilityState={{ selected }} onPress={() => onLight(key)}
              style={[styles.tile, selected && styles.selected]}>
              <View style={[styles.horizon, { backgroundColor: tone.sky }]}>
                <Icon name={key} size={26} weight="fill" color={tone.light} />
                <View style={[styles.sea, { backgroundColor: tone.sea }]}><View style={[styles.glint, { backgroundColor: tone.light }]} /></View>
              </View>
              <Text style={styles.label}>{labels[key]}</Text>
            </Pressable>;
          })}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Follow local time" accessibilityState={{ selected: mode === 'local' }}
          onPress={() => onLight('local')} style={styles.option}>
          <Icon name="clock" size={20} color={OnWater.ink} />
          <Text style={styles.optionText}>Follow local time</Text>
          {mode === 'local' && <Icon name="check" size={20} color={Colors.light.tint} />}
        </Pressable>
        <Pressable accessibilityRole="switch" accessibilityLabel="Ocean sounds" accessibilityState={{ checked: sound }}
          onPress={onSound} style={styles.option}>
          <Icon name={sound ? 'sound' : 'muted'} size={20} color={OnWater.ink} />
          <Text style={styles.optionText}>Ocean sounds</Text>
          <Text style={styles.label}>{sound ? 'On' : 'Off'}</Text>
        </Pressable>
        {startZen && <Pressable accessibilityRole="button" accessibilityLabel="Start Zen Mode"
          accessibilityHint="Watch this island with ocean sounds. Tap the water for controls."
          onPress={startZen} style={styles.zen}>
          <Icon name="waves" size={24} color={OnWater.night.light} />
          <View style={{ flex: 1 }}>
            <Text style={styles.zenTitle}>Start Zen Mode</Text>
            <Text style={styles.zenDetail} numberOfLines={1}>{island} · With sound</Text>
          </View>
          <Icon name="play" size={20} color={OnWater.panel} />
        </Pressable>}
      </ScrollView>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  zen: { flexDirection: 'row', alignItems: 'center', gap: Space.s3, padding: Space.s3, marginBottom: Space.s2, backgroundColor: OnWater.marker, borderRadius: Radius.md },
  zenTitle: { ...TypeScale.subheadStrong, color: OnWater.panel },
  zenDetail: { ...TypeScale.footnoteStrong, color: OnWater.night.light },
  panel: { flexShrink: 1, alignSelf: 'center', width: 340, maxWidth: '94%', backgroundColor: OnWater.panel, borderRadius: Radius.lg, boxShadow: Elevation.light.raised, overflow: 'hidden' },
  inside: { paddingHorizontal: Space.s4, paddingVertical: Space.s2, gap: Space.s1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.s2 },
  title: { ...TypeScale.headline, color: OnWater.ink, flex: 1 },
  close: { minHeight: Size.hit, minWidth: Size.hit, justifyContent: 'center', alignItems: 'flex-end' },
  tile: { flex: 1, alignItems: 'center', gap: Space.s1, padding: Space.s1, borderRadius: Radius.md, borderWidth: 2, borderColor: 'transparent' },
  selected: { borderColor: Colors.light.tint, backgroundColor: Colors.light.actionSoft },
  horizon: { alignSelf: 'stretch', height: 58, paddingTop: Space.s2, alignItems: 'center', justifyContent: 'space-between', borderRadius: Radius.sm, overflow: 'hidden' },
  sea: { width: '100%', height: 20, alignItems: 'center' },
  glint: { marginTop: Space.s1, width: 20, height: 2, borderRadius: Radius.pill },
  label: { ...TypeScale.footnoteStrong, color: OnWater.ink },
  option: { flexDirection: 'row', minHeight: Size.hit, alignItems: 'center', gap: Space.s3, borderTopWidth: StyleSheet.hairlineWidth, borderColor: Colors.light.rule },
  optionText: { flex: 1, ...TypeScale.subheadStrong, color: OnWater.ink },
});
