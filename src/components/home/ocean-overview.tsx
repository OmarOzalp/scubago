import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Elevation, OnFill, OnWater, Radius, Size, Space, TypeScale } from '@/constants/theme';
import { EXPLORER, overview, type Explorer } from '@/lib/explorer-view';

export type Destination = { name: string; x: number; z: number; count: number; total: number };

/** Only mount the map labels at rest. Camera animation and dragging stay off React's render path. */
export function useOceanOverview(explorer: Explorer, enabled: boolean) {
  const [atMap, setAtMap] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let frame = explorer.frame, target = overview(frame);
    let last: boolean | undefined;
    const update = (value: boolean) => {
      if (last === value) return;
      last = value;
      setAtMap(value);
    };
    const check = () => {
      if (explorer.moving || explorer.touching || explorer.following || explorer.awaiting) {
        update(false);
        return;
      }
      if (frame !== explorer.frame) {
        frame = explorer.frame;
        target = overview(frame);
      }
      const view = explorer.view;
      update(frame.width > 1 && Math.abs(view.zoom - target.zoom) < .001 &&
        Math.abs(view.x - target.x) * view.zoom < 1 && Math.abs(view.z - target.z) * view.zoom < 1);
    };
    check();
    const motion = explorer.watch(check), settled = explorer.subscribe(check);
    return () => { motion(); settled(); };
  }, [enabled, explorer]);
  return enabled && atMap;
}

/** Put names in the open water next to the island, leaving the corners for the camera controls.
 * On a narrow screen the illustrated switcher is always available if a label cannot fit. */
export function OceanOverview({ explorer, destinations, insets, onVisit }: {
  explorer: Explorer; destinations: Destination[]; insets: { top: number; bottom: number; left: number; right: number }; onVisit: (index: number) => void;
}) {
  const frame = explorer.frame;
  const { width, height } = frame;
  const { top, bottom } = insets;
  const view = useMemo(() => overview(frame), [frame]);
  const wide = width >= 720, landscape = width >= 560 && height < 500;
  return <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
    {destinations.map((d, index) => {
      const cx = width / 2 + (d.x - view.x) * view.zoom;
      const cy = height / 2 + (d.z - view.z) * view.zoom / EXPLORER.depthStretch;
      const centered = Math.max(top + (wide || landscape ? 8 : 64), Math.min(height - bottom - 60, cy - 29));
      const inset = wide ? 32 : 10;
      const header = centered < top + 64, controls = centered + 58 > height - bottom - 184;
      const left = Math.max(inset, insets.left + (header ? 68 : 0));
      const right = Math.max(inset, insets.right + (header ? 180 : controls ? 68 : 0));
      // Use the side with more open water. On short screens, alternate sides from north
      // to south because the islands can be closer together than the labels are tall.
      const leftSide = landscape ? destinations.filter((other) => other.z < d.z).length % 2 === 0
        : cx - left >= width - cx - right;
      const reach = leftSide ? cx - left : width - cx - right;
      const gap = Math.min(reach - 88, view.zoom * (wide ? 8 : 5.6));
      const w = Math.min(wide ? 206 : 134, reach - gap);
      // On a phone the zoom buttons can leave too little water beside the last island.
      // Move its label above the beach, keeping the same clearance from land.
      const clearance = 3.6 * view.zoom;
      const above = gap < clearance && cy > height / 2 && width < 560;
      const y = above ? cy - 58 - clearance : centered;
      if (gap < 0 || (!above && gap < clearance) || y < top || Math.abs(y + 29 - cy) > Math.max(62, clearance + 30)) return null;
      return <Pressable key={index} onPress={() => onVisit(index)} accessibilityRole="button"
        accessibilityLabel={`Visit ${d.name}, ${d.count} of ${d.total} species logged`}
        style={({ pressed }) => [styles.marker, { left: leftSide ? cx - gap - w : cx + gap, width: w, top: y, opacity: pressed ? .7 : 1 }]}>
        {wide && gap > view.zoom * 7 && <View style={[styles.leader, { width: 2 * view.zoom }, leftSide ? { left: '100%' } : { right: '100%' }]} />}
        <Text style={styles.name} numberOfLines={1}>{d.name}</Text>
        <Text style={styles.count} numberOfLines={1}>{d.count} / {d.total}{wide ? ' species' : ''}</Text>
        <View style={styles.rail}><View style={[styles.track, { width: `${100 * d.count / Math.max(1, d.total)}%` }]} /></View>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  marker: { position: 'absolute', minHeight: Size.hit, paddingHorizontal: Space.s3, paddingVertical: Space.s2,
    backgroundColor: OnWater.marker, borderRadius: Radius.md, boxShadow: Elevation.light.card },
  name: { ...TypeScale.subheadStrong, color: OnFill.dark.deep },
  count: { ...TypeScale.footnoteStrong, color: Colors.light.wash },
  leader: { position: 'absolute', top: '50%', height: 1, backgroundColor: OnWater.leader },
  rail: { height: 3, marginTop: 3, borderRadius: Radius.pill, backgroundColor: Colors.light.deep },
  track: { height: 3, borderRadius: Radius.pill, backgroundColor: Colors.dark.tint },
});
