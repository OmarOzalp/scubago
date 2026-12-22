import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { SceneCanvas as Canvas } from '@/components/home/three/scene-canvas';
import { SceneBoundary, SceneUnavailable } from '@/components/home/scene-boundary';
import { CLOSE_UP_TURN, frameCloseUp, SceneCamera, turnBy, type Turn } from '@/components/home/three/scene-camera';
import { useLocalSearchParams } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { AnimatedMarine, type Performance } from '@/components/home/three/animated-marine';
import { CLOSE_UP } from '@/components/home/three/animal-shading';
import { CloseUpStage } from '@/components/home/three/close-up-stage';
import { frameMacro, MacroCloseUp, useMacroModel } from '@/components/home/three/macro-close-up';
import { SanctuaryEnvironment } from '@/components/home/three/sanctuary-environment';
import { useMarineModels } from '@/components/home/three/use-marine-models';
import { Button } from '@/components/ui';
import { OnWater, Radius, Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSceneActive } from '@/hooks/use-scene-active';
import { CATALOG_BY_ID } from '@/lib/catalog';
import { ENCOUNTER_LABELS } from '@/lib/encounters';
import { isMacroSpecies } from '@/lib/macro-life';
import { inspectionModel, MARINE_ART } from '@/lib/marine-art';
import { actOf, SPECIAL_MOVES, type MoveId } from '@/lib/special-moves';
import type { Group } from 'three';

const noSubscription = () => () => undefined, NO_MOVES: readonly MoveId[] = [];

/** A closer look at an animal, turning slowly in open water: one of the swimmers, or one of the reef's small creatures. */
export default function InspectScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ model?: string; species?: string; preview?: string }>();
  const model = inspectionModel(params);
  const small = params.species && isMacroSpecies(params.species) ? params.species : null;
  // What is written under it: a species' own name and its one line; a model looked at by itself, what it shows.
  const species = params.species ? CATALOG_BY_ID.get(params.species) : undefined, art = model ? MARINE_ART[model] : null;
  const name = species?.commonName ?? art?.name, line = species?.blurb ?? art?.caption;
  const active = useSceneActive();
  const swimmer = useMarineModels(model ? [model] : []), creature = useMacroModel(small);
  const { models } = swimmer, ready = small ? !!creature.gltf : !!models, failed = small ? creature.failed : swimmer.failed, retry = small ? creature.retry : swimmer.retry;
  // The close-up framed to its animal once its model is in (scene-camera.tsx: the body in the middle of the view, never past its edges as it
  // turns), and what holds the animal, so the stage lays its shadow along it as it turns.
  const gltf = model ? models?.[model] : undefined;
  const standing = useMemo(() => (small && creature.gltf ? frameMacro(small, creature.gltf) : undefined), [small, creature.gltf]);
  const swimming = useMemo(() => (model && gltf ? frameCloseUp(model, gltf.scene) : undefined), [model, gltf]), frame = standing?.frame ?? swimming;
  const held = useRef<Group>(null);
  // How far the user has turned the animal (a drag, or the accessibility actions): read each frame, never state; `redraw` asks for a frame
  // when the scene is still (Reduce Motion), so a drag still turns it.
  const turn = useRef<Turn>({ yaw: 0, tilt: 0 }), redraw = useRef<() => void>(undefined);
  // eslint-disable-next-line react-hooks/refs -- read when the finger moves (the gesture calls it back), never while drawing
  const turning = useMemo(() => Gesture.Pan().runOnJS(true).minDistance(6).onChange((e) => { turnBy(turn.current, e.changeX, e.changeY); redraw.current?.(); }), []);
  const onAction = useCallback((e: AccessibilityActionEvent) => {
    turn.current.yaw += (e.nativeEvent.actionName === 'turnRight' ? 1 : -1) * CLOSE_UP_TURN.step; redraw.current?.();
  }, []);
  // Its species' special moves, made here one after another as the button is pressed, and which it is making now.
  const moves = (model && SPECIAL_MOVES[model]) || NO_MOVES, performs = useRef<Performance | null>(null);
  const [making, setMaking] = useState<{ id: MoveId } | null>(null), [made, setMade] = useState(0);
  useEffect(() => {
    if (!making) return;
    const done = setTimeout(() => setMaking(null), actOf(making.id).duration * 1000);
    return () => clearTimeout(done);
  }, [making]);
  const perform = () => {
    const id = moves[made % moves.length];
    performs.current = { act: actOf(id), since: 0, side: made % 2 ? -1 : 1 };
    setMaking({ id }); setMade(made + 1);
  };
  // On the web this page is pre-rendered as HTML at build time, when it has no ?species= or ?model=, so the HTML says "No swimming
  // model". The first client render does have them, and React rejects the mismatch (error #418). While hydrating, draw what the HTML
  // had (an empty page); the real page follows at once.
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);

  if (!hydrated) return <ThemedView style={styles.root} />;
  if (!name || (!model && !small)) return <ThemedView style={styles.root}><ThemedText style={styles.empty}>There is no closer look at this one yet.</ThemedText></ThemedView>;

  return <ThemedView style={styles.root}>
    <GestureHandlerRootView style={styles.stage}>
      {ready ? <SceneBoundary><GestureDetector gesture={turning}><View style={styles.canvas} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={art?.caption ?? `${name}, up close`}
        accessibilityHint="You can turn it around to see it from every side" accessibilityActions={[{ name: 'turnLeft', label: 'Turn left' }, { name: 'turnRight', label: 'Turn right' }]} onAccessibilityAction={onAction}><Canvas orthographic flat {...(Platform.OS === 'web' ? { dpr: 1.25 } : {})} frameloop={active ? 'always' : 'demand'} fps={60}
        gl={{ antialias: Platform.OS === 'web' }}
        camera={{ position: [0, 3.8, 9], zoom: 46, near: .1, far: 60 }}
        onCreated={({ camera, invalidate }) => { camera.lookAt(0, .2, 0); redraw.current = invalidate; }} style={styles.canvas}>
        <SceneCamera inspect frame={frame} />
        <SanctuaryEnvironment habitat="lagoon" level={1} active={active} inspect />
        <group ref={held}>{small && creature.gltf && standing ? <MacroCloseUp species={small} gltf={creature.gltf} active={active} turn={turn} pivot={standing.frame.pivot} y={standing.y} />
          : model && gltf ? <AnimatedMarine model={model} gltf={gltf} lane={0} active={active} inspect turn={turn} pivot={frame?.pivot} performs={performs} /> : null}</group>
        <CloseUpStage active={active} frame={frame} subject={held} />
      </Canvas></View></GestureDetector></SceneBoundary> : failed
        ? <SceneUnavailable onRetry={retry} />
        : <ActivityIndicator color={OnWater.ink} style={styles.center} accessibilityLabel="Loading the 3D model" />}
    </GestureHandlerRootView>
    <View style={[styles.caption, { backgroundColor: theme.background }]}>
      <ThemedText type="title" accessibilityRole="header">{name}</ThemedText>
      <ThemedText type="callout" themeColor="textSecondary">{line}</ThemedText>
      {active && gltf && moves.length > 0 && <View style={styles.move}>
        {making ? <ThemedText type="headline" accessibilityLiveRegion="polite">{ENCOUNTER_LABELS[making.id]}</ThemedText>
          : <Button size="md" variant="secondary" onPress={perform} title={moves.length > 1 && made > 0 ? 'See another move' : 'See its special move'} />}
      </View>}
      <ThemedText type="footnote" themeColor="textSecondary">Drag to turn it around</ThemedText>
      {params.preview === '1' && <ThemedText type="footnoteStrong" themeColor="textSecondary">Preview only. Nothing in your collection changes.</ThemedText>}
    </View>
  </ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // (the close-up's stage water, CLOSE_UP, while its model loads)
  stage: { flex: 1, backgroundColor: CLOSE_UP.water },
  canvas: { flex: 1 },
  center: { flex: 1, textAlign: 'center', alignSelf: 'center', justifyContent: 'center', paddingTop: 120 },
  // The caption is a sheet over the foot of the water: page colour, big top corners.
  caption: { padding: Space.s6, gap: Space.s2, marginTop: -Radius.xl, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl },
  // (as tall with the move's name as with the button)
  move: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: Size.buttonMd, marginTop: Space.s2 },
  empty: { padding: Space.s6 },
});
