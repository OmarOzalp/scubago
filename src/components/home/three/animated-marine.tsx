import { useContext, useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AnimationMixer, Euler, Group, Mesh, Object3D, Quaternion, SkinnedMesh, Vector3, type Material } from 'three';
import { OceanContext } from './ocean-context';
import { useSceneQuality } from './scene-quality';
import { costKey, costOff } from './cost-switches';
import { lightenForCard } from './card-lod';
import type { OceanUniforms } from './ocean-mesh';
import { FLOOR_BIAS, prepareUnderwater, underwaterRimGLSL, underwaterUnveilGLSL, type ReefLook } from './underwater-material';
import { attachSwimRig, memberLook, steerOf, swimDrive } from './swim-rig-driver';
import { MARINE_SIZE, TAP_SHAPES, TAP_SLOP, tapTarget } from './tap-target';
import { disposeSkeletons } from './skeleton-dispose';
import { closeUpUniforms } from './animal-shading';
import { CLOSE_UP_POSE, pivotOffset, type Turn } from './scene-camera';
import { EXPLORER_MARKS, markOnce, SceneMarksContext, type SceneMarks } from './scene-marks';
import { IslandFocusContext } from './island-focus';
import { perfReport } from '@/lib/perf-report';
import { freezeMatrices } from './static-matrix';
import { onScreen } from './view-cull';
import { MOVEMENT, type MarineMotion, type MarinePose } from '@/lib/marine-motion';
import { showreel, SHOWREEL_SECONDS, SWIM_RIGS, type ShowreelBeat, type SwimDrive, type SwimRigModel } from '@/lib/marine-rigs';
import { PASS, sampleDive } from '@/lib/ocean-depth';
import { poseAct, restingPose, toneOf, type Act, type ActPose } from '@/lib/acts';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { advanceSwimTime, sampleSwimPath, type MarineModel } from '@/lib/swimming';
import type { Steps } from '@/lib/slices';

const SIZE: Record<MarineModel, number> = MARINE_SIZE;
// The source shark cycle is fast; slower playback gives it a relaxed cruising gait. Species clips
// (only played if a rig bone is missing) are already baked at their cruising stroke rate.
const GAIT: Record<MarineModel, number> = {
  shark: .58, manta: .85, 'reef-fish': .68, 'whale-shark': 1, 'tiger-shark': 1, 'great-white-shark': 1, 'scalloped-hammerhead': 1, 'reef-manta': 1, 'mola-mola': 1,
  'green-turtle': 1, 'bottlenose-dolphin': 1, 'day-octopus': 1, 'giant-cuttlefish': 1, 'giant-moray': 1,
  'giant-pacific-octopus': 1, 'blue-ringed-octopus': 1, 'mimic-octopus': 1, 'coconut-octopus': 1, 'broadclub-cuttlefish': 1, 'flamboyant-cuttlefish': 1, 'bigfin-reef-squid': 1, 'bobtail-squid': 1, 'chambered-nautilus': 1,
  'great-barracuda': 1, sailfish: 1, 'california-sea-lion': 1, 'spotted-eagle-ray': 1, 'golden-jellyfish': 1, clownfish: 1,
  'humpback-whale': 1, 'sperm-whale': 1, 'oceanic-whitetip': 1, 'leatherback-turtle': 1, 'oceanic-manta': 1,
  'harbor-seal': 1, 'sea-otter': 1, garibaldi: 1, 'leafy-seadragon': 1, orca: 1,
  'marine-iguana': 1, 'galapagos-shark': 1, 'thresher-shark': 1, 'giant-trevally': 1, 'king-angelfish': 1,
  dugong: 1, sawfish: 1, 'lemon-shark': 1, 'southern-stingray': 1, tarpon: 1,
  'grey-reef-shark': 1, 'blacktip-reef-shark': 1, 'whitetip-reef-shark': 1, 'hawksbill-turtle': 1, 'napoleon-wrasse': 1, 'bumphead-parrotfish': 1,
  'sand-tiger-shark': 1, 'loggerhead-turtle': 1, 'goliath-grouper': 1, lionfish: 1,
  'bull-shark': 1, 'bull-ray': 1, 'cownose-ray': 1,
  'nurse-shark': 1, 'zebra-shark': 1, 'tasselled-wobbegong': 1, 'blue-shark': 1, 'common-minke-whale': 1, 'short-finned-pilot-whale': 1, 'west-indian-manatee': 1, 'common-dolphin': 1, 'basking-shark': 1, 'spinner-dolphin': 1, 'great-hammerhead': 1, 'shortfin-mako': 1, 'silvertip-shark': 1, 'olive-ridley-turtle': 1, 'weedy-seadragon': 1, 'giant-sea-bass': 1, 'bat-ray': 1, 'silky-shark': 1, 'angelshark': 1, 'queen-angelfish': 1, 'emperor-angelfish': 1, 'moorish-idol': 1, 'french-angelfish': 1, 'blue-tang': 1, 'bluespotted-ribbontail-ray': 1, 'yellow-boxfish': 1, 'clown-triggerfish': 1, 'porcupinefish': 1, 'stoplight-parrotfish': 1, 'oriental-sweetlips': 1, 'star-puffer': 1, 'queen-triggerfish': 1, 'masked-butterflyfish': 1, 'sea-goldie': 1, 'yellowhead-jawfish': 1, 'mandarinfish': 1, 'stonefish': 1, 'leaf-scorpionfish': 1, 'giant-frogfish': 1, 'crocodilefish': 1, 'flying-gurnard': 1, 'munks-devil-ray': 1, 'marbled-ray': 1, 'giant-guitarfish': 1, 'marbled-electric-ray': 1, 'lingcod': 1, 'pygmy-sweeper': 1, 'longnose-hawkfish': 1, 'trumpetfish': 1, 'titan-triggerfish': 1, 'picasso-triggerfish': 1, 'raccoon-butterflyfish': 1, 'bluestreak-cleaner-wrasse': 1,
  'yellowfin-tuna': 1, 'dogtooth-tuna': 1, 'ribbon-eel': 1, 'garden-eel': 1, 'common-seahorse': 1,
  'epaulette-shark': 1, 'brownbanded-bamboo-shark': 1, 'bowmouth-guitarfish': 1, 'giant-grouper': 1, 'potato-cod': 1, 'chevron-barracuda': 1, 'circular-batfish': 1, 'green-moray': 1, 'wolf-eel': 1, 'banded-sea-krait': 1,
};
const rigModel = (model: MarineModel) => (Object.hasOwn(SWIM_RIGS, model) ? model as SwimRigModel : null);
const where = new Vector3();
/** The reef's animals draw with their own look: those on the bottom set back, all with color states (and the moray's den). */
function reefLook(model: MarineModel): ReefLook | undefined {
  const habitat = MOVEMENT[model].habitat ?? 'open-water';
  return habitat === 'open-water' ? undefined : { bias: habitat === 'reef-edge' ? 0 : FLOOR_BIAS };
}
/**
 * In the close-up some animals show their own way of moving: the octopus walking, the cuttlefish
 * hovering, the moray breathing in its den, the clownfish and the garibaldi rowing in place, the
 * barracuda lurking, the sailfish with its sail raised, the jellyfish pulsing gently, the seadragon
 * drifting on its fluttering fins, the garden eels and the seahorse swaying where they stand.
 */
const CLOSE_UP: Partial<Record<MarineModel, Partial<SwimDrive>>> = {
  'day-octopus': { effort: .8 }, 'giant-cuttlefish': { effort: .25 }, 'giant-moray': { effort: .25, rest: 1 },
  'giant-pacific-octopus': { effort: .8 }, 'blue-ringed-octopus': { effort: .8 }, 'mimic-octopus': { effort: .8 }, 'coconut-octopus': { effort: .8 }, 'flamboyant-cuttlefish': { effort: .8 },
  'broadclub-cuttlefish': { effort: .25 }, 'bigfin-reef-squid': { effort: .4 }, 'bobtail-squid': { effort: .5 }, 'chambered-nautilus': { effort: .6 },
  clownfish: { effort: .3 }, 'great-barracuda': { effort: .3 }, sailfish: { effort: .5, sail: 1 }, 'golden-jellyfish': { effort: .6 },
  garibaldi: { effort: .3 }, 'leafy-seadragon': { effort: .3 }, 'king-angelfish': { effort: .3 },
  'ribbon-eel': { effort: .6 }, 'garden-eel': { effort: .25 }, 'common-seahorse': { effort: .5 },
  'epaulette-shark': { effort: .5 }, 'green-moray': { effort: .25, rest: 1 }, 'wolf-eel': { effort: .25, rest: 1 },
};
type Reel = readonly (readonly [number, Partial<SwimDrive>])[];
const OCTOPUS_REEL: Reel = [[0, { effort: .8, ground: 1 }], [10, { effort: .25, rest: 1, ground: 1 }], [17, { effort: 1.5, jet: 1, ground: 0 }], [18.2, { effort: .6, ground: 0 }], [21, { effort: .8, ground: 1 }]];
const WALK_REEL: Reel = [[0, { effort: .8, ground: 1 }], [11, { effort: .25, rest: 1, ground: 1 }], [18, { effort: .8, ground: 1 }]];
/**
 * The reef's own animals go through their close-up states in turn over the showreel (seconds from its start, each held until the next):
 * the octopus walks, settles, jets and glides; the cuttlefish hovers, swims and jets; the moray rests in its den and swims out.
 */
export const REEF_REEL: Partial<Record<MarineModel, Reel>> = {
  'day-octopus': OCTOPUS_REEL,
  'giant-cuttlefish': [[0, { effort: .25 }], [11, { effort: 1 }], [17, { effort: 1.5, jet: 1 }], [18, { effort: .25 }]],
  'giant-moray': [[0, { effort: .25, rest: 1 }], [12, { effort: .9 }], [20, { effort: .25, rest: 1 }]],
  'giant-pacific-octopus': OCTOPUS_REEL, 'blue-ringed-octopus': OCTOPUS_REEL, 'mimic-octopus': OCTOPUS_REEL,
  // (the coconut octopus never lets go of its shell: it walks and settles; the flamboyant cuttlefish walks and stands)
  'coconut-octopus': WALK_REEL, 'flamboyant-cuttlefish': WALK_REEL,
  'broadclub-cuttlefish': [[0, { effort: .25 }], [11, { effort: 1 }], [17, { effort: 1.5, jet: 1 }], [18, { effort: .25 }]],
  'green-moray': [[0, { effort: .25, rest: 1 }], [12, { effort: .9 }], [20, { effort: .25, rest: 1 }]],
  'wolf-eel': [[0, { effort: .25, rest: 1 }], [13, { effort: .8 }], [21, { effort: .25, rest: 1 }]],
};


/** The measuring switches (cost-switches.ts) an animal's parts are built with: none, unless the web app was opened with `?cost=`. */
const SWITCHED = (['animals', 'opaque', 'rim', 'unveil', 'grade', 'refraction', 'wave', 'skin'] as const).some(costOff);
const GRADE_GLSL = /float toneLuma = [^;]*;\s*diffuseColor\.rgb = max\(vec3\(0\.0\), \(mix\(vec3\(toneLuma\)[^;]*;/;
const UNVEIL_GLSL = underwaterUnveilGLSL('animalLook.x', 'diveVeil.a', 'diveVeil.rgb');
/** Leave out what the measuring switches name from an animal in the water (`open`: an open-water one): only when one is on. */
function switchCosts(scene: Object3D, open: boolean) {
  if (!SWITCHED) return;
  if (open && costOff('animals')) scene.visible = false;
  const materials = new Set<Material>();
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    if (costOff('skin') && object instanceof SkinnedMesh) Object.defineProperty(object, 'isSkinnedMesh', { value: false });
    if (costOff('refraction')) object.onBeforeRender = Object3D.prototype.onBeforeRender;
    for (const material of [object.material].flat() as Material[]) materials.add(material);
  });
  for (const material of materials) {
    if (costOff('opaque')) material.transparent = false;
    const compile = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      if (costOff('rim')) shader.fragmentShader = shader.fragmentShader.replace(underwaterRimGLSL, '');
      if (costOff('unveil')) shader.fragmentShader = shader.fragmentShader.replace(UNVEIL_GLSL, '');
      if (costOff('grade')) shader.fragmentShader = shader.fragmentShader.replace(GRADE_GLSL, '');
      if (costOff('wave')) shader.vertexShader = shader.vertexShader.replace('uOceanSurface + oceanWave(oceanWorld.xz).y - oceanWorld.y', 'uOceanSurface - oceanWorld.y');
    };
    material.customProgramCacheKey = () => `${key()}${costKey()}`;
  }
}

/** How long an animal takes to emerge from the deep where it is (s), when it comes on show late (its model just loaded). */
const EMERGE_SECONDS = 1.6;
/** How long (s) an animal's deep passes take to start or stop hiding it as its island leaves or takes the explorer's focus (its shadow's too). */
export const HIDE_SECONDS = 1;

/**
 * Measure ahead, on a clone of its own that is then let go, what an animal of this model measures as it mounts: where along its body
 * each vertex is (prepareUnderwater) and its body's box for a tap target (tapTarget, which skins every vertex), both kept for every
 * clone of the parsed model. In two steps (slices.ts), each a short task under an interpreter rather than both in the task that mounts it.
 */
export function* measureMarine(model: MarineModel, gltf: GLTF): Steps<void> {
  const probe = clone(gltf.scene), underwater = prepareUnderwater(probe, undefined, false, reefLook(model), gltf.scene);
  underwater.dispose();
  yield;
  tapTarget(probe, SIZE[model], 1, TAP_SHAPES[model], gltf.scene);
  disposeSkeletons(probe);
}

/** Whether a scene draws its animals as Home's card does, with their lighter triangles (card-lod.ts): not the explorer, which zooms in. */
export const drawsLight = (marks: SceneMarks) => marks !== EXPLORER_MARKS;

/**
 * An animal of `model` as it mounts: a clone of the parsed model (`source`, its scene) with a skeleton of its own (SkeletonUtils.clone, so
 * several can share one parsed rig), dressed for the water it swims in (`underwater`; none in the close-up, `inspect`, which draws it as it
 * is) and, on Home's card (`light`), drawn with the lighter triangles its model was given as it loaded, where it was (card-lod.ts: nothing
 * is worked out here).
 */
export function swimmerOf(model: MarineModel, source: Object3D, { ocean, lite, inspect, light }: { ocean: OceanUniforms | null; lite: boolean; inspect: boolean; light: boolean }) {
  const scene = clone(source), reef = reefLook(model);
  scene.traverse((object) => {
    if (object instanceof Mesh) { object.castShadow = false; object.receiveShadow = false; }
    if (object instanceof SkinnedMesh) object.frustumCulled = false;
    // Reef animals are tapped by a simple shape (TAP_SHAPES), never by testing every arm.
    if (object instanceof Mesh && reef) object.raycast = () => {};
  });
  const underwater = inspect ? null : prepareUnderwater(scene, ocean ?? undefined, lite, reef, source);
  if (underwater && light) lightenForCard(scene, source);
  if (underwater) switchCosts(scene, !reef);
  return { instance: scene, underwater };
}

/** (the close-up with no turn of the user's, its animal's pivot at its model's origin, and where its pivot puts it: scratch, written each frame) */
const NO_TURN: Turn = { yaw: 0, tilt: 0 }, NO_PIVOT = [0, 0, 0] as const, spot = [0, 0, 0];

/** A special move played in the close-up: which act, how long it has run (s), and to which side. */
export type Performance = { act: Act; since: number; side: number };
/** How much smaller the close-up draws an animal while it makes its move (a share), so that all of it stays in view. */
const STAND_BACK = .4, inner = new Quaternion(), lean = new Euler();
/** One frame of it: its pose now, and how far it has stood back for it (0 to 1, eased at its ends); null once it is over. */
function perform(show: Performance, dt: number, scratch: { pose: ActPose; away: number }) {
  if (show.since >= show.act.duration) return null;
  show.since += dt;
  poseAct(show.act, show.since, show.side, scratch.pose);
  const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  scratch.away = ease(show.since / .7) * ease((show.act.duration - show.since) / .8);
  return scratch;
}

export function AnimatedMarine({ model, gltf, lane, active, inspect = false, turn, pivot, performs, population = 1, motion, onPress, tapScale = 1, emerge = false }: {
  model: MarineModel; gltf: GLTF; lane: number; active: boolean; inspect?: boolean;
  /** The close-up's user turn (scene-camera.tsx's Turn, read every frame), added to the showreel's, about `pivot`: the middle of its body (CloseUpFrame). */
  turn?: RefObject<Turn>; pivot?: readonly [number, number, number]; population?: number; motion?: MarineMotion; onPress?: () => void;
  /** The close-up's: the special move it is making (/inspect's button), played here from its start to its end. */
  performs?: RefObject<Performance | null>;
  /** How much farther the camera has pulled back (the ocean's scale), so tap targets keep their size on screen. */
  tapScale?: number;
  /** Come into view emerging from the deep, head first, where it is (it joined a scene already on show): never popping in. A number is how long it takes (s). */
  emerge?: boolean | number;
}) {
  // The island's water (absent in the close-up), so the animal tints and refracts with the same waves.
  const ocean = useContext(OceanContext), marks = useContext(SceneMarksContext), focus = useContext(IslandFocusContext);
  const lite = useSceneQuality() === 'lite';
  // Home's card (not the explorer, nor the close-up, which zoom in) draws it with its lighter triangles on the web (card-lod.ts).
  const light = drawsLight(marks);
  const { instance, underwater } = useMemo(() => swimmerOf(model, gltf.scene, { ocean, lite, inspect, light }), [gltf.scene, inspect, ocean, lite, model, light]);
  useEffect(() => () => underwater?.dispose(), [underwater]);
  // The clone's own skeletons (and their bone textures on the GPU) go with it.
  useEffect(() => () => disposeSkeletons(instance), [instance]);
  // A follower in a group is a little smaller than its leader, and every animal strokes at a tempo of its own (memberLook); one that sets
  // its own course leads its turns with its bend, head and fins (steerOf), a follower bends with its path.
  const member = useMemo(() => {
    const swimmer = motion?.swimmers.find((one) => one.lane === lane), index = swimmer?.index ?? 0;
    const { size, tempo } = memberLook(lane, swimmer?.leader ?? lane, index);
    return { size, tempo, drawn: SIZE[model] * size, steer: steerOf(model, index) };
  }, [motion, lane, model]);
  // Species models swim procedurally so tail beats and wing strokes follow speed and turns;
  // family representatives play their artist-authored clip.
  const swimRig = useMemo(() => {
    const species = rigModel(model);
    const rig = species ? attachSwimRig(instance, species, lane * 2.3, member.tempo) : null;
    return rig?.complete ? rig : null;
  }, [instance, model, lane, member.tempo]);
  // What drives its rig, written afresh each frame (never a new object a frame); in the close-up, the showreel's beat and the pose it makes.
  const drive = useRef<SwimDrive>({ effort: 1, turn: 0, curvature: 0, climb: 0 });
  const reel = useRef<{ beat: ShowreelBeat; pose: Pick<MarinePose, 'pace' | 'turn' | 'speed' | 'climb' | 'thrust' | 'intent'> }>({
    beat: showreel(0), pose: { pace: 1, turn: 0, speed: 0, climb: 0, thrust: 0, intent: 0 },
  });
  // Its special move's pose in the close-up, and its colours (`perform`); and where along its body the dark bands run (closeUpUniforms).
  const acting = useRef({ pose: restingPose(), away: 0 }), tone = useRef<[number, number, number]>([1, 1, 1]);
  useEffect(() => {
    if (!inspect) return;
    let tail = Infinity, head = -Infinity;
    instance.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const at = object.geometry.attributes.position;
      for (let i = 0; i < at.count; i++) { tail = Math.min(tail, at.getZ(i)); head = Math.max(head, at.getZ(i)); }
    });
    const mood = closeUpUniforms();
    mood.uStageBands.value.set(0, tail, Math.max(head - tail, 1e-4));
    return () => { mood.uStageMood.value.set(1, 1, 1, 0); };
  }, [inspect, instance]);
  const mixer = useMemo(() => new AnimationMixer(instance), [instance]);
  // Slender animals get an invisible tap target over their body that moves (and leaps) with them. It depends on whether there is
  // a handler at all, never on which closure it is (the scene hands a new one down at every render), and on the body of the model
  // the animal was cloned from: measured once for all of them (tap-target.ts).
  const tappable = !!onPress;
  // (at the size it is drawn: a follower's a little smaller, so its guaranteed target is worked out for that size)
  const target = useMemo(() => (inspect || !tappable ? null : tapTarget(instance, member.drawn, tapScale, TAP_SHAPES[model], gltf.scene)), [instance, inspect, tappable, model, member.drawn, tapScale, gltf.scene]);
  const group = useRef<Group>(null);
  const elapsed = useRef(0);
  // Without a shared motion, pitch follows the rise and fall through the water, eased so it never snaps.
  const vertical = useRef({ y: NaN, pitch: 0 });
  const camera = useThree((state) => state.camera);
  // Whether it is on screen: off it, its skeleton rests and it isn't drawn (the swimming goes on, so it is where it should be when it comes back).
  const seen = useRef(true);
  // (emerging: how far through, 0 to 1, as the scene's time goes on; decided as it mounts)
  const emerging = useRef({ on: emerge !== false, time: 0, seconds: typeof emerge === 'number' ? emerge : EMERGE_SECONDS });
  // How far its deep passes hide it (0 to 1): on an island off the explorer's focus, as a dive did, easing as the focus moves; and on the
  // lite tier while another animal is drawn over it.
  const hiding = useRef(focus.focused ? 0 : 1);
  // Its dive's height last frame (how fast it sinks or rises, for its rig).
  const diveY = useRef(NaN);

  useEffect(() => {
    if (swimRig) return;
    const clip = gltf.animations.find((animation) => animation.name.includes('Swim')) ?? gltf.animations[0];
    if (!clip) return;
    const action = mixer.clipAction(clip);
    action.timeScale = GAIT[model];
    action.time = (lane * .317) % clip.duration;
    action.play();
    mixer.update(0);
    return () => { mixer.stopAllAction(); mixer.uncacheRoot(instance); };
  }, [gltf.animations, instance, lane, mixer, model, swimRig]);

  useFrame((_, delta) => {
    const previous = elapsed.current;
    const next = advanceSwimTime(previous, delta, active);
    const dt = next - previous;
    elapsed.current = next;
    const swimming = motion?.get(lane);
    if (!group.current) return;
    if (inspect) {
      // The close-up plays the showreel (marine-rigs.ts): turns with their bend, a burst and a coast, a glance, a climb; held on its first
      // beat while still (reduced motion). The reef's own animals go through their states; the hoverers hover, but for the burst.
      const { beat, pose: reelPose } = reel.current, m = MOVEMENT[model], close = CLOSE_UP[model], states = REEF_REEL[model];
      showreel(next, beat);
      const hover = close?.effort;
      reelPose.pace = hover === undefined ? beat.pace : hover + Math.max(0, beat.pace - 1);
      // (its intent the course it still wants, as the motion's: the turn it will make over how readily it turns; the glance its head's alone)
      reelPose.turn = beat.turn; reelPose.intent = Math.max(-.8, Math.min(.8, beat.ahead / m.turnEase)); reelPose.thrust = beat.thrust; reelPose.climb = beat.climb;
      reelPose.speed = reelPose.pace * m.cruise;
      const show = performs?.current ?? null, act = show ? perform(show, dt, acting.current) : null, away = act ? act.away : 0;
      const d = swimDrive(reelPose, SIZE[model], 0, m, drive.current);
      d.look = beat.glance;
      if (states) {
        let state = states[0][1];
        for (const [from, value] of states) if (next % SHOWREEL_SECONDS >= from) state = value;
        d.effort = state.effort ?? 1; d.rest = state.rest; d.jet = state.jet; d.ground = state.ground; d.thrust = 0;
      } else if (close?.sail !== undefined) d.sail = beat.thrust > .3 ? 0 : close.sail;
      if (model === 'golden-jellyfish') d.effort = close?.effort ?? .6;
      if (act) {
        // The move's own drive over its everyday one, on the spot: how hard it swims, and what its body does.
        const p = act.pose, own = hover ?? 1;
        d.effort = own * p.speed + p.kick; d.turn = d.curvature = d.climb = 0; d.thrust = d.intent = d.look = 0; d.gesture = p;
        d.arch = p.arch; d.pec = p.pec; d.lobtail = p.lobtail; d.whip = p.whip; d.feed = p.feed; d.jet = p.jet; if (p.sail !== null) d.sail = p.sail;
        if (states) { d.rest = 0; d.ground = 1 - Math.max(p.jet, Math.min(1, p.rise * 8)); }
      }
      const mood = closeUpUniforms();
      toneOf(act?.pose ?? null, tone.current); mood.uStageMood.value.set(tone.current[0], tone.current[1], tone.current[2], act?.pose.cloud ?? 0); mood.uStageBands.value.x = show?.since ?? 0;
      swimRig?.update(dt, d);
      const a = .04 - .15 * beat.climb * (1 - away), b = -1.05 + beat.yaw * (1 - away), c = -.04 - Math.max(-.15, Math.min(.15, .8 * m.bank * beat.turn)) * (1 - away), by = turn?.current ?? NO_TURN;
      pivotOffset(pivot ?? NO_PIVOT, CLOSE_UP_POSE.scale, a, b, c, by, spot);
      group.current.position.set(spot[0], .2 + spot[1], spot[2]);
      group.current.rotation.set(a + by.tilt, b + by.yaw, c);
      group.current.scale.setScalar(CLOSE_UP_POSE.scale * (1 - STAND_BACK * away));
      if (act) {
        // Stood back a little to leave it room, it rises, dips and tips as its move does (a leap, the surface or the bottom, only so far).
        const p = act.pose, way = b + by.yaw + p.course, reach = CLOSE_UP_POSE.scale * (1 - STAND_BACK);
        group.current.position.y += reach * Math.max(-.5, Math.min(1.05, .42 * p.up - .3 * p.down + .62 * p.rise));
        group.current.position.x += Math.sin(way) * reach * .5 * p.ahead; group.current.position.z += Math.cos(way) * reach * .5 * p.ahead;
        group.current.quaternion.multiply(inner.setFromEuler(lean.set((p.pitch ?? 0) + p.tip, p.course, p.roll, 'YXZ')));
      }
      if (!swimRig) mixer.update(dt * Math.max(.4, Math.min(2.2, reelPose.pace * (1 + .6 * Math.max(0, beat.thrust)))));
    } else {
      const pose = swimming ?? sampleSwimPath(next, lane);
      // Dive on the school's clock, which is what the others follow when making room for this animal (a
      // group member dives with its group).
      const clock = motion ? motion.clock() : next;
      const dive = motion ? motion.dive(lane, clock) : sampleDive(clock, lane, population);
      // Its place in the world (inside its island's frame), with a body length to spare.
      where.set(pose.x, pose.y + dive.y, pose.z);
      if (group.current.parent) where.applyMatrix4(group.current.parent.matrixWorld);
      seen.current = onScreen(camera, where, SIZE[model]);
      // A deep pass keeps it drawn, darker and bluer below the others (its fade is 0); on an island off the explorer's focus it fades out
      // going down instead and is not drawn at the bottom, as a dive was (that island's animals are small at the edge of the view, and
      // drawing them all through their passes costs the explorer its frame). Home's one island is always in focus. On the lite tier the same
      // while another animal is drawn over it on screen (the motion's `covered`): it is mostly hidden by that one, and not drawing it spares an
      // emulated or weak GPU a skinned body.
      const covered = (swimming?.covered ?? 0) > 0, hidden = !focus.focused || (lite && covered);
      const hide = hiding.current += ((hidden ? 1 : 0) - hiding.current) * Math.min(1, dt / HIDE_SECONDS);
      const fade = dive.fade > 0 || hide <= 0 ? dive.fade : hide * Math.min(1, dive.depth / PASS.depth);
      const drawn = dive.visible && fade < .995 && seen.current;
      // Not drawn, its skeleton's matrices (a bone each) are left alone until the frame it is shown again; covered, its strokes rest.
      freezeMatrices(instance, !drawn);
      const sink = dt > 0 && Number.isFinite(diveY.current) ? (diveY.current - dive.y) / dt : 0;
      diveY.current = dive.y;
      if (swimRig && dt > 0 && drawn && !covered) swimRig.update(dt, swimDrive(swimming, member.drawn, sink, member.steer, drive.current), next);
      const y = pose.y + dive.y, v = vertical.current;
      // The shared motion pitches the body along its path (a leap included); on its own, from its rise and fall.
      if (swimming) v.pitch = swimming.pitch;
      else if (dt > 0 && Number.isFinite(v.y)) {
        const nose = Math.max(-.22, Math.min(.22, (v.y - y) / dt * (MOVEMENT[model].pitch ?? .35)));
        v.pitch += (nose - v.pitch) * (1 - Math.exp(-dt * 1.6));
      }
      v.y = y;
      group.current.visible = drawn;
      if (group.current.visible) { markOnce(marks.animal); perfReport.step(marks === EXPLORER_MARKS ? 'explorer' : 'switch', 'animal'); }
      group.current.position.set(pose.x, y, pose.z);
      // Emerging, it rises out of the deep blue head first, as from a dive (and its own dive takes over once deeper than that).
      const rise = emerging.current;
      if (rise.on) rise.time += dt;
      const deep = rise.on ? 1 - Math.min(1, rise.time / rise.seconds) : 0;
      if (rise.on && deep <= 0) rise.on = false;
      underwater?.setDepth(Math.max(fade, deep), deep > fade || dive.surfacing);
      // Reef animals: a color state, and how much of it is out of sight in its den.
      if (swimming?.tone && swimming.hide) {
        underwater?.setTone(swimming.tone[0], swimming.tone[1], swimming.tone[2]);
        underwater?.setHide(swimming.hide[0], swimming.hide[1]);
        if (swimming.cloud) underwater?.setCloud(swimming.cloud[0], swimming.cloud[1]);
      }
      // Yaw, then pitch about the animal's own lateral axis (positive = nose down), then roll into the turn.
      group.current.rotation.set(v.pitch, pose.heading, pose.bank, 'YXZ');
    }
    // A family model's clip plays at its pace, quicker on a kick (from GAIT, its relaxed cruising gait).
    if (!swimRig && !inspect && group.current.visible && !swimming?.covered) {
      mixer.update(dt * Math.max(.4, Math.min(2.2, (swimming?.pace ?? 1) * (1 + .6 * Math.max(0, swimming?.thrust ?? 0)))));
    }
  });

  const pose = motion?.get(lane) ?? sampleSwimPath(0, lane);
  const dive = motion ? motion.dive(lane, 0) : sampleDive(0, lane, population);
  return <group ref={group} position={inspect ? [0, .2, 0] : [pose.x, pose.y + dive.y, pose.z]} rotation={[0, inspect ? -1.05 : pose.heading, 0]} scale={inspect ? 4.5 : member.drawn} onClick={(event) => { if (onPress && event.delta <= TAP_SLOP && group.current?.visible && (motion ? motion.dive(lane) : sampleDive(elapsed.current, lane, population)).opacity > .2) { event.stopPropagation(); onPress(); } }}>
    <primitive object={instance} dispose={null} />
    {target && <mesh visible={false} position={[target.x, target.y, target.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[target.halfWidth, target.halfLength, 1]}>
      <circleGeometry args={[1, 16]} />
    </mesh>}
  </group>;
}
