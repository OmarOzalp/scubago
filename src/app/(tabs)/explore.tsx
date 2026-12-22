import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent, type ViewInstance } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView, type GestureTouchEvent } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useDemoBannerHeight } from '@/components/demo/demo-banner';
import { closeExplorer, rememberOrigin, takeCardEntry } from '@/components/home/explorer-origin';
import { useMayKeep } from '@/components/home/explorer-keep';
import { guideFor, IslandGuide, IslandGuideChip } from '@/components/home/island-guide';
import { IslandArt } from '@/components/home/island-art';
import { OceanOverview, useOceanOverview } from '@/components/home/ocean-overview';
import { OceanSettings, useOceanLight } from '@/components/home/ocean-settings';
import OceanSound from '@/components/home/ocean-sound';
import { ZenMode } from '@/components/home/zen-mode';
import { useOceanPaused } from '@/lib/ocean-pause';
import { useSceneVisible } from '@/hooks/use-scene-active';
import { setLightChoice, useLightChoice } from '@/lib/ocean-light';
import { formatDate } from '@/components/sighting-row';
import { MeetCard } from '@/components/home/meet-card';
import { SanctuaryScene, type ExplorerScene } from '@/components/home/sanctuary-scene';
import { ExplorerCamera } from '@/components/home/three/explorer-camera';
import { WATER } from '@/components/home/three/sanctuary-environment';
import { tapScaleAt } from '@/components/home/three/tap-target';
import { useTip } from '@/components/home/use-tip';
import { Icon, type IconName } from '@/components/icon';
import { Colors, Elevation, OnWater, Radius, Size, Space, TypeScale } from '@/constants/theme';
import { useHomePreferences } from '@/hooks/use-home-preferences';
import { CATALOG_BY_ID } from '@/lib/catalog';
import { ENCOUNTER_LABELS, type Encounter } from '@/lib/encounters';
import { blankPose, createExplorer, createPoseBoard, EXPLORER, explorerViewKey, islandsByView, seenAt, shownWater, waterReach, type FollowTarget, type PoseBoard } from '@/lib/explorer-view';
import { AREAS, foundIslands, HOME_ISLAND, ISLAND_PLACES, ISLANDS, isIsland, islandOf, islandResidents } from '@/lib/archipelago';
import { deriveHome } from '@/lib/home';
import { perfReport } from '@/lib/perf-report';
import { isMacroSpecies, macroResidents } from '@/lib/macro-life';
import { useAppStore, useMySightings, useMyUserId, useSiteById } from '@/lib/store';
import { marineModelFor, swimsInSchool, type Lineup, type MarineModel } from '@/lib/swimming';

/** Ink on the island's water (the scene's own colours, the same in both schemes). */
const ON_WATER = OnWater.ink;
/** How to look about, shown when the explorer opens: the first three times, then never (the switcher says how to sail between islands). */
const MEET = 'Tap an animal to meet it.';
const LOOK = 'Pinch to zoom, drag to look around.';
const HINT_KEY = 'scubago.explorerHintShown.v1';
const HINT_TIMES = 3;
/** How long the hint stays before it fades (ms): long enough to read its two lines. */
const HINT_MS = 7000;

/**
 * The island explorer: the diver's archipelago full screen, every island they have found in one
 * ocean (ISLAND_PLACES in archipelago.ts), to sail between, zoom in on and look around. It opens on
 * the island chosen on Home (`?island=`), its whole ocean and every animal in view, the water
 * filling the screen. Pinch (or the mouse wheel, on the web) zooms in about the fingers to see the
 * smaller things, and back out; a drag moves across the water (and glides on, let go fast), over to
 * the next island; a double tap zooms in on that spot (and back out once as close as it goes);
 * buttons do the same for anyone who can't pinch, and one compact switcher (the island in view, with a chevron) lists the islands to sail to. The
 * label names the island in view. Tapping an animal follows it and invites a response. The islands, their
 * animals and their behavior are Home's; only the camera and the reach of the water are the
 * explorer's (explorer-view.ts).
 *
 * It is a tab of its own (the tab bar draws no button for it and is hidden over it), so closing it does not unmount it: the scene is kept, mounted but
 * asleep (nothing drawn, nothing built, nothing of the collection let in), and opening it again finds the islands there, opened afresh on the island
 * asked for (`?island=`, on every open). A phone short of memory lets the scene go when closed instead (explorer-keep.ts); then it is built afresh at every open.
 */
export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const full = useWindowSize();
  const mine = useMySightings();
  const siteById = useSiteById();
  const owner = useMyUserId();
  const ready = useAppStore((s) => s.ready);
  // On show, or closed (still mounted, as a tab is). Closed, the collection is not let in (a level-up or a new island is built when it is next opened,
  // not while it is out of sight) and, unless it is kept, nor is the scene.
  const focused = useIsFocused();
  const mounted = useSceneMounted(focused, useMayKeep());
  const now = useMemo(() => deriveHome(mine, CATALOG_BY_ID), [mine]);
  const home = useHeld(now, !focused);
  // Every island found so far (src/lib/archipelago.ts), each at its place in the one ocean with its own shores and
  // animals; it opens on the one named (Home's unless another is).
  const params = useLocalSearchParams<{ island?: string; from?: string; follow?: string }>();
  const islands = useMemo(() => foundIslands(home.residents), [home.residents]);
  const places = useMemo(() => islands.map((id) => ({
    key: id, habitat: ISLANDS[id], x: ISLAND_PLACES[id][0], z: ISLAND_PLACES[id][1], residents: islandResidents(home.residents, id),
  })), [islands, home.residents]);
  const centres = useMemo(() => places.map((place) => [place.x, place.z] as const), [places]);
  const opening = Math.max(0, params.island && isIsland(params.island) ? islands.indexOf(params.island) : 0);
  const habitat = ISLANDS[HOME_ISLAND];
  const saved = useHomePreferences(owner);
  const loading = !ready || saved.loading;

  const [explorer] = useState(() => createExplorer({ width: 1, height: 1, level: home.level, islands: centres }, opening));
  const [tapScale, setTapScale] = useState(() => tapScaleAt(explorer.view.zoom));
  useEffect(() => explorer.subscribe((zoom) => setTapScale(tapScaleAt(zoom))), [explorer]);
  // With reduced motion the view doesn't sweep: zoom buttons and double taps jump, and drags don't glide on.
  const reduced = useReducedMotion();
  useEffect(() => explorer.holdStill(reduced), [explorer, reduced]);
  // The screen's size in points (the explorer keeps it, for its limits and the gestures' focal points).
  const [size, setSize] = useState({ width: 1, height: 1 });
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.width > 0 && layout.height > 0) {
      explorer.resize({ width: layout.width, height: layout.height, level: home.level, islands: centres });
      setSize({ width: layout.width, height: layout.height });
    }
  };
  useEffect(() => {
    const { width, height, level, islands: was } = explorer.frame;
    if (width > 1 && height > 1 && (level !== home.level || was !== centres)) explorer.resize({ width, height, level: home.level, islands: centres });
  }, [explorer, home.level, centres]);
  // The water reaches past every edge of the screen (farther on a wide one), rebuilt only when that changes.
  const wide = waterReach({ ...size, level: home.level, islands: centres });
  const reach = useMemo(() => ({ x: wide.x, z: wide.z }), [wide.x, wide.z]);
  // Islands known only now (the collection still loading as it opened): open on the one asked for after all.
  useEffect(() => { explorer.open(opening); }, [explorer, opening]);
  // Opened again (it was kept): on the island asked for this time, the whole ocean in view, as when it opens for the first time.
  const asked = useRef(opening);
  useEffect(() => { asked.current = opening; });
  // (each open is timed for the performance report, from here to its first frame and to all built: src/lib/perf-report.ts)
  const openedOn = useRef(places[opening]?.key ?? HOME_ISLAND);
  useEffect(() => { openedOn.current = places[opening]?.key ?? HOME_ISLAND; });
  // Opened from Home's card with the scene kept (drawn at once), it starts with the island where the card showed it (its middle on this screen:
  // the window's, less the demo banner above it) and eases to its own view as the fade from Home ends. Built afresh, the kept picture of the
  // opening view stands in for it first, and it opens there as before.
  const kept = useRef(false), bannerTop = useRef(0), banner = useDemoBannerHeight();
  useEffect(() => { bannerTop.current = banner ?? 0; if (!focused) kept.current = mounted; });
  useFocusEffect(useCallback(() => {
    perfReport.begin('explorer', openedOn.current);
    const card = takeCardEntry();
    explorer.reopen(asked.current, kept.current && card ? { x: card.x, y: card.y - bannerTop.current, zoom: card.zoom } : null);
  }, [explorer]));
  // Where it was opened from (the route's `from`, as of this open): closing goes back there.
  useEffect(() => { rememberOrigin(params.from); }, [params.from]);
  const [settings, setSettings] = useState(false);
  const mode = useLightChoice();
  const [sound, setSound] = useState(false);
  const [zen, setZen] = useState<ExplorerScene['zen']>();
  const [zenPaused, setZenPaused] = useState(false);
  const oceanPaused = useOceanPaused();
  const visible = useSceneVisible();
  const light = useOceanLight(mode, visible);
  if (!focused && settings) setSettings(false);
  const exitZen = useCallback(() => setZen(undefined), []);
  if (zen && (!focused || !places.some(place => place.key === zen.key))) setZen(undefined);
  useEffect(() => {
    if (zen) zen.drift.pause(!visible || zenPaused || oceanPaused || loading);
    else explorer.endZen();
  }, [explorer, zen, visible, zenPaused, oceanPaused, loading]);
  const close = useCallback(() => zen ? exitZen() : settings ? setSettings(false) : closeExplorer(), [zen, exitZen, settings]);
  // The Android back button closes it as its button does (left to the tabs' own back, it would go to Home even from the screen opened over Rewards).
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => subscription.remove();
  }, [close]));
  // The picture kept of this view as it opens (the same islands, level, island and shape of screen), known once the screen is measured and
  // the collection read (until then the islands and level are not the diver's).
  const pictureKey = light !== 'day' ? undefined : ready && size.width > 1 && size.height > 1
    ? explorerViewKey({ islands: places.map((place) => place.key), level: home.level, opens: places[opening]?.key ?? HOME_ISLAND, width: size.width, height: size.height }) : null;
  // The island in view, named in the label (and marked in the switcher's list); out between two, the archipelago.
  const [over, setOver] = useState(() => explorer.island);
  // The switcher's list of islands, open or not; it closes when the explorer does.
  const [choosing, setChoosing] = useState(false);
  if (!focused && choosing) setChoosing(false);
  useEffect(() => explorer.near(setOver), [explorer]);
  const destinations = useMemo(() => places.map(({ key, x, z, residents }) => {
    const area = AREAS.find((a) => a.id === key)!;
    const name = key === HOME_ISLAND ? saved.preferences.name : area.name;
    const total = [...CATALOG_BY_ID.keys()].filter((id) => islandOf(id) === key).length;
    return { name, x, z, total, count: residents.length, habitat: name !== area.name ? area.name : '' };
  }), [places, saved.preferences.name]);
  const overviewVisible = useOceanOverview(explorer, focused && places.length > 1);

  // Meeting an animal in the water: a tap on it (or a near miss, the scene's tap assist), or the island guide, follows it with its card. Where
  // every animal is (the scene's pose board) and who is on each island (its lineups) come from the scene; an animal met while on show is kept
  // there while it is met (featured), and one called in from those waiting comes on at once, swims in, and is followed as it arrives.
  const [poses] = useState(() => createPoseBoard(explorer.fitsAction));
  const [lineups, setLineups] = useState<ReadonlyMap<string, Lineup>>(NO_LINEUPS);
  const lineupsNow = useRef(lineups);
  useEffect(() => { lineupsNow.current = lineups; });
  const [meeting, setMeeting] = useState<{ id: string; island: string; keep: boolean } | null>(null);
  const [encounter, setEncounter] = useState<{ id: string; action: Encounter } | null>(null);
  useEffect(() => {
    if (!encounter) return;
    const timer = setTimeout(() => setEncounter(null), 3600);
    return () => clearTimeout(timer);
  }, [encounter]);
  // (called in and still to come: the card says it is on its way until the follow begins)
  const [coming, setComing] = useState(false);
  const [guiding, setGuiding] = useState(false);
  // Whether the view is on the animal met (following it, or waiting for it to come), as the explorer says: a finger, the wheel or a button stops a
  // follow (the card stays), and so does the animal leaving every island.
  const [tracking, setTracking] = useState(false);
  useEffect(() => explorer.tracked(on => {
    setTracking(on);
    if (!on) poses.cancelEncounter();
  }), [explorer, poses]);
  useEffect(() => {
    if (!focused || !visible || reduced) poses.cancelEncounter();
  }, [focused, visible, reduced, poses]);
  if (!focused && (meeting || guiding || coming)) { setMeeting(null); setEncounter(null); setGuiding(false); setComing(false); }
  const meet = useCallback((id: string, island: string, called = false) => {
    if (!called && meeting?.id === id && explorer.following && poses.poseOf(id, blankPose())?.wide) {
      setGuiding(false);
      return;
    }
    const onShow = !!lineupsNow.current.get(island)?.shown.some((s) => s.species.id === id) || swimsInSchool(id);
    setMeeting({ id, island, keep: called || onShow });
    setGuiding(false);
    setComing(called);
    explorer.follow(followTarget(poses, id), called);
    const action = !called && !reduced ? poses.encounter(id, value => setEncounter({ id, action: value })) : null;
    setEncounter((last) => action ? { id, action } : !called && last?.id === id ? last : null);
  }, [explorer, poses, reduced, meeting?.id]);
  const parting = () => { setMeeting(null); setEncounter(null); setComing(false); explorer.unfollow(); };
  useEffect(() => {
    if (!coming) return;
    const timer = setInterval(() => { if (!explorer.awaiting) setComing(false); }, 400);
    return () => clearInterval(timer);
  }, [coming, explorer]);
  // Opened to follow an animal (`?follow=`, from Home's meet card): it is called in at its island (kept on show), and followed as it comes into
  // view. (After the open itself, above, which starts the view afresh.) The ask is taken once, by the open it came with: it is cleared from the
  // route as it is taken, so coming back to the explorer from a page opened over it (the animal's page, the 3D close-up, an area's set) does
  // not call the animal in again, nor bring back a card that was closed, nor take the place of another animal met since.
  const followAsked = useRef(params.follow);
  useEffect(() => { followAsked.current = params.follow; });
  useFocusEffect(useCallback(() => {
    const follow = followAsked.current, species = follow ? CATALOG_BY_ID.get(follow) : undefined;
    if (!follow) return;
    followAsked.current = undefined;
    router.setParams({ follow: undefined });
    if (species && (marineModelFor(species) || swimsInSchool(follow))) meet(follow, islandOf(follow), true);
  }, [meet]));
  const featured = useMemo(() => (meeting?.keep ? { [meeting.island]: [meeting.id] } : undefined), [meeting]);
  const met = meeting ? home.residents.find((r) => r.species.id === meeting.id) : undefined;
  const firstSite = met && siteById(met.firstSeenSiteId);
  const memory = met ? `First seen${firstSite ? ` at ${firstSite.name} ·` : ''} ${formatDate(met.firstSeenOn)}` : undefined;
  const visit = (index: number) => {
    parting();
    setChoosing(false);
    setGuiding(false);
    explorer.visit(index);
  };
  const showOcean = () => {
    parting();
    setChoosing(false);
    setGuiding(false);
    explorer.showAll();
  };
  // The island the label names (and the guide is for): the one in view, or, while the view is on an animal met (following it, or waiting for it),
  // its own (a follow takes the view out over its water, which may lie nearer the next island's middle than its own). Once a finger has stopped
  // the follow (the card stays), the island in view again.
  const metAt = meeting && tracking ? places.findIndex((place) => place.key === meeting.island) : -1;
  const atMap = overviewVisible && !met;
  const openSettings = () => { setChoosing(false); setGuiding(false); setSettings(true); };
  const current = metAt >= 0 ? metAt : over;
  const shown = places[current];
  const zenIndex = zen ? places.findIndex(place => place.key === zen.key) : shown ? current : opening;
  const startZen = () => {
    parting();
    setSettings(false);
    setChoosing(false);
    setGuiding(false);
    setZenPaused(false);
    setZen({ key: places[zenIndex].key, drift: explorer.startZen(zenIndex) });
  };
  const title = atMap ? `${places.length} islands` : destinations[current]?.name ?? 'Your archipelago';
  // The island guide, for the island in view: who is on show, who waits, and how many are still to find.
  const found = useMemo(() => new Set(home.residents.map((r) => r.species.id)), [home.residents]);
  const guide = shown && isIsland(shown.key) ? guideFor(shown.key, shown.residents, lineups.get(shown.key), found) : null;
  const [cardHeight, setCardHeight] = useState(0);
  // The zoom buttons sit at the bottom right, lifted over the card while it is up; the guide's sheet, under its chip, ends above them (it
  // scrolls when a short screen leaves it less room than it needs).
  const controlsBottom = insets.bottom + Space.s5 + (met ? cardHeight + Space.s1 : 0);
  const guideTop = insets.top + Space.s3 + Size.hit + Space.s1;
  const short = size.height <= 500 && size.width > size.height;
  useEffect(() => {
    explorer.followInsets(guideTop + Size.hit, insets.bottom + Space.s4 + (cardHeight || (short ? 88 : 156)));
  }, [explorer, guideTop, insets.bottom, cardHeight, short]);
  const sheetRoom = Math.max(160, size.height - guideTop - Size.hit - Space.s1 - (controlsBottom + 3 * Size.hit + 2 * Space.s3) - Space.s3);

  const gesture = useMemo(() => {
    const fromMiddle = (x: number, y: number) => [x - explorer.frame.width / 2, y - explorer.frame.height / 2] as const;
    // The fingers down (points from the middle of the screen); a lifting finger is still listed with the touch that lifts it.
    const fingers = (event: GestureTouchEvent, lifting = false) => {
      const gone = new Set(lifting ? event.changedTouches.map((t) => t.id) : []);
      return event.allTouches.filter((t) => !gone.has(t.id)).map((t) => { const [x, y] = fromMiddle(t.x, t.y); return { id: t.id, x, y }; });
    };
    // The explorer follows the fingers themselves, from the first touch: their middle drags the water and their
    // spread zooms, so the view never waits for a gesture to be recognized and then jumps to catch up. It tells
    // a double tap from them too (a tap gesture here would count two quick pinches as one). The drag and the
    // pinch are here to claim the touch once it moves or spreads, so it never also taps an animal.
    const drag = Gesture.Pan().runOnJS(true).minDistance(6).averageTouches(true)
      .onTouchesDown((event) => explorer.touch(fingers(event)))
      .onTouchesMove((event) => explorer.touch(fingers(event)))
      .onTouchesUp((event) => explorer.touch(fingers(event, true)))
      .onTouchesCancelled(() => explorer.touch([], undefined, true));
    const pinch = Gesture.Pinch();
    return Gesture.Simultaneous(drag, pinch);
  }, [explorer]);

  // The web: the mouse wheel (and a trackpad's pinch, which arrives as a wheel with ctrl held) zooms about the pointer.
  const surface = useRef<ViewInstance>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || zen) return;
    const node = surface.current as unknown as HTMLElement | null;
    if (!node?.addEventListener) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = node.getBoundingClientRect();
      explorer.zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? .01 : .0015)), event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
    };
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, [explorer, zen]);

  // The reef's small life shows only up close: say it is there to find.
  const hiding = places.reduce((sum, place) => sum + macroResidents(place.residents).length, 0);
  const small = hiding === 0 ? '' : hiding === 1 ? 'A small creature lives on the reef. Zoom in to find it.' : `${hiding} small creatures live on the reef. Zoom in to find them.`;
  // What the screen shows of the water, for the animals' arrivals and departures (written over: an animal swimming off asks every step).
  const [water] = useState(() => ({ x: 0, z: 0, halfX: 0, halfZ: 0 }));
  // The scene, made again only when something it shows changes (not each time the screen is drawn for another reason: it is not drawn at all while closed).
  const explorerScene = useMemo<ExplorerScene>(() => ({
    light, zen,
    camera: <ExplorerCamera explorer={explorer} />, tapScale, reach, zoom: () => explorer.view.zoom, focus: (x, z, zoom) => explorer.focus(x, z, zoom),
    shows: () => shownWater(explorer.frame, explorer.view, water), lookForLife: explorer.lookForLife,
    // What to build first is what the view is over or nears; the picture kept of the view it opens on stands in until the scene is drawn.
    near: () => { const { order, near } = islandsByView(explorer.frame, explorer.view); return { order: order.map((i) => places[i]?.key).filter(Boolean), near }; },
    pictureKey, opening: () => explorer.opening, watch: explorer.watch, busy: () => explorer.touching || explorer.moving,
  }), [explorer, tapScale, reach, places, pictureKey, water, light, zen]);
  const scene = useMemo(() => (
    <SanctuaryScene habitat={habitat} level={home.level} residents={home.residents} islands={places} loading={loading} paused={!!zen && (zenPaused || !visible)} onInspect={inspect} explorer={explorerScene}
      onMeet={meet} poses={poses} featured={featured} onLineups={setLineups} />
  ), [habitat, home.level, home.residents, places, loading, explorerScene, meet, poses, featured, zen, zenPaused, visible]);
  const button = (icon: IconName, label: string, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6}
      style={({ pressed }) => [styles.button, { opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={22} color={ON_WATER} weight="bold" />
    </Pressable>
  );

  // (as big as the window whatever the tab bar does around it: shown, the explorer has no bar, but out of sight it is under one; its size stays what it was drawn at)
  return <GestureHandlerRootView style={[styles.root, { backgroundColor: WATER[habitat], width: full.width, height: full.height }]}>
    {!zen && sound && focused && visible && !loading && <OceanSound habitat={shown?.habitat ?? habitat} />}
    <View style={styles.fill} pointerEvents={settings || zen ? 'none' : 'auto'} accessibilityElementsHidden={settings || !!zen}
      importantForAccessibility={settings || zen ? 'no-hide-descendants' : 'auto'}>
    <GestureDetector gesture={gesture}>
      <View ref={surface} style={styles.fill} onLayout={onLayout} collapsable={false}>
        {mounted && scene}
      </View>
    </GestureDetector>
    {!zen && <>
    {atMap && !choosing && <OceanOverview explorer={explorer} destinations={destinations}
      insets={insets} onVisit={visit} />}
    <View style={[styles.top, { paddingTop: insets.top + Space.s3, paddingLeft: insets.left + Space.s4, paddingRight: insets.right + Space.s4 }]} pointerEvents="box-none">
      {button('close', 'Close the explorer', close)}
      {/* The island in view, by its name alone; with several islands it is the switcher (tap for the list). A very long name is cut short with an ellipsis rather than run on into the buttons either side. */}
      {places.length > 1
        ? <Pressable style={({ pressed }) => [styles.pill, styles.switcher, { opacity: pressed ? 0.7 : 1 }]} accessibilityRole="button" accessibilityState={{ expanded: choosing }} accessibilityLiveRegion="polite"
          accessibilityLabel={`${title}. Choose an island`} onPress={() => { setGuiding(false); setChoosing((value) => !value); }} hitSlop={6}>
          <Icon name="island" size={18} color={OnWater.accent} />
          <Text numberOfLines={1} style={[styles.pillText, styles.pillName]}>{title}</Text>
          <Icon name={'chevronDown'} size={16} color={ON_WATER} weight="bold" />
        </Pressable>
        : <View style={styles.pill} accessible accessibilityLabel={`Your island, ${title}`} accessibilityLiveRegion="polite"><Text numberOfLines={1} style={styles.pillText}>{title}</Text></View>}
      {!atMap && button(light, 'Ocean settings', openSettings)}
    </View>
    {/* The island guide: one line under the island's name, opening who lives there. */}
    {!atMap && guide && guide.here > 0 && !choosing && <View style={[styles.guide, { top: guideTop }]} pointerEvents="box-none">
      <IslandGuideChip data={guide} open={guiding} onPress={() => setGuiding((value) => !value)} />
      {guiding && <IslandGuide data={guide} style={[styles.guideSheet, { maxHeight: sheetRoom }]}
        onFollow={(id) => meet(id, guide.island)} onCallIn={(id) => meet(id, guide.island, true)}
        onSpecies={(id) => router.push(`/species/${id}`)}
        onFind={(area) => { setGuiding(false); router.push(`/rewards/collections/area-${area}`); }} />}
    </View>}
    {places.length > 1 && choosing && <>
      <Pressable style={[StyleSheet.absoluteFill, { top: guideTop }]} accessible={false} onPress={() => setChoosing(false)} />
      <ScrollView style={[styles.list, { top: guideTop, maxHeight: Math.max(120, size.height - guideTop - insets.bottom - Space.s4) }]}
        contentContainerStyle={styles.listContent} accessibilityViewIsModal>
        {destinations.map(({ name, habitat, count, total }, i) => {
          const here = !atMap && i === current;
          return <Pressable key={places[i].key} accessibilityRole="button" accessibilityState={{ selected: here }}
            accessibilityLabel={`${name}${habitat ? `, ${habitat}` : ''}${here ? ', in view' : ''}. Sail there`}
            accessibilityValue={{ text: `${count} of ${total} species logged` }} onPress={() => visit(i)}
            style={({ pressed }) => [styles.row, here && styles.selected, { opacity: pressed ? 0.7 : 1 }]}>
            <View style={[styles.art, { backgroundColor: WATER[places[i].habitat] }]} pointerEvents="none">
              <IslandArt habitat={places[i].habitat} />
            </View>
            <View style={styles.rowText}>
              <Text numberOfLines={1} style={styles.islandText}>{name}</Text>
              {!!habitat && <Text numberOfLines={1} style={styles.habitatText}>{habitat}</Text>}
              <View style={styles.track}><View style={[styles.progress, { width: `${100 * count / Math.max(1, total)}%` }]} /></View>
            </View>
            <Text style={styles.count}>{count} / {total}</Text>
            {here && <Icon name="check" size={18} color={ON_WATER} weight="bold" />}
          </Pressable>;
        })}
        {atMap ? <Pressable style={styles.row} accessibilityRole="button" accessibilityLabel="Ocean settings" onPress={openSettings}>
          <Icon name={light} size={22} color={OnWater.accent} />
          <Text style={styles.islandText}>Ocean settings</Text>
        </Pressable> : <Pressable style={styles.row} accessibilityRole="button" onPress={showOcean}>
          <Icon name="map" size={22} color={OnWater.accent} />
          <Text style={styles.islandText}>View all islands</Text>
        </Pressable>}
      </ScrollView>
    </>}
    {met && !choosing && <View style={[styles.meet, short && { maxWidth: 720 }, { bottom: insets.bottom + Space.s4 }]} pointerEvents="box-none" onLayout={(event) => setCardHeight(event.nativeEvent.layout.height)}>
      <MeetCard entry={met} memory={memory} landscape={short} onWay={coming} onClose={parting}
        behaviour={encounter && encounter.id === met.species.id ? ENCOUNTER_LABELS[encounter.action] : undefined}
        onPage={() => router.push(`/species/${met.species.id}`)}
        onInspect={marineModelFor(met.species) || isMacroSpecies(met.species.id) ? () => router.push({ pathname: '/inspect', params: { species: met.species.id } }) : undefined} />
    </View>}
    {/* (lifted over the card while it is up) */}
    {!choosing && <View style={[styles.controls, { paddingBottom: controlsBottom, paddingRight: insets.right + Space.s4 }]} pointerEvents="box-none">
      {button('plus', 'Zoom in', () => explorer.zoomBy(EXPLORER.step))}
      {button('minus', 'Zoom out', () => explorer.zoomBy(1 / EXPLORER.step))}
      {button(places.length > 1 ? 'map' : 'locate', 'Show the whole ocean', showOcean)}
    </View>}
    {focused && <Hint hidden={!!met || atMap || choosing || guiding || settings} small={small} bottom={insets.bottom + 26} reduced={reduced} />}
    </>}
    </View>
    {zen && places[zenIndex] && <ZenMode name={destinations[zenIndex].name} bottom={insets.bottom}
      habitat={places[zenIndex].habitat} visible={focused && visible && !loading} reduced={reduced}
      paused={zenPaused} onPause={() => setZenPaused(value => !value)} exit={exitZen} />}
    {settings && <OceanSettings top={guideTop} bottom={insets.bottom + Space.s4} mode={mode} sound={sound}
      island={destinations[zenIndex]?.name} startZen={!loading && places[zenIndex] ? startZen : undefined}
      onLight={setLightChoice} onSound={() => setSound((value) => !value)} dismiss={() => setSettings(false)} />}
  </GestureHandlerRootView>;
}

/**
 * The window's size, less the demo banner's height when it is up (the screen is laid out under it: at the window's own height the bottom
 * of the explorer, with its zoom buttons, was pushed off the screen by that much). On the web a page opened at /explore is rendered ahead as
 * HTML with a window of 0 x 0, and hydrating it keeps the HTML's style when the first render on the page gives another size (React does not
 * patch styles while hydrating): the explorer stayed 0 x 0, a blank page with only its buttons, for good. So while hydrating it gives what the
 * HTML had, and React renders again with the real size straight after (a store whose server snapshot differs from the client's). A banner not
 * measured yet (the page loaded straight into the demo) keeps it so a moment longer, so the scene is sized once, less the banner, rather than
 * at the window's height and again a frame later (explore-hydration.test.js). On a phone, and on the web after a tap, it is the size at once.
 * (Exported for that test.)
 */
export function useWindowSize() {
  const window = useWindowDimensions(), banner = useDemoBannerHeight();
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);
  const height = banner === null ? 0 : Math.max(0, window.height - banner);
  return useMemo(() => (hydrated && banner !== null ? { width: window.width, height } : NO_SIZE), [hydrated, banner, window.width, height]);
}
const noSubscription = () => () => {};
const NO_SIZE = { width: 0, height: 0 };

const NO_LINEUPS: ReadonlyMap<string, Lineup> = new Map();

/**
 * What the explorer follows for an animal met (explorer-view.ts `follow`): where it is now, read from the scene's pose board every frame into a
 * pose and a target kept for it (nothing is made per frame), at the water's level where it is seen (seenAt), and whether it stays where it is
 * (one of the reef's small creatures: the view eases to it once); null once it is off every island.
 */
function followTarget(poses: PoseBoard, id: string) {
  const pose = blankPose(), target: FollowTarget = { x: 0, z: 0, heading: 0, length: 1, seen: false, arriving: false, fixed: false };
  return () => {
    if (!poses.poseOf(id, pose)) return null;
    target.wide = pose.wide;
    target.actionSpan = pose.actionSpan;
    target.x = pose.wide ? pose.aimX ?? pose.x : pose.x;
    target.z = pose.wide ? pose.aimZ ?? pose.z : seenAt(pose.z, pose.y);
    target.heading = pose.heading; target.length = pose.length;
    target.seen = pose.seen; target.arriving = pose.arriving; target.fixed = pose.kind === 'fixed';
    return target;
  };
}

/** What to do with the scene when asked to look at it: `await`ed by nobody, so a plain function. */
const inspect = (model: MarineModel) => router.push({ pathname: '/inspect', params: { model, preview: '1' } });

/** Time for the explorer to fade out before an unkept scene is let go (ms): a little over the tab's fade. */
const FADE_OUT_MS = 600;

/**
 * Whether the scene is mounted. While the explorer is on show, yes; closed, only if it is kept (explorer-keep.ts), and otherwise
 * until it has faded out of sight, then it goes (it is built afresh at the next open, as it always was).
 */
function useSceneMounted(focused: boolean, keeps: boolean) {
  const [visited, setVisited] = useState(focused);
  if (focused && !visited) setVisited(true);
  const [was, setWas] = useState(focused);
  const [fading, setFading] = useState(false);
  if (was !== focused) { setWas(focused); setFading(!focused); }
  useEffect(() => {
    if (!fading) return;
    const timer = setTimeout(() => setFading(false), FADE_OUT_MS);
    return () => clearTimeout(timer);
  }, [fading]);
  return focused || (visited && (keeps || fading));
}

/** `value`, but while `hold` is set the last one before it was (the collection is not let into a closed explorer). */
function useHeld<T>(value: T, hold: boolean): T {
  const [held, setHeld] = useState(value);
  if (!hold && held !== value) setHeld(value);
  return hold ? held : value;
}

/** The hint at the bottom: there each of the first few times the explorer is opened (it is mounted afresh at every open), and fades once it has been read. */
function Hint({ small, bottom, reduced, hidden }: { small: string; bottom: number; reduced: boolean; hidden: boolean }) {
  const tip = useTip(HINT_KEY, { times: HINT_TIMES });
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const timer = setTimeout(() => Animated.timing(opacity, { toValue: 0, duration: reduced ? 0 : 600, useNativeDriver: Platform.OS !== 'web' }).start(), HINT_MS);
    return () => clearTimeout(timer);
  }, [opacity, reduced]);
  if (hidden || !tip.show) return null;
  return <Animated.View style={[styles.hint, { bottom, opacity }]} pointerEvents="none">
    <Text style={styles.hintText}>{[MEET, small || LOOK].join('\n')}</Text>
  </Animated.View>;
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0 },
  fill: { flex: 1 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: Space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Space.s2 },
  // Everything drawn over the water is one near-opaque panel in the water's own ink, lifted by a soft shadow (no border).
  pill: { flexShrink: 1, minWidth: 0, minHeight: Size.hit, justifyContent: 'center', paddingHorizontal: Space.s4, borderRadius: Radius.pill, backgroundColor: OnWater.panel, boxShadow: Elevation.light.card },
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Space.s2 },
  pillName: { flexShrink: 1 },
  list: { position: 'absolute', alignSelf: 'center', width: 370, maxWidth: '94%', overflow: 'hidden', zIndex: 2, borderRadius: Radius.lg, backgroundColor: OnWater.panel, boxShadow: Elevation.light.raised },
  row: { minHeight: Size.hit, flexDirection: 'row', alignItems: 'center', gap: Space.s3, paddingVertical: Space.s2, paddingHorizontal: Space.s4 },
  rowText: { flex: 1, minWidth: 0 },
  habitatText: { ...TypeScale.footnote, color: OnWater.inkSoft },
  listContent: { padding: Space.s2 },
  selected: { backgroundColor: Colors.light.actionSoft, borderRadius: Radius.md },
  art: { width: 46, height: 46, borderRadius: Radius.pill, overflow: 'hidden' },
  count: { ...TypeScale.footnoteStrong, color: ON_WATER, fontVariant: ['tabular-nums'] },
  track: { height: 4, marginTop: Space.s1, backgroundColor: Colors.light.wash, borderRadius: Radius.pill },
  progress: { height: 4, backgroundColor: OnWater.accent, borderRadius: Radius.pill },
  islandText: { ...TypeScale.bodyStrong, color: ON_WATER },
  pillText: { ...TypeScale.headline, color: ON_WATER },
  controls: { position: 'absolute', right: 0, bottom: 0, gap: Space.s3 },
  button: { width: Size.hit, height: Size.hit, borderRadius: Radius.pill, backgroundColor: OnWater.panel, boxShadow: Elevation.light.card, alignItems: 'center', justifyContent: 'center' },
  hint: { position: 'absolute', left: Space.s4, right: 76, alignItems: 'center' },
  guide: { position: 'absolute', left: Space.s4, right: Space.s4, alignItems: 'center', gap: Space.s1 },
  guideSheet: { width: '100%', maxWidth: 660 },
  meet: { position: 'absolute', width: '92%', maxWidth: 500, alignSelf: 'center' },
  hintText: { ...TypeScale.subheadStrong, color: ON_WATER, textAlign: 'center', backgroundColor: OnWater.veil, paddingHorizontal: Space.s3, paddingVertical: Space.s2, borderRadius: Radius.md, overflow: 'hidden' },
});
