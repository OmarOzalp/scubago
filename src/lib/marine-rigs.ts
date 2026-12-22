/**
 * Procedural swim rigs for the species models.
 *
 * The bone layouts here are shared by the asset generator
 * (scripts/art/build-species.ts), which places the bones and bakes a preview
 * loop, and by the runtime, which drives the same bones every frame so tail
 * beats, turns and wing strokes respond to how the animal is actually moving.
 *
 * Model space: nose along +Z, Y up, +X on the animal's left. Shark models are
 * one body length long (snout to tail tip); the manta's wingspan is one unit.
 * This module is dependency-free so Node scripts can import it directly.
 */
import { addGesture, GESTURE_EASE, GESTURES, noGesture, SHIVER_RATE, type Gesture } from './gestures';

export type SwimRigModel = 'tiger-shark' | 'whale-shark' | 'great-white-shark' | 'scalloped-hammerhead' | 'reef-manta' | 'mola-mola' | 'green-turtle' | 'bottlenose-dolphin'
  | 'day-octopus' | 'giant-cuttlefish' | 'giant-moray' | 'great-barracuda' | 'sailfish' | 'clownfish'
  | 'spotted-eagle-ray' | 'california-sea-lion' | 'golden-jellyfish' | 'humpback-whale' | 'sperm-whale' | 'oceanic-whitetip' | 'leatherback-turtle'
  | 'hawksbill-turtle' | 'loggerhead-turtle'
  | 'oceanic-manta' | 'harbor-seal' | 'sea-otter' | 'garibaldi' | 'leafy-seadragon' | 'orca'
  | 'marine-iguana' | 'galapagos-shark' | 'thresher-shark' | 'giant-trevally' | 'king-angelfish'
  | 'dugong' | 'sawfish' | 'lemon-shark' | 'southern-stingray' | 'tarpon'
  | 'lionfish'
  | 'grey-reef-shark' | 'blacktip-reef-shark' | 'whitetip-reef-shark' | 'sand-tiger-shark'
  | 'napoleon-wrasse' | 'bumphead-parrotfish' | 'goliath-grouper'
  | 'bull-shark' | 'bull-ray' | 'cownose-ray'
  | 'giant-pacific-octopus' | 'blue-ringed-octopus' | 'mimic-octopus' | 'coconut-octopus' | 'broadclub-cuttlefish' | 'flamboyant-cuttlefish' | 'bigfin-reef-squid' | 'bobtail-squid' | 'chambered-nautilus'
  | 'nurse-shark' | 'zebra-shark' | 'tasselled-wobbegong'
  | 'blue-shark' | 'common-minke-whale' | 'short-finned-pilot-whale' | 'west-indian-manatee' | 'common-dolphin' | 'basking-shark' | 'spinner-dolphin' | 'great-hammerhead' | 'shortfin-mako' | 'silvertip-shark' | 'olive-ridley-turtle' | 'weedy-seadragon' | 'giant-sea-bass' | 'bat-ray' | 'silky-shark' | 'angelshark' | 'queen-angelfish' | 'emperor-angelfish' | 'moorish-idol' | 'french-angelfish' | 'blue-tang' | 'bluespotted-ribbontail-ray' | 'yellow-boxfish' | 'clown-triggerfish' | 'porcupinefish' | 'stoplight-parrotfish' | 'oriental-sweetlips' | 'star-puffer' | 'queen-triggerfish' | 'masked-butterflyfish' | 'sea-goldie' | 'yellowhead-jawfish' | 'mandarinfish' | 'stonefish' | 'leaf-scorpionfish' | 'giant-frogfish' | 'crocodilefish' | 'flying-gurnard' | 'munks-devil-ray' | 'marbled-ray' | 'giant-guitarfish' | 'marbled-electric-ray' | 'lingcod' | 'pygmy-sweeper' | 'longnose-hawkfish' | 'trumpetfish' | 'titan-triggerfish' | 'picasso-triggerfish' | 'raccoon-butterflyfish' | 'bluestreak-cleaner-wrasse'
  | 'yellowfin-tuna' | 'dogtooth-tuna' | 'ribbon-eel' | 'garden-eel' | 'common-seahorse'
  | 'epaulette-shark' | 'brownbanded-bamboo-shark' | 'bowmouth-guitarfish' | 'giant-grouper' | 'potato-cod' | 'chevron-barracuda' | 'circular-batfish' | 'green-moray' | 'wolf-eel' | 'banded-sea-krait';

export const SHARK_BONES = [
  'Root', 'Head', 'Spine1', 'Spine2', 'RearBody', 'TailBase', 'Tail', 'TailUpper', 'TailLower',
  'Dorsal', 'PectoralL', 'PectoralR',
] as const;
export const MANTA_BONES = [
  'Root', 'Head', 'CephalicL', 'CephalicR',
  'WingL1', 'WingL2', 'WingL3', 'WingL4', 'WingL5',
  'WingR1', 'WingR2', 'WingR3', 'WingR4', 'WingR5',
  'Tail1', 'Tail2', 'Tail3',
] as const;
export const SUNFISH_BONES = [
  'Root', 'Dorsal1', 'Dorsal2', 'Anal1', 'Anal2', 'Clavus1', 'Clavus2', 'Clavus3', 'PectoralL', 'PectoralR',
] as const;
export const TURTLE_BONES = [
  'Root', 'Head', 'FrontL1', 'FrontL2', 'FrontR1', 'FrontR2', 'RearL', 'RearR', 'Tail',
] as const;
/** Dolphins: the spine chain of the sharks, but `Tail` carries the horizontal flukes, whose tips flex on `FlukeL/R`. */
export const DOLPHIN_BONES = [
  'Root', 'Head', 'Spine1', 'Spine2', 'RearBody', 'TailBase', 'Tail', 'FlukeL', 'FlukeR', 'PectoralL', 'PectoralR',
] as const;
/**
 * The octopus's eight arms around the crown, each of four segments, named by side and position from
 * front to back, with the direction each one points in the bind pose (rad from straight ahead, +Z,
 * toward the animal's left, +X; the right side mirrors). Shared with the generator.
 */
export const OCTOPUS_ARMS = [
  { name: 'L1', angle: .34 }, { name: 'L2', angle: .98 }, { name: 'L3', angle: 1.72 }, { name: 'L4', angle: 2.42 },
  { name: 'R1', angle: -.34 }, { name: 'R2', angle: -.98 }, { name: 'R3', angle: -1.72 }, { name: 'R4', angle: -2.42 },
] as const;
export const OCTOPUS_SEGMENTS = 4;
export const octopusArmBone = (arm: string, segment: number) => `Arm${arm}_${segment}`;
export const OCTOPUS_BONES: readonly string[] = ['Root', 'Mantle',
  ...OCTOPUS_ARMS.flatMap(({ name }) => Array.from({ length: OCTOPUS_SEGMENTS }, (_, s) => octopusArmBone(name, s + 1)))];
/**
 * The cuttlefish's mantle seen from above: half its width (model units) along its length, from the
 * front edge over the head (z = .2) to the rounded rear (z = -.5). Shared with the generator, so the
 * fin bones' hinges follow the mantle's edge.
 */
export function cuttlefishHalfWidth(z: number) {
  const u = z >= -.14 ? (z + .14) / .48 : (z + .14) / .36;
  return .158 * Math.sqrt(Math.max(0, 1 - u * u));
}
/** The fin skirt's bones along each side of the mantle, front to back: where each hinge sits and the edge's direction there (rad from +Z toward +X, left side). */
export const CUTTLEFISH_FINS = Array.from({ length: 7 }, (_, i) => {
  const z = .16 - i * .1, h = .004;
  return { z, x: cuttlefishHalfWidth(z), yaw: Math.atan2((cuttlefishHalfWidth(z + h) - cuttlefishHalfWidth(z - h)) / (2 * h), 1) };
});
export const CUTTLEFISH_BONES: readonly string[] = ['Root', 'Mantle', 'Head',
  ...CUTTLEFISH_FINS.map((_, i) => `FinL${i + 1}`), ...CUTTLEFISH_FINS.map((_, i) => `FinR${i + 1}`),
  'ArmLU1', 'ArmLU2', 'ArmRU1', 'ArmRU2', 'ArmLD1', 'ArmLD2', 'ArmRD1', 'ArmRD2'];
/**
 * Sea lions: the shark's spine chain (`Head` at the base of the long neck, `Tail` the hind flippers'
 * root), the long fore flippers in two parts (`ForeL1` the arm, `ForeL2` the hand) and the hind flippers.
 */
export const PINNIPED_BONES = [
  'Root', 'Head', 'Spine1', 'Spine2', 'RearBody', 'TailBase', 'Tail', 'ForeL1', 'ForeL2', 'ForeR1', 'ForeR2', 'HindL', 'HindR',
] as const;
/**
 * The jellyfish: `Bell` (its dome) and `Rim` (the margin) scale to pulse; eight oral arms hang from
 * under the bell, each in two parts (`Arm1A`, `Arm1B`), the first at `jellyArmAngle(0)` (rad from +Z
 * toward +X). Shared with the generator.
 */
export const JELLY_ARMS = 8;
export const jellyArmAngle = (i: number) => (i + .5) * Math.PI * 2 / JELLY_ARMS;
export const JELLY_BONES: readonly string[] = ['Root', 'Bell', 'Rim',
  ...Array.from({ length: JELLY_ARMS }, (_, i) => [`Arm${i + 1}A`, `Arm${i + 1}B`]).flat()];
/** The moray: `Root` at the neck, `Head` and its lower `Jaw` ahead of it, and eight body bones behind it to the tail. */
export const MORAY_BONES = ['Root', 'Head', 'Jaw', 'Body1', 'Body2', 'Body3', 'Body4', 'Body5', 'Body6', 'Body7', 'Body8'] as const;
/** The extra bones of a fish that swims with its dorsal and anal fins (SharkRig.median): each fin in three, front to back, rolling about its base. */
export const MEDIAN_BONES = ['DorsalA', 'DorsalB', 'DorsalC', 'AnalA', 'AnalB', 'AnalC'] as const;
/** The stingrays: a disc whose edge is hinged in RIM parts down each side, front to back, and the mantas' tail. */
export const RIM = 6;
export const STINGRAY_BONES: readonly string[] = ['Root', 'Head',
  ...Array.from({ length: RIM }, (_, i) => `RimL${i + 1}`), ...Array.from({ length: RIM }, (_, i) => `RimR${i + 1}`), 'Tail1', 'Tail2', 'Tail3'];
export type SharkBone = typeof SHARK_BONES[number];
export type MantaBone = typeof MANTA_BONES[number];
/** Every bone rotation is an intrinsic Z·X·Y Euler: flap/roll, then pitch/twist, then yaw. */
export const RIG_EULER_ORDER = 'ZXY';

export type SharkRig = {
  kind: 'shark';
  /** Spine joints measured from the snout (0) to the tail tip (1): Root/Spine1, Spine2, RearBody, TailBase, Tail. */
  joints: readonly [number, number, number, number, number];
  dorsalParent: 'Spine1' | 'Spine2';
  /** Axial position of the first dorsal fin's base, for its sway timing. */
  dorsalAt: number;
  /** Tail beats per second at cruising effort. */
  frequency: number;
  /** Body wave length in body lengths. Longer waves keep the front of the body stiffer. */
  wavelength: number;
  /** Lateral excursion in body lengths at the tail tip, the root joint and the snout. */
  tailAmplitude: number;
  rootAmplitude: number;
  headAmplitude: number;
  /** Envelope exponent; higher values concentrate the motion in the rear body and tail. */
  envelope: number;
  /** Share of the swimming sway the head follows (1 unless set); turns still lead with the head. */
  headSteady?: number;
  /** Extra flex of each caudal lobe (rad) trailing the tail stroke, and the lobes' angles from horizontal; `rate` beats to a stroke (1; a seahorse's upper one is its dorsal fin, fluttering). */
  lobes: { upper: number; lower: number; upperAngle: number; lowerAngle: number; lag: number; rate?: number };
  /** Secondary sway of the first dorsal fin (rad). */
  dorsal: number;
  /**
   * Pectoral fins: cyclic flap and pitch (rad), plus responses to turning (per rad/s) and climbing.
   * `row` (rad) sweeps them back and forth like oars, one after the other (a clownfish), harder as a
   * hovering fish's tail rests. `together`, the two beat as one (a wrasse or a parrotfish flying along on them).
   */
  pectoral: { flap: number; pitch: number; turn: number; climb: number; row?: number; together?: boolean };
  /**
   * A fish that swims with its dorsal and anal fins, its body held stiff (a triggerfish, a puffer, a boxfish, a seadragon): on MEDIAN_BONES,
   * each fin sweeps from side to side by `sweep` (rad), each of its three parts `lag` (rad) behind the one before it, so a wave runs back
   * along it (a small lag flaps the fin as one paddle), the anal fin `anal` (rad) behind the dorsal, `rate` beats to a stroke (1).
   */
  median?: { sweep: number; lag: number; anal: number; rate?: number };
  /**
   * A fish that swims with its fins and trails its body: the share of the tail's stroke it keeps (1 unless set) until it is in a hurry (above
   * 1.6 times its cruise), when the tail joins in.
   */
  idle?: number;
  /** A puffer blown up (Gesture.puff): how much wider and higher its body grows (shares of itself), its fins and tail keeping their size. */
  puff?: { wide: number; high: number };
  /** Body roll with each tail beat (rad). */
  roll: number;
  /** Share of the path curvature expressed as a bend in the body when turning. */
  bend: number;
  /**
   * A fish that hangs still in the water (a lurking barracuda): the share of its tail stroke left at
   * its slowest (1 unless set), so it holds its place with barely a flicker and the pectorals sculling.
   */
  hover?: number;
  /**
   * A bottom-dweller that lies down when it rests (a nurse shark): as its effort falls below cruising it
   * settles onto the sand: the whole body sinks by `sink` (model units), the pectorals lift by `fins` (rad) to lie
   * flat instead of propping it, and the head pumps with its gills by `pump` (rad, 4 beats a cycle).
   */
  lie?: { sink: number; fins: number; pump: number };
  /**
   * A sail on `Dorsal` that folds down into its groove (a sailfish): its height when folded (share of
   * full height), and how far it stands raised when nothing says otherwise. `SwimDrive.sail` sets it
   * (0 folded, 1 fully raised); sideways it still sways with the stroke.
   */
  sail?: { folded: number; cruise: number; /** How fast it stands up and folds (1/s), where not a sailfish's: a triggerfish's locking spine snaps. */ snap?: number };
  /** A head that sweeps from side to side as it swims (a hammerhead scanning the water): how far either way (rad), at half the tail's rate. */
  scan?: number;
};

export type MantaRig = {
  kind: 'manta';
  /** Wing strokes per second at cruising effort. */
  frequency: number;
  /** Local flap amplitude of each wing segment, body to tip (rad). */
  flap: readonly number[];
  /** Phase delay between neighboring wing segments; the wave travels toward the tips. */
  waveLag: number;
  /** Chordwise twist of each segment (rad); the trailing edge lags the leading edge. */
  twist: readonly number[];
  /** Tips-up dihedral held while gliding (rad per segment). */
  glideDihedral: readonly number[];
  /** Outer wing works harder in turns: fractional amplitude change per rad/s of turn. */
  turnAsymmetry: number;
  /** Stronger strokes while climbing, gentler while descending. */
  climbGain: number;
  /** Body rises on the downstroke (units of wingspan) and pitches gently (rad). */
  bob: number;
  pitch: number;
  /** Cephalic lobe curl (rad) and trailing tail wave (rad per segment). */
  cephalic: number;
  tail: readonly number[];
  /**
   * Optional bouts, as the turtles' have: a few wing strokes (min, max per bout), then a glide of
   * (min, max) seconds with the wings held in a shallow V, the wave easing out and back in.
   */
  bout?: readonly [number, number];
  glide?: readonly [number, number];
  /** An electric ray swims with its tail, its disc held stiff: the tail's sideways sweep (rad per segment), a wave running down it, and the disc's sway against it (rad). */
  scull?: { tail: readonly [number, number, number]; sway: number };
};

export type StingrayRig = {
  kind: 'stingray';
  /** Waves a second at cruising effort. */
  frequency: number;
  /** How many waves the edge of the disc carries at once, front to back. */
  waves: number;
  /** How far the edge rolls up and down (rad) at each of its parts, front to back. */
  amplitude: readonly [number, number, number, number, number, number];
  /** Stronger waves on the outside of a turn (fraction per rad/s), and while climbing. */
  turnAsymmetry: number; climbGain: number;
  /** The body rides up and down (units of its span) and pitches (rad) twice a wave, barely. */
  bob: number; pitch: number;
  /** Trailing tail wave (rad per segment). */
  tail: readonly [number, number, number];
};

export type SunfishRig = {
  kind: 'sunfish';
  /** Fin beats per second at cruising effort. */
  frequency: number;
  /** Side-to-side sweep of the dorsal and anal fins at the base, and extra flex toward the tips (rad). */
  sweep: number;
  flex: number;
  /** Phase lag of the fin tips behind their bases, and of the anal fin behind the dorsal fin. */
  tipLag: number;
  analLag: number;
  /** The stiff disc sways against each beat (rad of yaw) and barely rolls (rad). */
  bodyYaw: number;
  bodyRoll: number;
  /** Clavus: a gentle ripple along its scalloped edge (rad), plus rudder deflection per rad/s of turn. */
  clavus: number;
  rudder: number;
  /** Small pectoral flutter (rad), at twice the fin beat so the loop stays seamless. */
  pectoral: number;
};

export type TurtleRig = {
  kind: 'turtle';
  /** Front flipper strokes per second while actively swimming. */
  frequency: number;
  /** Front flipper stroke: flap up and down, sweep fore and aft, feathering twist, and the forearm's extra lagging flex (rad). */
  flap: number;
  sweep: number;
  feather: number;
  elbow: number;
  /** Phase delay of the right flipper behind the left (0 = perfectly synchronized strokes). */
  offset: number;
  /** Glide pose: front flippers swept back along the shell and slightly lowered (rad). */
  glideSweep: number;
  glideDroop: number;
  /** Strokes per bout (min, max) and glide seconds between bouts (min, max); each bout varies. */
  bout: readonly [number, number];
  glide: readonly [number, number];
  /** Body pitch (rad) and rise (units of body length) with each stroke, and the head's gentle counter-bob (rad). */
  pitch: number;
  bob: number;
  head: number;
  /** Rear flippers: steering yaw per rad/s of turn and a slight paddle while stroking (rad). */
  rudder: number;
  paddle: number;
  /**
   * Gliding it never freezes: the head looks about (rad either way; looks per second) and nods a little, the rear flippers trim (rad)
   * and the front flippers feather (rad), all on its own slow clock and only as it glides. (The clock wraps once a look, so each of
   * these turns a whole number of times a look: anything else would jump as it wraps.)
   */
  look: number; lookRate: number; trim: number;
};

export type CetaceanRig = {
  kind: 'cetacean';
  /** Spine joints from the beak tip (0) to the fluke tips (1): Root/Spine1, Spine2, RearBody, TailBase, Tail (the flukes' root). */
  joints: readonly [number, number, number, number, number];
  /** Fluke beats per second at cruising effort. */
  frequency: number;
  /** Body wave length in body lengths: long, so the front of the body barely moves. */
  wavelength: number;
  /** Vertical excursion in body lengths at the fluke tips, the root joint and the beak. */
  tailAmplitude: number;
  rootAmplitude: number;
  headAmplitude: number;
  /** Envelope exponent; higher values concentrate the motion in the tail stock and flukes. */
  envelope: number;
  /** Extra pitch of the flukes against the stroke (rad), trailing it by `flukeLag`: they angle into each beat. */
  fluke: number;
  flukeLag: number;
  /** Spanwise flex of the fluke tips, trailing the flukes (rad). */
  flukeFlex: number;
  /** Pectoral flippers: slight trim with each beat, and responses to turning (per rad/s) and climbing (rad). */
  pectoral: { flap: number; turn: number; climb: number };
  /** The body rises and falls a little against the flukes (body lengths), and rocks against them (rad of pitch), so the stroke reads from above. */
  heave: number; rock?: number;
  /** Share of the path curvature expressed as a sideways bend when turning. */
  bend: number;
  /** Big whales stroke in bouts: `strokes` beats, then a glide over `rest` beats in which the stroke eases down to `floor` of itself. */
  glide?: { strokes: number; rest: number; floor: number };
};

export type OctopusRig = {
  kind: 'octopus';
  /** Arm cycles per second while crawling at its cruising pace (slower, but never still, when it rests). */
  frequency: number;
  /** Each arm's own phase and vigor (around 1), so no two arms move alike. */
  phases: readonly number[];
  vigor: readonly number[];
  /** A slow sideways wave traveling out along each arm (rad per segment, growing toward the tip), and its lag between segments (rad). */
  curl: number; curlLag: number;
  /** Crawling: arms reach forward and pull back (rad at the base, front arms most), tips pressing to the floor and lifting on the way back (rad). */
  reach: number; press: number;
  /** Resting: the arms coil to one side, most at the tips (rad), and the body settles (units). */
  coil: number; settle: number;
  /** Breathing: the mantle's pulse (scale fraction) and breaths per second. */
  breath: number; breathRate: number;
  /** As it crawls, the mantle rides up and down (rad) and the body bobs (units). */
  mantle: number; bob: number;
  /** Jetting: the arms sweep back together behind it (share of the way), the mantle squeezes (scale fraction) and lowers into the line of travel (rad). */
  trail: number; squeeze: number; streamline: number;
  /** Turning, the arms lag behind the body's turn (rad per rad/s of turn). */
  swirl: number;
};

export type CuttlefishRig = {
  kind: 'cuttlefish';
  /** Fin waves per second at its cruising pace; hovering, the ripple slows but never stops. */
  frequency: number;
  /** Phase lag between neighboring fin bones, front to back, so the wave travels backward along the skirt. */
  waveLag: number;
  /** How far the fin's margin rolls up and down (rad) cruising, and hovering. */
  amplitude: number; hover: number;
  /** In a turn the outer fin ripples harder (fraction per rad/s). */
  turnAsymmetry: number;
  /** Arms: a gentle sway (rad), the upper pair held up a little while hovering (rad), and how far they close together and straighten when it speeds up or jets (0..1). */
  sway: number; raise: number; trail: number;
  /** Breathing (mantle pulse, scale fraction; breaths per second); jetting squeezes the mantle (scale fraction) and folds the fins down (rad). */
  breath: number; breathRate: number; squeeze: number; fold: number;
  /** The body rides up and down with the ripple (units) and pitches into climbs (rad). */
  bob: number; pitch: number;
};

export type MorayRig = {
  kind: 'moray';
  /** Spine joints from the snout (0) to the tail tip (1): `Root` and `Body1` at the neck, then `Body2`–`Body8`. */
  joints: readonly [number, number, number, number, number, number, number, number];
  /** Swimming: body waves per second at its cruising pace, the wave's length and its sideways reach at the tail tip and at the head (body lengths), growing along the body by `envelope`. */
  frequency: number; wavelength: number; amplitude: number; headAmplitude: number; envelope: number;
  /** Share of the path's curvature taken up as a bend in the body. */
  bend: number;
  /**
   * Resting in its den: a lazy curve along its body, a slow sway (units), the head looking about
   * (rad), and the mouth opening and closing as it breathes (rad, breaths per second). `curve` is a
   * gentle S (units) in the front half, the part out of the den, back to straight where the body
   * goes into the rock.
   */
  drape: number; sway: number; look: number; gape: number; breathRate: number; curve: number;
};

export type PinnipedRig = {
  kind: 'pinniped';
  /** Spine joints from the nose (0) to the hind flipper tips (1): the neck's base (`Head`, `Spine1`), `Spine2`, `RearBody`, the hips (`TailBase`) and the hind flippers' root (`Tail`). */
  joints: readonly [number, number, number, number, number];
  /** Fore flipper strokes per second while actively swimming. */
  frequency: number;
  /** Fore flipper stroke: raise and lower, sweep fore and aft, feathering twist, and the hand's lagging flex (rad). */
  flap: number; sweep: number; feather: number; wrist: number;
  /** Glide pose: fore flippers swept back along the flanks and a little lowered (rad). */
  glideSweep: number; glideDroop: number;
  /** Strokes per bout (min, max) and glide seconds between bouts (min, max); each bout varies. */
  bout: readonly [number, number]; glide: readonly [number, number];
  /** Body pitch (rad) and rise (body lengths) with each stroke, and a gentle wave running down the spine (rad). */
  pitch: number; bob: number; wave: number;
  /** Share of the path curvature taken up as a bend along the whole supple body. */
  bend: number;
  /** The head on its long neck: a nod against each stroke (rad), leading into turns (rad per rad/s), and looking about while gliding (rad; looks per second). */
  head: number; lead: number; look: number; lookRate: number;
  /** Hind flippers: following the body's curve in turns (rad per rad/s), and parting a little on each stroke (rad). */
  rudder: number; splay: number;
  /**
   * What drives it (fore, the default): the sea lion flies with its fore flippers. A true seal
   * (`hind`) sweeps its hind flippers and rear body from side to side, its short fore flippers
   * pressed to its flanks. A sea otter (`otter`) undulates its body up and down and paddles with its
   * big hind feet, its small forepaws tucked; at rest (SwimDrive.rest) it floats on its back, paws
   * on its chest, head and feet up, sculling with its tail.
   */
  stroke?: 'fore' | 'hind' | 'otter';
};

export type JellyRig = {
  kind: 'jelly';
  /** Bell pulses per second at its cruising pace. */
  frequency: number;
  /** A pulse narrows the rim (scale fraction; the dome half as much) and deepens the bell; `contract` is the share of each cycle spent contracting, the rest the slower relaxation. */
  squeeze: number; stretch: number; contract: number;
  /** Oral arms: their swing in and out behind the pulse (rad), the lag down each arm (rad), and how far they trail behind the drift (rad). */
  sway: number; lag: number; trail: number;
  /** The bell tilts into its drift (rad at cruising pace) and turns slowly about its axis (rad per second). */
  tilt: number; spin: number;
  /** Rise with each pulse (bell diameters). */
  bob: number;
  /** A colony of garden eels, not a jellyfish: its arms draw down into the sand (BURROWERS). */
  burrows?: boolean;
};

export type SwimRigSpec = SharkRig | MantaRig | StingrayRig | SunfishRig | TurtleRig | CetaceanRig | OctopusRig | CuttlefishRig | MorayRig | PinnipedRig | JellyRig;

/**
 * Species animation configuration. Swimming speed and turning live in
 * src/lib/marine-motion.ts; these values shape how the body moves at that speed.
 */
export const SWIM_RIGS: Record<SwimRigModel, SwimRigSpec> = {
  // Heavy, controlled carangiform swimmer: stiff front, driving rear third, long flexible upper lobe.
  'tiger-shark': {
    kind: 'shark', joints: [.27, .43, .565, .675, .765], dorsalParent: 'Spine1', dorsalAt: .37,
    frequency: 0.28, wavelength: .98, tailAmplitude: .105, rootAmplitude: .0035, headAmplitude: .007, envelope: 2.2,
    lobes: { upper: .2, lower: .08, upperAngle: .62, lowerAngle: .95, lag: 1.1 },
    dorsal: .05, pectoral: { flap: .035, pitch: .03, turn: .45, climb: .22 }, roll: .018, bend: .8,
  },
  // Enormous and slow: long sweeps concentrated in the rear, almost no head movement, a gentle roll.
  'whale-shark': {
    kind: 'shark', joints: [.3, .47, .6, .7, .78], dorsalParent: 'Spine2', dorsalAt: .52,
    frequency: 0.16, wavelength: 1.12, tailAmplitude: .12, rootAmplitude: .002, headAmplitude: .003, envelope: 2.35,
    lobes: { upper: .13, lower: .07, upperAngle: .72, lowerAngle: .88, lag: 1.25 },
    dorsal: .035, pectoral: { flap: .015, pitch: .012, turn: .25, climb: .12 }, roll: .03, bend: .55,
  },
  // Powerful, near-thunniform: rigid torpedo body, motion packed into the keeled peduncle and stiff crescent tail.
  'great-white-shark': {
    kind: 'shark', joints: [.28, .45, .59, .7, .8], dorsalParent: 'Spine1', dorsalAt: .37,
    frequency: 0.42, wavelength: 1.32, tailAmplitude: .088, rootAmplitude: .0025, headAmplitude: .004, envelope: 3.3,
    lobes: { upper: .07, lower: .05, upperAngle: .85, lowerAngle: .85, lag: .8 },
    dorsal: .025, pectoral: { flap: .02, pitch: .025, turn: .6, climb: .3 }, roll: .022, bend: .7,
  },
  // The fastest shark swims like a tuna: the stiff, spindle body barely bends and the keeled tail stock and crescent
  // tail beat quick and short, the head held almost still.
  'shortfin-mako': {
    kind: 'shark', joints: [.3, .47, .6, .7, .79], dorsalParent: 'Spine1', dorsalAt: .38,
    frequency: 0.52, wavelength: 1.4, tailAmplitude: .085, rootAmplitude: .002, headAmplitude: .0025, envelope: 3.8,
    lobes: { upper: .06, lower: .05, upperAngle: .85, lowerAngle: .85, lag: .7 },
    dorsal: .02, pectoral: { flap: .015, pitch: .025, turn: .55, climb: .3 }, roll: .02, bend: .6,
  },
  // The grey reef shark's stroke in a bigger, heavier body: steady sweeps of the tail, the head swinging a little less.
  'silvertip-shark': {
    kind: 'shark', joints: [.28, .44, .58, .69, .79], dorsalParent: 'Spine1', dorsalAt: .36,
    frequency: 0.4, wavelength: 1.12, tailAmplitude: .095, rootAmplitude: .003, headAmplitude: .004, envelope: 2.6,
    lobes: { upper: .12, lower: .06, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .03, pectoral: { flap: .03, pitch: .03, turn: .55, climb: .28 }, roll: .02, bend: .78,
  },
  // A slow filter-feeder's stroke: long, lazy sweeps of the crescent tail, the big head swinging a little with each one,
  // the tall first dorsal flopping slightly, the long pectorals held out steady.
  'basking-shark': {
    kind: 'shark', joints: [.28, .45, .59, .7, .8], dorsalParent: 'Spine1', dorsalAt: .38,
    frequency: 0.2, wavelength: 1.3, tailAmplitude: .085, rootAmplitude: .003, headAmplitude: .006, envelope: 3,
    lobes: { upper: .07, lower: .05, upperAngle: .85, lowerAngle: .85, lag: .8 },
    dorsal: .035, pectoral: { flap: .015, pitch: .025, turn: .5, climb: .3 }, roll: .015, bend: .65,
  },
  // A slow, deliberate cruiser of the open ocean: lazy beats of the tail, the long paddle pectorals held
  // out wide like wings and steering in turns.
  'oceanic-whitetip': {
    kind: 'shark', joints: [.28, .45, .59, .7, .8], dorsalParent: 'Spine1', dorsalAt: .37,
    frequency: 0.34, wavelength: 1.3, tailAmplitude: .085, rootAmplitude: .003, headAmplitude: .004, envelope: 3.1,
    lobes: { upper: .07, lower: .05, upperAngle: .85, lowerAngle: .85, lag: .8 },
    dorsal: .025, pectoral: { flap: .03, pitch: .03, turn: .7, climb: .35 }, roll: .028, bend: .75,
  },
  // Long and supple: the slimmest requiem shark swims with a slow, sinuous wave that starts well forward and runs down its slender
  // body to the long upper lobe, the head swinging a little with it, the long pectorals held out still.
  'blue-shark': {
    kind: 'shark', joints: [.27, .44, .57, .665, .75], dorsalParent: 'Spine1', dorsalAt: .42,
    frequency: 0.31, wavelength: 1.05, tailAmplitude: .09, rootAmplitude: .005, headAmplitude: .006, envelope: 2.3,
    lobes: { upper: .1, lower: .05, upperAngle: .7, lowerAngle: .9, lag: .9 },
    dorsal: .03, pectoral: { flap: .025, pitch: .03, turn: .7, climb: .35 }, roll: .02, bend: .85,
  },
  // Agile and a little serpentine: the wave starts earlier in the body than the great white's and swells
  // toward the long upper lobe, while the wide head (the cephalofoil) stays almost still.
  'scalloped-hammerhead': {
    kind: 'shark', joints: [.26, .42, .56, .665, .74], dorsalParent: 'Spine1', dorsalAt: .35,
    frequency: 0.38, wavelength: .92, tailAmplitude: .09, rootAmplitude: .005, headAmplitude: .0015, envelope: 1.75, headSteady: .4,
    lobes: { upper: .14, lower: .06, upperAngle: .6, lowerAngle: 1, lag: 1 },
    dorsal: .045, pectoral: { flap: .03, pitch: .03, turn: .55, climb: .25 }, roll: .012, bend: .95, scan: .12,
  },
  // The scalloped hammerhead's stroke, slower and stronger in the bigger body: wide sweeps of the long-lobed tail, the
  // hammer swinging side to side as it scans the bottom, the immense dorsal flexing a little.
  'great-hammerhead': {
    kind: 'shark', joints: [.26, .42, .56, .665, .74], dorsalParent: 'Spine1', dorsalAt: .35,
    frequency: 0.33, wavelength: .95, tailAmplitude: .09, rootAmplitude: .005, headAmplitude: .0015, envelope: 1.8, headSteady: .4,
    lobes: { upper: .14, lower: .06, upperAngle: .6, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .03, pitch: .03, turn: .6, climb: .25 }, roll: .012, bend: .95, scan: .15,
  },
  // Underwater flight: a flexible sheet with a wave running outward and backward across each wing.
  'reef-manta': {
    kind: 'manta', frequency: 0.23,
    flap: [.08, .125, .15, .16, .17], waveLag: .34,
    twist: [0, .03, .06, .1, .14], glideDihedral: [.015, .02, .025, .03, .035],
    turnAsymmetry: .5, climbGain: .6, bob: .012, pitch: .02, cephalic: .12, tail: [.05, .09, .14],
    // A few deep strokes, then a glide on outstretched wings.
    bout: [3, 5], glide: [1.5, 3.5],
  },
  // The same flight as the reef manta's, slower and statelier for the larger ray.
  'oceanic-manta': {
    kind: 'manta', frequency: 0.19,
    flap: [.08, .125, .15, .16, .17], waveLag: .36,
    twist: [0, .03, .06, .1, .14], glideDihedral: [.015, .02, .025, .03, .035],
    turnAsymmetry: .5, climbGain: .55, bob: .01, pitch: .018, cephalic: .1, tail: [.05, .09, .14],
    bout: [3, 5], glide: [1.5, 3.5],
  },
  // Smaller and quicker than the manta: deep, steady wingbeats from the shoulders out to the pointed
  // tips (it flies rather than glides), the long whip of a tail trailing its own slow wave.
  'spotted-eagle-ray': {
    kind: 'manta', frequency: 0.44,
    flap: [.1, .16, .2, .22, .24], waveLag: .3,
    twist: [0, .04, .08, .12, .16], glideDihedral: [.02, .025, .03, .035, .04],
    turnAsymmetry: .5, climbGain: .5, bob: .014, pitch: .025, cephalic: 0, tail: [.04, .06, .09],
  },
  // Flies with its long fore flippers: a bout of one or two strong strokes, then a glide with them
  // pressed back along its flanks; the supple body bends right round in turns, the head leading on its
  // long neck and looking about as it glides.
  'california-sea-lion': {
    kind: 'pinniped', joints: [.2, .38, .55, .7, .82], frequency: .8,
    flap: .55, sweep: .5, feather: .5, wrist: .3, glideSweep: .9, glideDroop: .2,
    bout: [1, 2], glide: [1.4, 2.8], pitch: .05, bob: .006, wave: .08, bend: .9,
    head: .08, lead: .4, look: .35, lookRate: .15, rudder: .4, splay: .12,
  },
  // Sweeps its rear body and hind flippers from side to side, the flippers beating alternately, its
  // short fore flippers pressed to its flanks; short bouts of strokes and long, curious glides.
  'harbor-seal': {
    kind: 'pinniped', stroke: 'hind', joints: [.15, .32, .5, .67, .82], frequency: 0.7,
    flap: .45, sweep: 0, feather: 0, wrist: 0, glideSweep: .35, glideDroop: .2,
    bout: [2, 4], glide: [1.2, 2.8], pitch: .02, bob: .003, wave: .2, bend: .85,
    head: .05, lead: .35, look: .3, lookRate: .12, rudder: .3, splay: .22,
  },
  // Undulates its long body up and down and paddles with its big webbed hind feet in quick bouts; at
  // rest it floats on its back, paws on its chest, sculling with its tail.
  'sea-otter': {
    kind: 'pinniped', stroke: 'otter', joints: [.14, .3, .46, .6, .74], frequency: 0.9,
    flap: .5, sweep: 0, feather: 0, wrist: 0, glideSweep: .3, glideDroop: .25,
    bout: [2, 5], glide: [.8, 1.8], pitch: .04, bob: .004, wave: .28, bend: .85,
    head: .06, lead: .3, look: .35, lookRate: .14, rudder: .3, splay: .12,
  },
  // A big damselfish: hovers by its rock rowing with its pectorals, the deep body nearly still, and
  // darts with quick beats of its broad tail.
  garibaldi: {
    kind: 'shark', joints: [.3, .45, .58, .69, .78], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 1.05, wavelength: .95, tailAmplitude: .09, rootAmplitude: .005, headAmplitude: .014, envelope: 1.7,
    lobes: { upper: .1, lower: .1, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .04, pectoral: { flap: 0.2, pitch: 0.12, turn: .6, climb: .3, row: 0.65, together: true }, roll: .03, bend: .85, idle: 0.25, hover: .35,
  },
  // Barely swims at all: its body held stiff, it drifts on tiny, fluttering transparent fins, the
  // leafy lobes swaying with the water.
  'leafy-seadragon': {
    kind: 'shark', joints: [.22, .4, .56, .7, .84], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 1.4, wavelength: 1.4, tailAmplitude: .03, rootAmplitude: .004, headAmplitude: .006, envelope: 1.2,
    lobes: { upper: .02, lower: .02, upperAngle: .6, lowerAngle: .6, lag: 1 },
    dorsal: .25, pectoral: { flap: .3, pitch: .1, turn: .3, climb: .2, row: .4 }, roll: .02, bend: .5, median: { sweep: .5, lag: 1.4, anal: 0, rate: 3 }, idle: .35, hover: .6,
  },
  // The leafy seadragon's hover, a touch livelier in the slimmer body: the see-through fins buzzing, the long body
  // almost still but for a slow sway of the curled tail.
  'weedy-seadragon': {
    kind: 'shark', joints: [.22, .4, .56, .7, .84], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 1.5, wavelength: 1.4, tailAmplitude: .035, rootAmplitude: .004, headAmplitude: .006, envelope: 1.2,
    lobes: { upper: .02, lower: .02, upperAngle: .6, lowerAngle: .6, lag: 1 },
    dorsal: .25, pectoral: { flap: .3, pitch: .1, turn: .3, climb: .2, row: .4 }, roll: .02, bend: .55, median: { sweep: .5, lag: 1.4, anal: 0, rate: 3 }, idle: .35, hover: .6,
  },
  // The dolphin's stroke, stronger and slower in the much bigger body: powerful beats of the broad
  // flukes, the tall dorsal fin steady, the paddle flippers trimming it through turns.
  orca: {
    kind: 'cetacean', joints: [.3, .5, .64, .76, .865], frequency: .48, wavelength: 1.3,
    tailAmplitude: .07, rootAmplitude: .003, headAmplitude: .003, envelope: 3,
    fluke: .23, flukeLag: 1.2, flukeFlex: .16, pectoral: { flap: .035, turn: .5, climb: .3 }, heave: .004, rock: .032, bend: .5, glide: { strokes: 7, rest: 2.5, floor: .4 },
  },
  // A big, blunt-headed oceanic dolphin: steady, strong beats of the small flukes from the deep, keeled tail stock, the round head
  // level, the long sickle flippers trimming the turns.
  'short-finned-pilot-whale': {
    kind: 'cetacean', joints: [.3, .5, .64, .76, .865], frequency: 0.36, wavelength: 1.3,
    tailAmplitude: .07, rootAmplitude: .003, headAmplitude: .002, envelope: 3,
    fluke: .28, flukeLag: 1.15, flukeFlex: .18, pectoral: { flap: .04, turn: .5, climb: .3 }, heave: .004, rock: .012, bend: .7,
  },
  // Rows with its bell: a quick squeeze and a slower relaxation, the frilly oral arms swinging behind
  // each pulse; it drifts bell-first, tilted into its path, turning slowly about its axis.
  'golden-jellyfish': {
    kind: 'jelly', frequency: .9, squeeze: .16, stretch: .12, contract: .38, sway: .22, lag: .9, trail: .12, tilt: .35, spin: .25, bob: .02,
  },
  // Lift-based fin flapping: the tall dorsal and anal fins beat together from side to side while the
  // stiff disc barely flexes; the scalloped clavus trims and steers.
  'mola-mola': {
    kind: 'sunfish', frequency: .36, sweep: .4, flex: .24, tipLag: .65, analLag: .2,
    bodyYaw: .035, bodyRoll: .015, clavus: .07, rudder: .55, pectoral: .3,
  },
  // Aquatic flight: short bouts of nearly synchronized front flipper strokes, then long glides with
  // the flippers swept back along the shell. The small rear flippers steer.
  'green-turtle': {
    kind: 'turtle', frequency: 0.31, flap: .6, sweep: .42, feather: .55, elbow: .32, offset: .12,
    glideSweep: .62, glideDroop: .1, bout: [2, 3], glide: [2.5, 5.5],
    pitch: .04, bob: .006, head: .07, rudder: .55, paddle: .14, look: .22, lookRate: .16, trim: .08,
  },
  // The green turtle's stroke on the leatherback's enormous front flippers: deeper, slower and more
  // wing-like; an ocean traveller rather than a reef grazer, it strokes on almost without pause (long
  // bouts, short glides), its head held still.
  'leatherback-turtle': {
    kind: 'turtle', frequency: 0.27, flap: .7, sweep: .45, feather: .6, elbow: .3, offset: .12,
    glideSweep: .66, glideDroop: .12, bout: [4, 7], glide: [1.5, 3.5],
    pitch: .035, bob: .006, head: .03, rudder: .5, paddle: .12, look: .15, lookRate: .12, trim: .07,
  },
  // The green turtle's stroke a little quicker and tighter on the hawksbill's slim flippers: a reef
  // forager that darts about, with short glides and a lively head and rear flippers.
  'hawksbill-turtle': {
    kind: 'turtle', frequency: 0.35, flap: .58, sweep: .42, feather: .55, elbow: .32, offset: .1,
    glideSweep: .6, glideDroop: .1, bout: [2, 3], glide: [2, 4.5],
    pitch: .04, bob: .006, head: .08, rudder: .6, paddle: .15, look: .26, lookRate: .2, trim: .1,
  },
  // Heavier than the green turtle: slower, deeper strokes of short, thick flippers, longer glides, and
  // a big head that barely bobs.
  'loggerhead-turtle': {
    kind: 'turtle', frequency: 0.28, flap: .62, sweep: .4, feather: .5, elbow: .3, offset: .12,
    glideSweep: .64, glideDroop: .11, bout: [2, 3], glide: [3, 6],
    pitch: .034, bob: .005, head: .045, rudder: .5, paddle: .12, look: .18, lookRate: .13, trim: .06,
  },
  // The smallest sea turtle: the loggerhead's flight in a lighter body, its fore-flippers beating a little quicker and
  // gliding a little shorter.
  'olive-ridley-turtle': {
    kind: 'turtle', frequency: 0.33, flap: .62, sweep: .42, feather: .5, elbow: .3, offset: .12,
    glideSweep: .64, glideDroop: .1, bout: [2, 4], glide: [2.5, 5],
    pitch: .034, bob: .005, head: .05, rudder: .5, paddle: .12, look: .2, lookRate: .14, trim: .06,
  },
  // Up-and-down propulsion: the tail stock heaves the horizontal flukes, which angle into every beat,
  // while the head and front body stay steady. Quicker beats than any shark.
  'bottlenose-dolphin': {
    kind: 'cetacean', joints: [.3, .5, .64, .76, .865], frequency: 0.7, wavelength: 1.25,
    tailAmplitude: .075, rootAmplitude: .003, headAmplitude: .004, envelope: 2.9,
    fluke: .24, flukeLag: 1.2, flukeFlex: .16, pectoral: { flap: .04, turn: .5, climb: .3 }, heave: .004, rock: .032, bend: .85,
  },
  // The bottlenose's stroke, quicker in the slimmer body: fast, strong beats of the flukes, the long beak held level,
  // the slim flippers trimming its sharp turns.
  'common-dolphin': {
    kind: 'cetacean', joints: [.3, .5, .64, .76, .865], frequency: 0.8, wavelength: 1.25,
    tailAmplitude: .075, rootAmplitude: .003, headAmplitude: .003, envelope: 2.9,
    fluke: .25, flukeLag: 1.2, flukeFlex: .16, pectoral: { flap: .035, turn: .55, climb: .3 }, heave: .004, rock: .03, bend: .9,
  },
  // A small dolphin's quick stroke: brisk beats of the flukes from the slim tail stock, the long beak held level.
  'spinner-dolphin': {
    kind: 'cetacean', joints: [.3, .5, .64, .76, .865], frequency: 0.75, wavelength: 1.25,
    tailAmplitude: .075, rootAmplitude: .003, headAmplitude: .003, envelope: 2.9,
    fluke: .25, flukeLag: 1.2, flukeFlex: .16, pectoral: { flap: .035, turn: .55, climb: .3 }, heave: .004, rock: .03, bend: .9,
  },
  // The dolphin's stroke, slowed to a whale's: long, unhurried beats of the broad flukes, the huge
  // body barely heaving; the long flippers trim and bank it through turns like wings.
  'humpback-whale': {
    kind: 'cetacean', joints: [.32, .5, .64, .76, .87], frequency: 0.24, wavelength: 1.4,
    tailAmplitude: .062, rootAmplitude: .002, headAmplitude: .002, envelope: 3.1,
    fluke: .3, flukeLag: 1.2, flukeFlex: .2, pectoral: { flap: .05, turn: .45, climb: .25 }, heave: .003, rock: .008, bend: .35, glide: { strokes: 4, rest: 3, floor: .12 },
  },
  // The smallest rorqual, sleek and quick: brisker strokes than the humpback's, driven from the slim, deep tail stock, the
  // pointed head held level and the short flippers all but still.
  'common-minke-whale': {
    kind: 'cetacean', joints: [.32, .5, .64, .76, .87], frequency: 0.36, wavelength: 1.35,
    tailAmplitude: .064, rootAmplitude: .002, headAmplitude: .0015, envelope: 3.1,
    fluke: .3, flukeLag: 1.1, flukeFlex: .18, pectoral: { flap: .025, turn: .4, climb: .25 }, heave: .003, rock: .006, bend: .55,
  },
  // The great square head is held steady while the rear third of the body drives slow, deep strokes of
  // the triangular flukes; the stubby flippers barely move.
  'sperm-whale': {
    kind: 'cetacean', joints: [.38, .55, .67, .78, .875], frequency: 0.21, wavelength: 1.5,
    tailAmplitude: .06, rootAmplitude: .0015, headAmplitude: .0015, envelope: 3.4,
    fluke: .24, flukeLag: 1.2, flukeFlex: .13, pectoral: { flap: .03, turn: .3, climb: .2 }, heave: .002, rock: .008, bend: .3, glide: { strokes: 5, rest: 3, floor: .12 },
  },
  // A crawler, not a swimmer: eight arms each with its own rhythm, reaching and pulling over the reef,
  // a slow wave running out along each; at rest they coil and the mantle settles and breathes; a jet
  // sweeps them back together behind the squeezed mantle.
  'day-octopus': {
    kind: 'octopus', frequency: .34, phases: [0, 2.3, 4.1, 1.2, 3.6, 5.5, .7, 2.9], vigor: [1, .85, 1.1, .9, .95, 1.15, .8, 1.05],
    curl: .22, curlLag: .9, reach: .3, press: .14, coil: .6, settle: .008, breath: .05, breathRate: .32,
    mantle: .1, bob: .004, trail: .94, squeeze: .14, streamline: .42, swirl: .25,
  },
  // No tail: a wave rippling backward along the fin skirt around the mantle moves it, smooth and
  // hovering, while the body stays level; a jet squeezes the mantle and folds the fins.
  'giant-cuttlefish': {
    kind: 'cuttlefish', frequency: .95, waveLag: .78, amplitude: .62, hover: .38, turnAsymmetry: .6,
    sway: .08, raise: .24, trail: .85, breath: .035, breathRate: .4, squeeze: .1, fold: .4, bob: .0025, pitch: .1,
  },
  // The day octopus's walk in a body ten times the weight: slow, the great skirt swaying as the arms under it pull one after another, the
  // bag of a mantle swelling and sinking with each breath.
  'giant-pacific-octopus': {
    kind: 'octopus', frequency: .22, phases: [0, 2.3, 4.1, 1.2, 3.6, 5.5, .7, 2.9], vigor: [1, .85, 1.05, .9, .95, 1.1, .8, 1],
    curl: .13, curlLag: .8, reach: .2, press: .07, coil: .3, settle: .006, breath: .06, breathRate: .2,
    mantle: .06, bob: .003, trail: .85, squeeze: .12, streamline: .3, swirl: .18,
  },
  // Small and quick, its short arms never still, tips curling and uncurling as it noses along.
  'blue-ringed-octopus': {
    kind: 'octopus', frequency: .46, phases: [0, 2.3, 4.1, 1.2, 3.6, 5.5, .7, 2.9], vigor: [1, .9, 1.1, .85, 1.05, .95, .8, 1],
    curl: .2, curlLag: 1, reach: .28, press: .12, coil: .5, settle: .008, breath: .05, breathRate: .45,
    mantle: .09, bob: .004, trail: .94, squeeze: .14, streamline: .4, swirl: .25,
  },
  // Long, thin arms that snake over the sand, a slow wave running out along each.
  'mimic-octopus': {
    kind: 'octopus', frequency: .32, phases: [0, 2.3, 4.1, 1.2, 3.6, 5.5, .7, 2.9], vigor: [1, .85, 1.1, .9, .95, 1.15, .8, 1.05],
    curl: .24, curlLag: 1.1, reach: .26, press: .1, coil: .55, settle: .006, breath: .05, breathRate: .32,
    mantle: .1, bob: .004, trail: .94, squeeze: .14, streamline: .42, swirl: .3,
  },
  // Stilt-walking: it sits in its shell and tiptoes along on stiff arms, short, even steps, the arms that hold the shell hardly moving.
  'coconut-octopus': {
    kind: 'octopus', frequency: .5, phases: [0, 3.1, 1.6, 4.7, 3.1, 0, 4.7, 1.6], vigor: [1, 1, .7, .6, 1, 1, .7, .6],
    curl: .1, curlLag: .8, reach: .2, press: .1, coil: .16, settle: .004, breath: .05, breathRate: .32,
    mantle: .05, bob: .005, trail: .5, squeeze: .1, streamline: .2, swirl: .12,
  },
  // The giant cuttlefish's hover in a smaller body: a quicker ripple along the skirt, the broad arms swinging together under the head.
  'broadclub-cuttlefish': {
    kind: 'cuttlefish', frequency: 1.05, waveLag: .8, amplitude: .58, hover: .36, turnAsymmetry: .6,
    sway: .07, raise: .2, trail: .85, breath: .035, breathRate: .42, squeeze: .1, fold: .4, bob: .0025, pitch: .1,
  },
  // It walks: the lowest arms and two flaps of its belly step along the sand while the fins only flutter.
  'flamboyant-cuttlefish': {
    kind: 'cuttlefish', frequency: .8, waveLag: .9, amplitude: .42, hover: .3, turnAsymmetry: .4,
    sway: .16, raise: .1, trail: .5, breath: .05, breathRate: .5, squeeze: .1, fold: .4, bob: .004, pitch: .08,
  },
  // Hangs in the water on the ripple of the fin that runs all round it, body level, arms held together; a jet snaps them straight.
  'bigfin-reef-squid': {
    kind: 'cuttlefish', frequency: 1.15, waveLag: .75, amplitude: .5, hover: .34, turnAsymmetry: .6,
    sway: .05, raise: .06, trail: .9, breath: .035, breathRate: .55, squeeze: .12, fold: .5, bob: .003, pitch: .14,
  },
  // A thumb-sized hoverer: its two round fins row like ears, quickly, the plump body bobbing between them.
  'bobtail-squid': {
    kind: 'cuttlefish', frequency: 1.9, waveLag: .3, amplitude: .62, hover: .45, turnAsymmetry: .5,
    sway: .07, raise: .1, trail: .7, breath: .05, breathRate: .7, squeeze: .1, fold: .4, bob: .008, pitch: .16,
  },
  // Pumps itself along with its funnel, shell first: rocking and rising a little with each push, the tentacles trailing behind. (The shell is the
  // jellyfish rig's bell, which never squeezes here.)
  'chambered-nautilus': {
    kind: 'jelly', frequency: .55, squeeze: 0, stretch: 0, contract: .35, sway: .1, lag: .8, trail: 0, tilt: .07, spin: 0, bob: .03,
  },
  // Anguilliform: the whole long body waves, the wave growing toward the tail; resting in its den it
  // lies in a lazy curve, looking about and breathing through its slowly opening mouth.
  // Subcarangiform and stiff-bodied: the stroke lives in the rear third and the forked tail. Lurking,
  // it hangs almost motionless (the tail barely flickers, the pectorals scull); bursts beat hard.
  'great-barracuda': {
    kind: 'shark', joints: [.29, .45, .59, .71, .815], dorsalParent: 'Spine2', dorsalAt: .425,
    frequency: 0.45, wavelength: 1.05, tailAmplitude: .085, rootAmplitude: .003, headAmplitude: .004, envelope: 2.6,
    lobes: { upper: .07, lower: .07, upperAngle: .8, lowerAngle: .8, lag: .9 },
    dorsal: .03, pectoral: { flap: .12, pitch: .06, turn: .5, climb: .25 }, roll: .012, bend: .8, hover: .12,
  },
  // Built for speed: a stiff, near-thunniform stroke packed into the keeled tail stock and the tall
  // crescent tail. The sail stands partly raised cruising, rises fully as it slows and turns, and
  // folds flat into its groove for a burst.
  sailfish: {
    kind: 'shark', joints: [.33, .48, .61, .72, .83], dorsalParent: 'Spine1', dorsalAt: .4,
    frequency: 0.6, wavelength: 1.3, tailAmplitude: .07, rootAmplitude: .0025, headAmplitude: .003, envelope: 3.2,
    lobes: { upper: .05, lower: .05, upperAngle: .9, lowerAngle: .9, lag: .8 },
    dorsal: .04, pectoral: { flap: .03, pitch: .03, turn: .55, climb: .25 }, roll: .01, bend: .7, hover: .35,
    sail: { folded: .07, cruise: .72 },
  },
  // Labriform with a waggle: it rows with its paddle pectorals, the deep little body wagging from
  // the head back to the rounded tail; by its anemone it all but stops the tail and hovers on its oars.
  clownfish: {
    kind: 'shark', joints: [.3, .45, .58, .69, .78], dorsalParent: 'Spine2', dorsalAt: .56,
    frequency: 2.1, wavelength: .95, tailAmplitude: .1, rootAmplitude: .006, headAmplitude: .018, envelope: 1.6,
    lobes: { upper: .12, lower: .12, upperAngle: 1.15, lowerAngle: 1.15, lag: 1 },
    dorsal: .05, pectoral: { flap: .12, pitch: .08, turn: .6, climb: .3, row: .55 }, roll: .03, bend: .9, hover: .3,
  },
  // A classic requiem shark of remote islands: steady, confident beats of the tail, the stiff front
  // carrying the tall dorsal fin level, the broad pectorals trimming it through turns.
  'galapagos-shark': {
    kind: 'shark', joints: [.28, .44, .58, .69, .79], dorsalParent: 'Spine1', dorsalAt: .36,
    frequency: 0.37, wavelength: 1.1, tailAmplitude: .095, rootAmplitude: .003, headAmplitude: .005, envelope: 2.6,
    lobes: { upper: .12, lower: .06, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .035, pectoral: { flap: .03, pitch: .03, turn: .55, climb: .28 }, roll: .02, bend: .8,
  },
  // Half of it is tail: a slim body swims with slow, deep strokes, and the great scythe of the upper
  // lobe sweeps in a wide arc behind, bending along its length as it trails each stroke.
  'thresher-shark': {
    kind: 'shark', joints: [.17, .28, .38, .46, .52], dorsalParent: 'Spine1', dorsalAt: .3,
    frequency: 0.33, wavelength: 1.4, tailAmplitude: .1, rootAmplitude: .003, headAmplitude: .004, envelope: 1.55,
    lobes: { upper: .14, lower: .05, upperAngle: .32, lowerAngle: .85, lag: 1.3 },
    dorsal: .03, pectoral: { flap: .02, pitch: .025, turn: .45, climb: .25 }, roll: .016, bend: .85,
  },
  // A stiff-bodied jack: quick, strong beats packed into the narrow tail stock and the deeply forked
  // tail, the deep silver body hardly bending; the sickle pectorals held out to steer.
  'giant-trevally': {
    kind: 'shark', joints: [.3, .45, .59, .7, .79], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 0.95, wavelength: 1.15, tailAmplitude: .095, rootAmplitude: .003, headAmplitude: .006, envelope: 2.8,
    lobes: { upper: .11, lower: .11, upperAngle: .95, lowerAngle: .95, lag: .85 },
    dorsal: .03, pectoral: { flap: .05, pitch: .04, turn: .35, climb: .25 }, roll: .015, bend: .75,
  },
  // An angelfish's unhurried rowing: the pectorals sweep it along by the rocks, the tall disc of a
  // body tilting and turning on the spot, the tail adding a beat for a burst.
  'king-angelfish': {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 0.95, wavelength: .95, tailAmplitude: .085, rootAmplitude: .005, headAmplitude: .012, envelope: 1.7,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .08, pectoral: { flap: 0.2, pitch: 0.12, turn: .6, climb: .3, row: 0.6, together: true }, roll: .03, bend: .85, idle: 0.25, hover: .35,
  },
  // Swims like a crocodile: legs folded back against its flanks, the long, flattened tail sweeping it
  // along in slow waves that grow toward the whip of its tip, the head held steady and high.
  'marine-iguana': {
    kind: 'shark', joints: [.2, .33, .45, .58, .72], dorsalParent: 'Spine1', dorsalAt: .25,
    frequency: 0.5, wavelength: .95, tailAmplitude: .1, rootAmplitude: .006, headAmplitude: .008, envelope: 1.5, headSteady: .5,
    lobes: { upper: .22, lower: .22, upperAngle: 0, lowerAngle: 0, lag: 1.2 },
    dorsal: 0, pectoral: { flap: .05, pitch: .04, turn: .3, climb: .2 }, roll: .02, bend: .9,
  },
  // A sea cow's unhurried stroke: slow, gentle beats of the broad fluked tail, the heavy body hardly
  // heaving, the paddle flippers steering and touching down on the seagrass as it grazes.
  dugong: {
    kind: 'cetacean', joints: [.24, .42, .58, .72, .84], frequency: 0.3, wavelength: 1.3,
    tailAmplitude: .075, rootAmplitude: .002, headAmplitude: .004, envelope: 2.6,
    fluke: .16, flukeLag: 1.1, flukeFlex: .08, pectoral: { flap: .07, turn: .5, climb: .3 }, heave: .004, bend: .75,
  },
  // The manatee's slow, lazy stroke: unhurried up-and-down beats of the great round paddle, the heavy body hardly heaving,
  // the long flippers steering, sculling and touching down on the bottom.
  'west-indian-manatee': {
    kind: 'cetacean', joints: [.24, .42, .58, .7, .8], frequency: 0.27, wavelength: 1.3,
    tailAmplitude: .07, rootAmplitude: .002, headAmplitude: .004, envelope: 2.4,
    fluke: .12, flukeLag: 1.05, flukeFlex: .05, pectoral: { flap: .08, turn: .55, climb: .3 }, heave: .004, bend: .7,
  },
  // A ray built like a shark: slow, sinuous sweeps of the big tail, the long saw held steady out in
  // front (swung only in turns), the broad pectorals trimming it close over the bottom.
  sawfish: {
    kind: 'shark', joints: [.36, .5, .62, .72, .8], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 0.26, wavelength: 1, tailAmplitude: .095, rootAmplitude: .003, headAmplitude: .003, envelope: 2.2, headSteady: .4,
    lobes: { upper: .12, lower: .08, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .03, pectoral: { flap: .045, pitch: .03, turn: .5, climb: .3 }, roll: .012, bend: .8,
  },
  // A stocky requiem shark of the shallows: easy, steady beats, the two near-equal dorsal fins
  // riding level, cruising slowly over the flats and among the roots.
  'lemon-shark': {
    kind: 'shark', joints: [.28, .44, .58, .69, .79], dorsalParent: 'Spine1', dorsalAt: .44,
    frequency: 0.31, wavelength: 1.05, tailAmplitude: .095, rootAmplitude: .003, headAmplitude: .005, envelope: 2.4,
    lobes: { upper: .12, lower: .06, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .035, pectoral: { flap: .03, pitch: .03, turn: .55, climb: .28 }, roll: .02, bend: .8,
  },
  // A reef patrol: steady, businesslike beats of the tail, the stiff front carrying the plain first
  // dorsal level, the pectorals trimming it through turns.
  'grey-reef-shark': {
    kind: 'shark', joints: [.28, .44, .58, .69, .79], dorsalParent: 'Spine1', dorsalAt: .36,
    frequency: 0.44, wavelength: 1.1, tailAmplitude: .095, rootAmplitude: .003, headAmplitude: .005, envelope: 2.5,
    lobes: { upper: .12, lower: .06, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .035, pectoral: { flap: .03, pitch: .03, turn: .55, climb: .28 }, roll: .02, bend: .8,
  },
  // Small and quick over the sand flats: brisk, shallow beats of the tail from a slim body, the tall
  // black-tipped dorsal swaying a little with each one.
  'blacktip-reef-shark': {
    kind: 'shark', joints: [.28, .44, .58, .69, .79], dorsalParent: 'Spine1', dorsalAt: .37,
    frequency: 0.5, wavelength: 1, tailAmplitude: .1, rootAmplitude: .004, headAmplitude: .006, envelope: 2.3,
    lobes: { upper: .12, lower: .07, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .04, pectoral: { flap: .03, pitch: .03, turn: .6, climb: .3 }, roll: .024, bend: .85,
  },
  // Lithe and a little serpentine: the whole slim body wags along its length, with a still, flat head;
  // by day it lies in a cave and hardly beats at all (hover), the pectorals holding it in place.
  'whitetip-reef-shark': {
    kind: 'shark', joints: [.28, .43, .57, .68, .79], dorsalParent: 'Spine2', dorsalAt: .44,
    frequency: 0.36, wavelength: .92, tailAmplitude: .105, rootAmplitude: .004, headAmplitude: .006, envelope: 2, headSteady: .6,
    lobes: { upper: .1, lower: .06, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .035, pectoral: { flap: .03, pitch: .03, turn: .5, climb: .28 }, roll: .02, bend: .9, hover: .12,
  },
  // A nurse shark: it lies on the bottom for most of the day, pumping at its gills; when it moves it is slow
  // and sinuous, the stout body swaying along its length behind a steady head, the pectorals held low.
  'nurse-shark': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .48,
    frequency: 0.22, wavelength: .8, tailAmplitude: .11, rootAmplitude: .01, headAmplitude: .005, envelope: 1.4, headSteady: .5,
    lobes: { upper: .1, lower: .02, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .03, pectoral: { flap: .025, pitch: .03, turn: .5, climb: .25 }, roll: .015, bend: .8, hover: .06,
    lie: { sink: .08, fins: .5, pump: .02 },
  },
  // A zebra shark: it rests propped on its pectorals in the current; swimming, the long, slender body and
  // the great tail swing in one slow, wide wave (the tail is half its length), the head steady in front.
  'zebra-shark': {
    kind: 'shark', joints: [.24, .35, .47, .61, .82], dorsalParent: 'Spine1', dorsalAt: .335,
    frequency: 0.21, wavelength: .95, tailAmplitude: .12, rootAmplitude: .008, headAmplitude: .005, envelope: 1.5, headSteady: .5,
    lobes: { upper: .09, lower: .04, upperAngle: .6, lowerAngle: .9, lag: 1 },
    dorsal: .03, pectoral: { flap: .03, pitch: .03, turn: .5, climb: .25 }, roll: .018, bend: .85, hover: .05,
    lie: { sink: .062, fins: .3, pump: .015 },
  },
  // A wobbegong: an ambush predator that lies like a rug for long spells; moving, it undulates like an eel,
  // the flat body and short tail rippling in a tight wave while the broad head stays still.
  'tasselled-wobbegong': {
    kind: 'shark', joints: [.27, .43, .58, .7, .82], dorsalParent: 'Spine2', dorsalAt: .52,
    frequency: 0.2, wavelength: .85, tailAmplitude: .12, rootAmplitude: .012, headAmplitude: .006, envelope: 1.25, headSteady: .4,
    lobes: { upper: .1, lower: .05, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .03, pectoral: { flap: .035, pitch: .03, turn: .5, climb: .25 }, roll: .02, bend: .9, hover: .05,
    lie: { sink: .033, fins: .2, pump: .02 },
  },
  // A slow, heavy swimmer that hangs almost motionless over the wreck: lazy, shallow beats and the
  // pectorals sculling to hold it level, the two big dorsals riding steady.
  'sand-tiger-shark': {
    kind: 'shark', joints: [.3, .47, .6, .7, .8], dorsalParent: 'Spine2', dorsalAt: .48,
    frequency: 0.2, wavelength: 1.15, tailAmplitude: .085, rootAmplitude: .0025, headAmplitude: .004, envelope: 2.6,
    lobes: { upper: .1, lower: .05, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .03, pectoral: { flap: .035, pitch: .03, turn: .5, climb: .25 }, roll: .016, bend: .75, hover: .08,
  },
  // Undulates rather than flaps: low ripples running back along the disc's margins, the long whip of
  // a tail trailing; it glides low over the sand.
  'southern-stingray': {
    kind: 'stingray', frequency: 0.52, waves: 1.25, amplitude: [.17, .26, .32, .35, .34, .28],
    turnAsymmetry: .5, climbGain: .35, bob: .004, pitch: .012, tail: [.05, .09, .14],
  },
  // The silver king: a big, stiff-bodied herring cousin cruising with slow beats of its deeply forked
  // tail, often hanging almost still in the shade of the roots.
  tarpon: {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine2', dorsalAt: .48,
    frequency: 0.48, wavelength: 1.1, tailAmplitude: .09, rootAmplitude: .003, headAmplitude: .005, envelope: 2.5,
    lobes: { upper: .08, lower: .08, upperAngle: .9, lowerAngle: .9, lag: .9 },
    dorsal: .06, pectoral: { flap: .05, pitch: .04, turn: .45, climb: .25 }, roll: .015, bend: .75, hover: .3,
  },
  // The biggest wrasse rows with its broad pectorals, the deep, thick body wagging only a little, and
  // adds slow beats of the rounded tail; by a bommie it hangs almost still on its oars.
  'napoleon-wrasse': {
    kind: 'shark', joints: [.3, .46, .6, .72, .82], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 0.5, wavelength: 1, tailAmplitude: .07, rootAmplitude: .004, headAmplitude: .008, envelope: 2.1,
    lobes: { upper: .06, lower: .06, upperAngle: 1.1, lowerAngle: 1.1, lag: 1 },
    dorsal: .04, pectoral: { flap: 0.45, pitch: 0.3, turn: .5, climb: .3, row: 0.25, together: true }, roll: .02, bend: .8, idle: 0.15, hover: .4,
  },
  // A grazing herd's slow cruise: the heavy, deep body sculls along on the pectorals, the tail adding
  // easy beats, the great hump of the head held steady.
  'bumphead-parrotfish': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 0.65, wavelength: 1, tailAmplitude: .07, rootAmplitude: .004, headAmplitude: .006, envelope: 2.2,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .04, pectoral: { flap: 0.45, pitch: 0.3, turn: .5, climb: .3, row: 0.25, together: true }, roll: .02, bend: .8, idle: 0.15, hover: .4,
  },
  // Massive and unhurried: it hangs by its wreck on slow sweeps of the rounded pectorals, the thick
  // body hardly bending, and moves off with a few slow, heavy beats of the broad tail.
  'goliath-grouper': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 0.25, wavelength: 1.1, tailAmplitude: .075, rootAmplitude: .003, headAmplitude: .005, envelope: 2.4,
    lobes: { upper: .05, lower: .05, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .03, pectoral: { flap: .05, pitch: .03, turn: .4, climb: .2, row: .15 }, roll: .01, bend: .7, hover: .25,
  },
  // The goliath's slow sweeps in a less blocky body: a lazy tail, the pectorals sculling as it hangs in the kelp.
  'giant-sea-bass': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 0.26, wavelength: 1.1, tailAmplitude: .08, rootAmplitude: .003, headAmplitude: .005, envelope: 2.4,
    lobes: { upper: .05, lower: .05, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .03, pectoral: { flap: .06, pitch: .03, turn: .4, climb: .2, row: .18 }, roll: .01, bend: .7, hover: .3,
  },
  // The bat ray: an eagle ray that flies over the sand and through the kelp on easy, rolling wingbeats, then glides,
  // the raised head steady between the wings.
  'bat-ray': {
    kind: 'manta', frequency: 0.38,
    flap: [.1, .16, .2, .22, .24], waveLag: .32,
    twist: [0, .04, .08, .12, .15], glideDihedral: [.02, .025, .03, .035, .04],
    turnAsymmetry: .5, climbGain: .5, bob: .014, pitch: .025, cephalic: 0, tail: [.04, .06, .09],
    bout: [2, 4], glide: [2, 5],
  },
  // The silky shark: a slim ocean requiem shark on quick, easy beats of the tail, the long pectorals held out to
  // trim it, the body supple and the head steady.
  'silky-shark': {
    kind: 'shark', joints: [.28, .44, .58, .69, .79], dorsalParent: 'Spine1', dorsalAt: .4,
    frequency: 0.42, wavelength: 1.15, tailAmplitude: .1, rootAmplitude: .003, headAmplitude: .005, envelope: 2.8,
    lobes: { upper: .12, lower: .06, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .03, pectoral: { flap: .025, pitch: .03, turn: .55, climb: .28 }, roll: .02, bend: .85,
  },
  // An angelshark lies buried in the sand for long spells; moving, it swims with slow sweeps of the slender tail,
  // the great flat wings held out still and the broad head steady.
  angelshark: {
    kind: 'shark', joints: [.3, .46, .6, .72, .84], dorsalParent: 'Spine2', dorsalAt: .6,
    frequency: 0.22, wavelength: .9, tailAmplitude: .11, rootAmplitude: .006, headAmplitude: .004, envelope: 1.6, headSteady: .5,
    lobes: { upper: .08, lower: .1, upperAngle: .8, lowerAngle: .8, lag: 1 },
    dorsal: .02, pectoral: { flap: .03, pitch: .03, turn: .45, climb: .25 }, roll: .02, bend: .8, hover: .05,
    lie: { sink: .03, fins: .15, pump: .015 },
  },
  // The queen angelfish rows along the reef on its yellow pectorals like its cousin the king, the tall disc of a body
  // tilting and turning on the spot, the tail adding a beat for a burst.
  'queen-angelfish': {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 0.95, wavelength: .95, tailAmplitude: .085, rootAmplitude: .005, headAmplitude: .012, envelope: 1.7,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .08, pectoral: { flap: 0.2, pitch: 0.12, turn: .6, climb: .3, row: 0.6, together: true }, roll: .03, bend: .85, idle: 0.25, hover: .35,
  },
  // The emperor angelfish rows along the reef on its pectorals like the other angels, the striped disc tilting and
  // turning on the spot, the tail adding a beat for a burst.
  'emperor-angelfish': {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 0.95, wavelength: .95, tailAmplitude: .085, rootAmplitude: .005, headAmplitude: .012, envelope: 1.7,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .06, pectoral: { flap: 0.2, pitch: 0.12, turn: .6, climb: .3, row: 0.6, together: true }, roll: .03, bend: .85, idle: 0.25, hover: .35,
  },
  // The Moorish idol sculls along on its pectorals with easy beats of the tail, the tall disc steady and the long
  // white streamer trailing and swaying behind.
  'moorish-idol': {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine2', dorsalAt: .4,
    frequency: 1.15, wavelength: .95, tailAmplitude: .09, rootAmplitude: .005, headAmplitude: .01, envelope: 1.8,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .1, pectoral: { flap: 0.22, pitch: 0.14, turn: .6, climb: .3, row: 0.5, together: true }, roll: .03, bend: .85, idle: 0.35, hover: .3,
  },
  // The French angelfish rows along the reef on its pectorals like the other angels, often in pairs, the black disc
  // tilting and turning on the spot.
  'french-angelfish': {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 0.9, wavelength: .95, tailAmplitude: .085, rootAmplitude: .005, headAmplitude: .012, envelope: 1.7,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .08, pectoral: { flap: 0.2, pitch: 0.12, turn: .6, climb: .3, row: 0.6, together: true }, roll: .03, bend: .85, idle: 0.25, hover: .35,
  },
  // The blue tang rows briskly on its pectorals like the other surgeonfish, the tail held steady and swept only for a
  // dash; a busy, darting little fish.
  'blue-tang': {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 1.9, wavelength: .95, tailAmplitude: .09, rootAmplitude: .005, headAmplitude: .012, envelope: 1.7,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .05, pectoral: { flap: 0.5, pitch: 0.3, turn: .6, climb: .3, row: 0.25, together: true }, roll: .03, bend: .85, idle: 0.2, hover: .3,
  },
  // The ribbontail ray swims by rippling the edges of its disc, waves running back from the snout, the tail trailing;
  // quicker and smaller than the sand-flat stingrays, it often settles under a ledge.
  'bluespotted-ribbontail-ray': {
    kind: 'stingray', frequency: 0.8, waves: 1.4, amplitude: [.17, .26, .32, .35, .34, .28],
    turnAsymmetry: .5, climbGain: .35, bob: .004, pitch: .012, tail: [.05, .09, .14],
  },
  // The boxfish cannot bend its armoured body: it sculls along on its little dorsal, anal and pectoral fins, all
  // buzzing, the tail stock waggling only to steer or for a short dash.
  'yellow-boxfish': {
    kind: 'shark', joints: [.55, .62, .68, .74, .8], dorsalParent: 'Spine2', dorsalAt: .6,
    frequency: 1.9, wavelength: .9, tailAmplitude: .06, rootAmplitude: .002, headAmplitude: .004, envelope: 2.2,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .14, pectoral: { flap: .2, pitch: .1, turn: .7, climb: .3, row: .6 }, roll: .02, bend: .4, median: { sweep: .5, lag: .4, anal: 0 }, idle: .1, hover: .45,
  },
  // Triggerfish swim balistiform: the second dorsal and the anal fin ripple together while the body stays stiff,
  // the tail folded until a burst.
  'clown-triggerfish': {
    kind: 'shark', joints: [.55, .62, .68, .74, .8], dorsalParent: 'Spine2', dorsalAt: .41,
    frequency: 1.5, wavelength: .9, tailAmplitude: .07, rootAmplitude: .003, headAmplitude: .005, envelope: 2.2,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .02, sail: { folded: .42, cruise: 0, snap: 16 }, pectoral: { flap: .18, pitch: .1, turn: .6, climb: .3, row: .28 }, roll: .02, bend: .45, median: { sweep: .55, lag: 1.15, anal: .2 }, idle: .08, hover: .4,
  },
  // The porcupinefish sculls slowly on its pectorals, dorsal and anal fins, the stiff body barely bending, the tail
  // used to steer and for the odd burst.
  'porcupinefish': {
    kind: 'shark', joints: [.55, .62, .68, .74, .8], dorsalParent: 'Spine2', dorsalAt: .58,
    frequency: 1.4, wavelength: .9, tailAmplitude: .06, rootAmplitude: .002, headAmplitude: .004, envelope: 2.2,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .14, pectoral: { flap: .22, pitch: .1, turn: .7, climb: .3, row: .6 }, puff: { wide: .78, high: .72 }, roll: .02, bend: .4, median: { sweep: .6, lag: .35, anal: 0 }, idle: .1, hover: .5,
  },
  // Parrotfish row along on their pectorals (labriform), the body barely bending, and kick with the tail only to
  // dash off or to cross a gap between coral heads.
  'stoplight-parrotfish': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 1.1, wavelength: 1, tailAmplitude: .06, rootAmplitude: .003, headAmplitude: .005, envelope: 2.2,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .42, pitch: 0.32, turn: .6, climb: .3, row: 0.25, together: true }, roll: .02, bend: .6, idle: 0.15, hover: .4,
  },
  // Sweetlips hang almost still under table corals by day, holding station on slow pectoral strokes, and swim off
  // with easy sweeps of the tail.
  'oriental-sweetlips': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 0.85, wavelength: 1, tailAmplitude: .08, rootAmplitude: .004, headAmplitude: .006, envelope: 2.2,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .14, pitch: .08, turn: .6, climb: .3, row: .55 }, roll: .02, bend: .7, hover: .5,
  },
  // Puffers scull slowly on the dorsal, anal and pectoral fins with the body held stiff, the tail kept for steering
  // and short bursts.
  'star-puffer': {
    kind: 'shark', joints: [.55, .62, .68, .74, .8], dorsalParent: 'Spine2', dorsalAt: .58,
    frequency: 0.9, wavelength: .9, tailAmplitude: .07, rootAmplitude: .002, headAmplitude: .004, envelope: 2.2,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .14, pectoral: { flap: .2, pitch: .1, turn: .7, climb: .3, row: .6 }, puff: { wide: .62, high: .62 }, roll: .02, bend: .45, median: { sweep: .6, lag: .35, anal: 0 }, idle: .1, hover: .5,
  },
  // Balistiform like the clown triggerfish: the second dorsal and anal fins ripple together, the body stiff.
  'queen-triggerfish': {
    kind: 'shark', joints: [.55, .62, .68, .74, .8], dorsalParent: 'Spine2', dorsalAt: .34,
    frequency: 1.2, wavelength: .9, tailAmplitude: .07, rootAmplitude: .003, headAmplitude: .005, envelope: 2.2,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .02, sail: { folded: .42, cruise: 0, snap: 16 }, pectoral: { flap: .18, pitch: .1, turn: .6, climb: .3, row: .28 }, roll: .02, bend: .45, median: { sweep: .5, lag: .8, anal: .15 }, idle: .08, hover: .4,
  },
  // Butterflyfish row with their pectorals and flick the disc with short sculls of the tail, turning neatly on the spot.
  'masked-butterflyfish': {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine2', dorsalAt: .4,
    frequency: 1.3, wavelength: .95, tailAmplitude: .09, rootAmplitude: .005, headAmplitude: .01, envelope: 1.8,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .08, pectoral: { flap: 0.18, pitch: 0.12, turn: .6, climb: .3, row: 0.5, together: true }, roll: .03, bend: .85, idle: 0.6, hover: .35,
  },
  // Anthias hover over the reef face picking plankton from the current: quick beats of the tail, sharp darts and turns.
  'sea-goldie': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 1.9, wavelength: 1, tailAmplitude: .08, rootAmplitude: .004, headAmplitude: .007, envelope: 2,
    lobes: { upper: .08, lower: .08, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .2, pitch: .08, turn: .6, climb: .3, row: .6 }, roll: .02, bend: .7, hover: .5,
  },
  // Cleaner wrasses hover at their stations, a quick flutter of the pectorals and darting sculls of the tail.
  'bluestreak-cleaner-wrasse': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 2, wavelength: 1, tailAmplitude: .1, rootAmplitude: .005, headAmplitude: .009, envelope: 2,
    lobes: { upper: .07, lower: .07, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .04, pectoral: { flap: 0.5, pitch: 0.3, turn: .6, climb: .3, row: 0.25, together: true }, roll: .02, bend: .9, idle: 0.2, hover: .5,
  },
  // Raccoon butterflyfish row with their pectorals and flick the disc with short sculls of the tail, turning neatly on the spot.
  'raccoon-butterflyfish': {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine2', dorsalAt: .4,
    frequency: 1.3, wavelength: .95, tailAmplitude: .09, rootAmplitude: .005, headAmplitude: .01, envelope: 1.8,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .08, pectoral: { flap: 0.18, pitch: 0.12, turn: .6, climb: .3, row: 0.5, together: true }, roll: .03, bend: .85, idle: 0.6, hover: .35,
  },
  // Balistiform like the queen triggerfish: the second dorsal and anal fins ripple together, the body stiff.
  'picasso-triggerfish': {
    kind: 'shark', joints: [.55, .62, .68, .74, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 1.6, wavelength: .9, tailAmplitude: .07, rootAmplitude: .003, headAmplitude: .005, envelope: 2.2,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .02, sail: { folded: .42, cruise: 0, snap: 16 }, pectoral: { flap: .18, pitch: .1, turn: .6, climb: .3, row: .28 }, roll: .02, bend: .45, median: { sweep: .55, lag: 1.25, anal: .2 }, idle: .08, hover: .4,
  },
  // Balistiform like the queen triggerfish: the second dorsal and anal fins ripple together, the body stiff.
  'titan-triggerfish': {
    kind: 'shark', joints: [.55, .62, .68, .74, .8], dorsalParent: 'Spine2', dorsalAt: .4,
    frequency: 0.85, wavelength: .9, tailAmplitude: .07, rootAmplitude: .003, headAmplitude: .005, envelope: 2.2,
    lobes: { upper: .1, lower: .1, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .02, sail: { folded: .42, cruise: 0, snap: 16 }, pectoral: { flap: .18, pitch: .1, turn: .6, climb: .3, row: .28 }, roll: .02, bend: .45, median: { sweep: .5, lag: .8, anal: .15 }, idle: .08, hover: .4,
  },
  // A trumpetfish drifts rod-straight with barely a stir of the little tail, the body stiff, now and then lunging.
  'trumpetfish': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .62,
    frequency: 1.4, wavelength: .8, tailAmplitude: .06, rootAmplitude: .003, headAmplitude: .004, envelope: 1.6,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .15, pitch: .06, turn: .5, climb: .3, row: .3 }, roll: .01, bend: .45, median: { sweep: .4, lag: 1.2, anal: 0, rate: 2 }, idle: .3, hover: .3,
  },
  // Hawkfish perch on coral and dart from perch to perch: a quick stroke of the tail, the pectorals propping the body.
  'longnose-hawkfish': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 1.2, wavelength: 1, tailAmplitude: .08, rootAmplitude: .004, headAmplitude: .007, envelope: 2,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .2, pitch: .08, turn: .6, climb: .3, row: .6 }, roll: .02, bend: .8, hover: .5,
  },
  // Sweepers hang in loose clouds, easing along on slow beats of the little forked tail.
  'pygmy-sweeper': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 1.3, wavelength: 1, tailAmplitude: .08, rootAmplitude: .004, headAmplitude: .007, envelope: 2,
    lobes: { upper: .08, lower: .08, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .2, pitch: .08, turn: .6, climb: .3, row: .6 }, roll: .02, bend: .7, hover: .5,
  },
  // A stonefish is stiff and heavy: only short sculls of the tail and a slow fan of the big pectorals, shuffling along the bottom.
  'stonefish': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: .8, wavelength: 1.0, tailAmplitude: .06, rootAmplitude: .004, headAmplitude: .006, envelope: 1.8,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .1, pitch: .08, turn: .6, climb: .3, row: .3 }, roll: .01, bend: .8, hover: .5,
  },
  // A leaf scorpionfish rocks and sways like a leaf in the swell, its tall dorsal rippling, the tail barely stirring.
  'leaf-scorpionfish': {
    kind: 'shark', joints: [.24, .37, .48, .57, .64], dorsalParent: 'Spine2', dorsalAt: .3,
    frequency: 1.1, wavelength: .9, tailAmplitude: .08, rootAmplitude: .004, headAmplitude: .006, envelope: 1.8,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .12, pectoral: { flap: .12, pitch: .08, turn: .6, climb: .3, row: .3 }, roll: .05, bend: .8, hover: .6,
  },
  // A frogfish seldom swims: it shuffles on its hand-like fins and gives a short scull of the tail.
  'giant-frogfish': {
    kind: 'shark', joints: [.24, .36, .46, .54, .61], dorsalParent: 'Spine2', dorsalAt: .3,
    frequency: .7, wavelength: 1.0, tailAmplitude: .06, rootAmplitude: .004, headAmplitude: .006, envelope: 1.8,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .12, pitch: .08, turn: .6, climb: .3, row: .5 }, roll: .02, bend: .8, hover: .7,
  },
  // A crocodilefish lies flat and crawls on its pectorals, the long body barely waving, the tail only steering.
  'crocodilefish': {
    kind: 'shark', joints: [.3, .5, .64, .77, .9], dorsalParent: 'Spine2', dorsalAt: .55,
    frequency: .8, wavelength: 1.2, tailAmplitude: .07, rootAmplitude: .004, headAmplitude: .006, envelope: 1.8,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .1, pitch: .08, turn: .6, climb: .3, row: .4 }, roll: .01, bend: .8, hover: .5,
  },
  // A flying gurnard walks the bottom on its pelvic fins, the great wings of its pectorals held folded and opened slowly.
  'flying-gurnard': {
    kind: 'shark', joints: [.2, .34, .46, .58, .68], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: .9, wavelength: 1.0, tailAmplitude: .06, rootAmplitude: .004, headAmplitude: .006, envelope: 1.8,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .02, pitch: .03, turn: .3, climb: .2, row: 0 }, roll: .02, bend: .8, hover: .6,
  },
  // A small mobula: quicker, shallower wingbeats than the manta's on its pointed wings, the rolled fins held in, and short glides between.
  'munks-devil-ray': {
    kind: 'manta', frequency: .55,
    flap: [.09, .14, .17, .18, .19], waveLag: .32,
    twist: [0, .03, .06, .1, .14], glideDihedral: [.015, .02, .025, .03, .035],
    turnAsymmetry: .5, climbGain: .55, bob: .012, pitch: .02, cephalic: .12, tail: [.04, .07, .11],
    bout: [3, 6], glide: [1, 2.5],
  },
  // A big, round stingray: low ripples running back along the margins of its thick disc, the long tail trailing; it glides low over the bottom.
  'marbled-ray': {
    kind: 'stingray', frequency: 0.42, waves: 1.25, amplitude: [.17, .26, .32, .35, .34, .28],
    turnAsymmetry: .5, climbGain: .35, bob: .004, pitch: .012, tail: [.04, .07, .1],
  },
  // A ray built like a shark: slow, sinuous sweeps of the big tail, the broad pectorals trimming it close over the sand.
  'giant-guitarfish': {
    kind: 'shark', joints: [.36, .5, .62, .72, .8], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 0.32, wavelength: 1, tailAmplitude: .1, rootAmplitude: .003, headAmplitude: .004, envelope: 2.2,
    lobes: { upper: .1, lower: .1, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .03, pectoral: { flap: .045, pitch: .03, turn: .5, climb: .3 }, roll: .012, bend: .8,
  },
  // A soft, round electric ray: the disc barely ripples; it paddles with the thick tail, the disc's margins easing it along.
  'marbled-electric-ray': {
    kind: 'manta', frequency: 0.55,
    flap: [0, 0, .004, .008, .014], waveLag: .75,
    twist: [0, 0, .01, .02, .03], glideDihedral: [0, .005, .01, .015, .02],
    turnAsymmetry: .4, climbGain: .35, bob: .004, pitch: .012, cephalic: 0, tail: [.02, .03, .04], scull: { tail: [.3, .42, .5], sway: .05 },
  },
  // A lingcod swims low and unhurried: easy sweeps of the strong tail, the pectorals propping it up between bouts.
  'lingcod': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 0.4, wavelength: 1.1, tailAmplitude: .09, rootAmplitude: .005, headAmplitude: .008, envelope: 2.2,
    lobes: { upper: .08, lower: .08, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .05, pectoral: { flap: .12, pitch: .06, turn: .5, climb: .3, row: .4 }, roll: .02, bend: .8, hover: .3,
  },
  // Mandarinfish shuffle and hover low among the rubble on whirring pectorals, the tail only steering.
  'mandarinfish': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 1.6, wavelength: .9, tailAmplitude: .07, rootAmplitude: .004, headAmplitude: .006, envelope: 1.8,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .08, pectoral: { flap: .2, pitch: .08, turn: .6, climb: .3, row: .6 }, roll: .02, bend: .8, hover: .6,
  },
  // Jawfish hang over their burrows on rippling dorsal and anal fins and quick sculls of the rounded tail.
  'yellowhead-jawfish': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 1.8, wavelength: .9, tailAmplitude: .07, rootAmplitude: .004, headAmplitude: .006, envelope: 1.8,
    lobes: { upper: .06, lower: .06, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .08, pectoral: { flap: .2, pitch: .08, turn: .6, climb: .3, row: .6 }, roll: .02, bend: .8, hover: .6,
  },
  // A hovering lionfish: it hangs in the water almost still, the tail barely stirring, while the great fans
  // of its pectorals breathe slowly (opening and closing a little) and the mane of its spines sways.
  lionfish: {
    kind: 'shark', joints: [.3, .45, .58, .7, .8], dorsalParent: 'Spine1', dorsalAt: .36,
    frequency: .5, wavelength: 1, tailAmplitude: .06, rootAmplitude: .004, headAmplitude: .006, envelope: 1.8,
    lobes: { upper: .08, lower: .08, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .07, pectoral: { flap: .07, pitch: .04, turn: .5, climb: .3, row: .09 }, roll: .015, bend: .8, hover: .2,
  },
  // A schooling gliding disc: easy, slow beats of the small tail, the tall dorsal and anal fins riding
  // the body, the pectorals trimming; it tilts a little with each beat.
  'giant-moray': {
    kind: 'moray', joints: [.13, .25, .37, .49, .6, .71, .81, .9],
    frequency: 0.4, wavelength: .62, amplitude: .085, headAmplitude: .012, envelope: 1.1, bend: .9,
    drape: .9, sway: .012, look: .3, gape: .36, breathRate: .28, curve: .035,
  },
  // The bull shark: a heavy, stocky requiem shark that swims with slow, powerful beats, its broad body
  // hardly bending, the big triangular first dorsal riding level and the broad pectorals trimming it.
  'bull-shark': {
    kind: 'shark', joints: [.28, .44, .58, .69, .79], dorsalParent: 'Spine1', dorsalAt: .37,
    frequency: 0.3, wavelength: 1.1, tailAmplitude: .095, rootAmplitude: .0025, headAmplitude: .004, envelope: 2.7,
    lobes: { upper: .12, lower: .06, upperAngle: .7, lowerAngle: .9, lag: 1 },
    dorsal: .03, pectoral: { flap: .03, pitch: .03, turn: .5, climb: .25 }, roll: .016, bend: .72,
  },
  // The bull ray: a big, heavy eagle ray that flies with slow, deep, rolling wingbeats, the blunt head
  // steady between the wings and the long whip of a tail trailing behind.
  'bull-ray': {
    kind: 'manta', frequency: .36,
    flap: [.1, .17, .21, .23, .24], waveLag: .34,
    twist: [0, .04, .08, .12, .15], glideDihedral: [.02, .025, .03, .035, .04],
    turnAsymmetry: .5, climbGain: .5, bob: .014, pitch: .025, cephalic: 0, tail: [.04, .06, .09],
    // Slow and heavy: three to five deep strokes, then a long, level glide.
    bout: [3, 4], glide: [3, 6],
  },
  // The cownose ray: quick, whippy wingbeats of its pointed wings, flown in a school; faster than the
  // bull ray's, the notched head held level and the thin tail trailing.
  'cownose-ray': {
    kind: 'manta', frequency: 0.6,
    flap: [.1, .17, .22, .26, .28], waveLag: .3,
    twist: [0, .05, .1, .15, .2], glideDihedral: [.015, .02, .028, .035, .04],
    turnAsymmetry: .55, climbGain: .55, bob: .012, pitch: .03, cephalic: 0, tail: [.04, .07, .1],
    // Quick runs of strokes with short glides between, as a school keeps moving.
    bout: [4, 8], glide: [1.2, 2.6],
  },
  // A tuna's stroke: the spindle of a body all but rigid, short, quick beats packed into the thin, keeled tail stock and the tall
  // crescent of the tail, the long pectorals held out like wings.
  'yellowfin-tuna': {
    kind: 'shark', joints: [.32, .5, .66, .77, .86], dorsalParent: 'Spine2', dorsalAt: .56,
    frequency: 0.85, wavelength: 1.35, tailAmplitude: .07, rootAmplitude: .002, headAmplitude: .003, envelope: 3.4,
    lobes: { upper: .06, lower: .06, upperAngle: .95, lowerAngle: .95, lag: .8 },
    dorsal: .03, pectoral: { flap: .035, pitch: .03, turn: .4, climb: .25 }, roll: .01, bend: .6,
  },
  // The yellowfin's stroke in a longer, looser body: a reef's hunter, it idles along the wall on slower beats.
  'dogtooth-tuna': {
    kind: 'shark', joints: [.33, .52, .68, .79, .885], dorsalParent: 'Spine2', dorsalAt: .56,
    frequency: 0.68, wavelength: 1.25, tailAmplitude: .075, rootAmplitude: .0025, headAmplitude: .0035, envelope: 3.1,
    lobes: { upper: .06, lower: .06, upperAngle: .95, lowerAngle: .95, lag: .85 },
    dorsal: .03, pectoral: { flap: .04, pitch: .035, turn: .4, climb: .25 }, roll: .01, bend: .7,
  },
  // The moray's swim in a body thin as a ribbon: more waves along it, each narrower, running back over the sand in slow, even loops;
  // the jaws held wide, closing a little with each breath.
  'ribbon-eel': {
    kind: 'moray', joints: [.13, .25, .37, .49, .6, .71, .81, .9],
    frequency: 0.42, wavelength: .52, amplitude: .085, headAmplitude: .012, envelope: .75, bend: .9,
    drape: .9, sway: .012, look: .3, gape: .16, breathRate: .24, curve: .03,
  },
  // A colony of garden eels, each on one of the rig's eight arms (two parts, hinged at the sand and half way up): they lean and bow in
  // the current, each in its own time, the upper half after the lower. No bell to pulse, nothing turning.
  'garden-eel': {
    kind: 'jelly', frequency: .34, squeeze: 0, stretch: 0, contract: .5, sway: .13, lag: .8, trail: .02, tilt: .05, spin: 0, bob: 0, burrows: true,
  },
  // Holding on by its tail, it sways with the water about its holdfast, stiff in its armour; only the see-through fin on its back
  // flutters, and the small ones behind its cheeks, as it turns its head to look. (Its dorsal fin is on `TailUpper`, which sweeps from side to side.)
  'common-seahorse': {
    kind: 'shark', joints: [.3, .45, .6, .75, .88], dorsalParent: 'Spine1', dorsalAt: .5,
    frequency: .55, wavelength: 2.4, tailAmplitude: .012, rootAmplitude: .002, headAmplitude: .03, envelope: 1.1,
    lobes: { upper: .4, lower: .1, upperAngle: 0, lowerAngle: 0, lag: 1, rate: 7 },
    dorsal: .05, pectoral: { flap: .15, pitch: .05, turn: .25, climb: .15, row: .35 }, roll: .035, bend: .3, hover: .8,
  },
  // A shark that walks: over the bottom it rows its paired fins one after the other like legs, slowly, the slim body winding behind them in
  // a lizard's wriggle; it lies propped on them to rest.
  'epaulette-shark': {
    kind: 'shark', joints: [.21, .36, .5, .65, .82], dorsalParent: 'Spine2', dorsalAt: .4,
    frequency: 0.4, wavelength: .78, tailAmplitude: .1, rootAmplitude: .014, headAmplitude: .014, envelope: 1.15, headSteady: .6,
    lobes: { upper: .06, lower: .05, upperAngle: .2, lowerAngle: .3, lag: 1 },
    dorsal: .04, pectoral: { flap: .05, pitch: .04, turn: .4, climb: .2, row: .42 }, roll: .03, bend: .95, hover: .1,
    lie: { sink: .062, fins: .08, pump: .02 },
  },
  // Its plainer cousin rests under a ledge for most of the day, and swims with the whole slender body, in slow waves.
  'brownbanded-bamboo-shark': {
    kind: 'shark', joints: [.24, .39, .53, .67, .83], dorsalParent: 'Spine2', dorsalAt: .44,
    frequency: 0.32, wavelength: .85, tailAmplitude: .11, rootAmplitude: .01, headAmplitude: .008, envelope: 1.3, headSteady: .55,
    lobes: { upper: .06, lower: .05, upperAngle: .2, lowerAngle: .3, lag: 1 },
    dorsal: .035, pectoral: { flap: .03, pitch: .03, turn: .45, climb: .25, row: .12 }, roll: .02, bend: .9, hover: .08,
    lie: { sink: .065, fins: .3, pump: .02 },
  },
  // A ray built like a shark, heavier than the giant guitarfish: slow, strong sweeps of the tail, the wide pectorals held out like wings.
  'bowmouth-guitarfish': {
    kind: 'shark', joints: [.36, .5, .62, .72, .82], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 0.28, wavelength: 1.05, tailAmplitude: .1, rootAmplitude: .003, headAmplitude: .004, envelope: 2.3,
    lobes: { upper: .1, lower: .08, upperAngle: .8, lowerAngle: .8, lag: 1 },
    dorsal: .025, pectoral: { flap: .06, pitch: .03, turn: .5, climb: .3 }, roll: .012, bend: .75,
  },
  // The biggest of the reef's groupers moves like the goliath, slower still: long rests on its pectorals, then a few heavy beats of the round tail.
  'giant-grouper': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 0.22, wavelength: 1.1, tailAmplitude: .075, rootAmplitude: .003, headAmplitude: .005, envelope: 2.4,
    lobes: { upper: .05, lower: .05, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .03, pectoral: { flap: .06, pitch: .03, turn: .4, climb: .2, row: .18 }, roll: .01, bend: .7, hover: .25,
  },
  // Curious and easy-going: it comes up to a diver on slow sweeps of its dark pectorals, the tail pushing now and then.
  'potato-cod': {
    kind: 'shark', joints: [.3, .46, .6, .71, .8], dorsalParent: 'Spine2', dorsalAt: .5,
    frequency: 0.3, wavelength: 1.1, tailAmplitude: .08, rootAmplitude: .003, headAmplitude: .005, envelope: 2.3,
    lobes: { upper: .05, lower: .05, upperAngle: 1, lowerAngle: 1, lag: 1 },
    dorsal: .03, pectoral: { flap: .07, pitch: .04, turn: .45, climb: .25, row: .22 }, roll: .012, bend: .75, hover: .28,
  },
  // One of a turning school: steadier than the great barracuda, always under way on small, even beats of the forked tail.
  'chevron-barracuda': {
    kind: 'shark', joints: [.29, .45, .59, .71, .815], dorsalParent: 'Spine2', dorsalAt: .425,
    frequency: 0.55, wavelength: 1, tailAmplitude: .08, rootAmplitude: .003, headAmplitude: .004, envelope: 2.5,
    lobes: { upper: .07, lower: .07, upperAngle: .8, lowerAngle: .8, lag: .9 },
    dorsal: .03, pectoral: { flap: .1, pitch: .06, turn: .5, climb: .25 }, roll: .012, bend: .8, hover: .35,
  },
  // The round batfish glides, its short fins and round tail beating a little faster than it seems to need.
  'circular-batfish': {
    kind: 'shark', joints: [.3, .45, .58, .7, .78], dorsalParent: 'Spine2', dorsalAt: .45,
    frequency: 0.6, wavelength: 1.1, tailAmplitude: .06, rootAmplitude: .004, headAmplitude: .008, envelope: 1.9,
    lobes: { upper: .09, lower: .09, upperAngle: 1.05, lowerAngle: 1.05, lag: 1 },
    dorsal: .05, pectoral: { flap: .08, pitch: .05, turn: .5, climb: .3, row: .25 }, roll: .035, bend: .85, hover: .5,
  },
  // The giant moray's way of life in a smoother, deeper-finned body: slow, wide loops, and heavy breaths at the mouth of its hole.
  'green-moray': {
    kind: 'moray', joints: [.13, .25, .37, .49, .6, .71, .81, .9],
    frequency: 0.38, wavelength: .66, amplitude: .085, headAmplitude: .012, envelope: 1.1, bend: .9,
    drape: .9, sway: .012, look: .28, gape: .32, breathRate: .24, curve: .035,
  },
  // A wolf eel looks out of its crevice with its great head on one side, breathing slowly; out of it, it swims in long, loose waves.
  'wolf-eel': {
    kind: 'moray', joints: [.15, .26, .38, .5, .61, .72, .82, .91],
    frequency: 0.37, wavelength: .6, amplitude: .09, headAmplitude: .008, envelope: 1, bend: .9,
    drape: .9, sway: .01, look: .34, gape: .16, breathRate: .2, curve: .03,
  },
  // A snake in the water: even waves from the neck to the flat paddle of its tail, all in one plane, never still.
  'banded-sea-krait': {
    kind: 'moray', joints: [.13, .25, .37, .49, .6, .71, .81, .9],
    frequency: 0.44, wavelength: .6, amplitude: .1, headAmplitude: .014, envelope: .55, bend: .9,
    drape: .9, sway: .012, look: .35, gape: .02, breathRate: .1, curve: .03,
  },
};

const BONES: Record<SwimRigSpec['kind'], readonly string[]> = {
  shark: SHARK_BONES, manta: MANTA_BONES, sunfish: SUNFISH_BONES, turtle: TURTLE_BONES, cetacean: DOLPHIN_BONES,
  octopus: OCTOPUS_BONES, cuttlefish: CUTTLEFISH_BONES, moray: MORAY_BONES, pinniped: PINNIPED_BONES, jelly: JELLY_BONES, stingray: STINGRAY_BONES,
};
const MEDIAN_SWIMMER: readonly string[] = [...SHARK_BONES, ...MEDIAN_BONES];
export function rigBones(model: SwimRigModel): readonly string[] {
  const spec = SWIM_RIGS[model];
  return spec.kind === 'shark' && spec.median ? MEDIAN_SWIMMER : BONES[spec.kind];
}
/** What keeps its size on a puffer blown up: the tail and the fins, each shrunk by as much as the body under it grows. */
const PUFF_KEEPS = ['TailBase', 'PectoralL', 'PectoralR', ...MEDIAN_BONES];
/** A colony of garden eels: each on one of the jellyfish rig's arms, drawn down into its burrow by shortening it from the sand up. */
const BURROWERS = Array.from({ length: JELLY_ARMS }, (_, i) => `Arm${i + 1}A`);
const JELLY_ARM_LIST = Array.from({ length: JELLY_ARMS }, (_, i) => ({ name: `${i + 1}`, angle: jellyArmAngle(i) }));
/** Bones a rig also scales (the mantles that breathe and squeeze), besides rotating them. */
export function scaledBones(model: SwimRigModel): readonly string[] {
  const spec = SWIM_RIGS[model];
  if (spec.kind === 'shark' && spec.puff) return ['Root', ...PUFF_KEEPS];
  if (spec.kind === 'shark' && spec.sail) return ['Dorsal'];
  if (spec.kind === 'jelly') return spec.burrows ? ['Bell', 'Rim', ...BURROWERS] : ['Bell', 'Rim'];
  return spec.kind === 'octopus' || spec.kind === 'cuttlefish' ? ['Mantle'] : [];
}

export type SwimDrive = {
  /** Current speed relative to the species' cruising speed (1 = cruising). */
  effort: number;
  /** Heading change in rad/s; positive turns toward the animal's left (+X). */
  turn: number;
  /** Path curvature in 1/body lengths, positive toward the left. */
  curvature: number;
  /** Climb from -1 (descending) to 1 (climbing). */
  climb: number;
  /** 0 to 1: how far the body is out of the water, as in a dolphin's leap; the stroke stills (0 unless set). */
  air?: number;
  /** Reef animals (0 to 1): settled and resting (the moray in its den), jetting, and on the seabed rather than swimming (1 unless set). */
  rest?: number; jet?: number; ground?: number;
  /** A sailfish's sail, 0 (folded into its groove) to 1 (fully raised); its rig's cruising setting unless set. */
  sail?: number;
  /**
   * How hard it is speeding up (+) or easing off (-) toward the pace it aims for, a share of its cruise (-1..2; 0 unless set): speeding
   * up, its strokes kick harder; easing off (below -.15) it coasts, its tail straightening while it glides on.
   */
  thrust?: number;
  /** The turn it is setting itself to make (rad, positive to its left; 0 unless set): its head leads into it and the inside fin dips first. */
  intent?: number;
  /** A glance aside with its head alone, as far as the head would lead into that much intent (rad; 0 unless set): body and fins go on. */
  look?: number;
  /** How fast it goes (body lengths a second): how long a bend takes to run from its head down to its tail (a gentle default unless set). */
  speed?: number;
  /** 0 to 1: feeding (a manta's feeding circle): its cephalic lobes unfurl into a funnel (0 unless set). */
  feed?: number;
  /** Special moves (0 unless set; each eased in at MOVE_EASE, so a sudden change never snaps a bone). */
  /** A whale's arch, 0 to 1: its tail stock curls up and the flukes lift (diving flukes-up), the stroke all but stilled. */
  arch?: number;
  /** A whale's pectoral slap, -1 to 1: the left flipper raised for positive values, the right for negative, as high as the size. */
  pec?: number;
  /** A whale's fluke slap, -1 (down) to 1 (up): the tail stock swung through it in place of the stroke. */
  lobtail?: number;
  /** A shark's tail-whip, 0 to 1: the tail and its upper lobe swung up and forward over its back (a thresher), the stroke stilled. */
  whip?: number;
  /** What its body does over its stroke in a special move (gestures.ts), each part eased (nothing unless set). */
  gesture?: Readonly<Gesture>;
};
export const CRUISE: SwimDrive = { effort: 1, turn: 0, curvature: 0, climb: 0 };

const TAU = Math.PI * 2;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Deterministic 0..1 value per integer, so every turtle's bouts vary without randomness. */
const variation = (n: number) => { const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
/** `current` eased toward `target` at `rate` (1/s) over `dt`; once within a millionth of it, at it (no exponential for an input at rest). */
const ease = (current: number, target: number, rate: number, dt: number) => (Math.abs(target - current) < 1e-6 ? target : current + (target - current) * (1 - Math.exp(-rate * dt)));
const smooth = (edge0: number, edge1: number, x: number) => { const t = clamp((x - edge0) / (edge1 - edge0), 0, 1); return t * t * (3 - 2 * t); };

/** The fastest any tail, fluke or wing beats (Hz): a beat a frame pair at 30 fps' worth of room, so a quick fish never strobes. */
export const MAX_BEAT = 4;
/** The fastest pace a rig follows (a share of its cruise): a barracuda's dash and then some. */
const PACE_MAX = 3.5;
/**
 * Tail beats and wing strokes per second at a pace (speed as a share of cruise): quicker with speed, so a dash beats hard and covers about
 * the same distance a beat as cruising does, slower (but never still) as it eases off, from .4 of the cruising rate to 2.6 times it, and
 * never past MAX_BEAT.
 */
export function strokeFrequency(spec: SwimRigSpec, pace: number) {
  const f = spec.frequency;
  return clamp(f * (.35 + .65 * pace), .4 * f, Math.min(2.6 * f, MAX_BEAT));
}

/**
 * How a bend travels down the body (`createSwimRig`, step only): each joint's share of the path's curvature is the head's from a moment
 * earlier, LEAD seconds a body length of the joint's distance behind the root at a speed of one body length a second (so the tail of a
 * slow swimmer lags more), never more than LEAD_MOST. Kept in a ring of RING samples, RING_STEP apart; a gap in the steps longer than
 * GAP starts it afresh.
 */
const LEAD = .14, LEAD_MOST = .55, RING = 32, RING_STEP = 1 / 40, GAP = .5;
/**
 * The path's curvature as the body takes it up: through two eases in a row, each at this rate (1/s), so the bend (and the head that
 * follows it) never changes speed in a jolt, whether the motion steps at 60, 30 or 20 Hz or a turn meets the curvature's limit. About
 * a sixth of a second behind the path in all; the head's own lead into a turn comes from the intent, and is not held back.
 */
const CURVE_EASE = 16;
/**
 * The tail's bend follows on a spring (Hz, damping ratio) that keeps up with the turn and swings on past where the bend stops, `whip`
 * times as far along the body as toward its tip: a little deeper into a turn as it starts, and once past straight as it ends.
 */
const TAIL_SPRING = { frequency: 1.2, damping: .5, whip: 1.5 };
/** The speed (body lengths a second) a bend travels at when nothing says how fast it swims. */
const SPEED_DEFAULT = .2;
/** The head's own lead into the turn it is setting up (rad per rad of intent), and the pectorals' (rad/s of turn per rad of intent). */
const HEAD_LEAD = .35, FIN_LEAD = .25;
/**
 * The turn its fins answer (rad/s): the larger of the turn it is making and FIN_LEAD of the one it is setting itself to make, so the
 * inside fin dips before the turn comes; where the two disagree (it still turns one way, already wanting the other: an S-turn) their
 * sum, so the fins pass smoothly from one side to the other, never both flipping at once.
 */
const leading = (s: { turn: number; intent: number }) => {
  const ahead = FIN_LEAD * s.intent;
  return ahead * s.turn < 0 ? s.turn + ahead : Math.abs(ahead) > Math.abs(s.turn) ? ahead : s.turn;
};
/** `x` held within ±`most` by a soft limit (the same as `x` while small, never a corner as it reaches the limit). */
const soft = (x: number, most: number) => most * Math.tanh(x / most);
/**
 * The most a head turns against the body behind it (rad, a soft limit), however hard the turn or its lead into one: about 5°, so a turn
 * reads as the whole body's curve, never a kink at the neck. A deliberate look about (a hammerhead's scan, a resting animal's glances)
 * is its own, on top.
 */
const HEAD_KINK = 5 * Math.PI / 180;
/** A head's yaw `head` held within HEAD_KINK of `body`'s, the yaw of the bone behind it (0: the body itself), softly. */
const neck = (head: number, body = 0) => body + soft(head - body, HEAD_KINK);
/**
 * A coast (easing off: thrust below -.15, fully at -.5) leaves this share of the stroke. A fish kicks harder speeding up, KICK of its
 * stroke more per unit of thrust up to KICK_MOST (a burst: 1.6 times its stroke at most, which every body's hull holds, verify-marine);
 * a whale or a ray powers up through its pace alone.
 */
const COAST_HOLD = .22, KICK = .6;
/** How fast the special moves' inputs (`arch`, `pec`, `lobtail`, `whip`) ease toward what they are driven at (1/s). */
const MOVE_EASE = 6;
/** A whale's arch (rad at 1) on RearBody, TailBase and Tail; its fluke slap's (rad at ±1) on TailBase and Tail; how high a flipper rises. */
const ARCH = [0, 0, .25, .4, .35], LOBTAIL = [0, 0, 0, .4, .4], PEC_RAISE = 1.4;
/** A shark's tail-whip (rad at 1) on TailBase and Tail, and on its upper lobe. */
const WHIP = [0, 0, 0, .5, .7], WHIP_LOBE = .8;
export const KICK_MOST = 1;

/**
 * One swimmer's rig state. `rotation` holds Z·X·Y Euler angles (x, y, z per
 * bone, in `bones` order); `offset` is the root bone's translation from rest.
 */
export function createSwimRig(model: SwimRigModel, phase = 0, tempo = 1) {
  const spec = SWIM_RIGS[model];
  const bones = rigBones(model);
  const rotation = new Float32Array(bones.length * 3);
  const offset = { x: 0, y: 0, z: 0 };
  const scaled = scaledBones(model).map((bone) => bones.indexOf(bone));
  const scale = new Float32Array(bones.length * 3).fill(1);
  // The spine's joints (from the snout, 0, to the tail tip, 1) a bend travels down: a shark's, a cetacean's and a moray's to the tip, a
  // pinniped's bones; none for the others.
  const along = 'joints' in spec ? Float32Array.from(spec.kind === 'pinniped' ? spec.joints : [...spec.joints, 1]) : new Float32Array(0);
  const state: RigState = {
    phase: ((phase % TAU) + TAU) % TAU, effort: 1, turn: 0, curvature: 0, climb: 0, air: 0,
    // Turtles only: how actively the flippers stroke (0 = gliding), strokes left in this bout, glide time left.
    activity: 1, strokes: 0, glide: 0, bouts: Math.floor(phase * 7),
    // Reef animals only: resting, jetting, on the seabed, and their breathing's own phase.
    rest: 0, jet: 0, ground: 1, breath: ((phase * 1.7) % TAU + TAU) % TAU,
    // Sailfish only: how far the sail stands.
    sail: spec.kind === 'shark' && spec.sail ? spec.sail.cruise : 1,
    // The pace it follows (speed as a share of cruise, past the stroke's own range), a kick and a coast, how much of its stroke a held
    // animal keeps (1 swimming), and the turn it sets itself to make.
    pace: 1, kick: 0, coast: 0, held: 1, intent: 0, look: 0,
    // The path's curvature on its way to `curvature` (the first of its two eases).
    curveIn: 0, beats: phase * 1.7,
    // A manta's lobes unfurled (0 rolled), a hammerhead's head scan, and a clock that runs on through glides (a bout ray's tail wave).
    unfurl: 0, scan: ((phase * .6) % TAU + TAU) % TAU, drift: ((phase % TAU) + TAU) % TAU,
    // The path's curvature at each joint in `along` as its bend reaches it, and the tail's spring (its bend and how fast that changes).
    curve: new Float32Array(along.length), bend: new Float32Array(along.length), tip: 0, tail: 0, tailRate: 0,
    // The special moves' inputs, eased.
    arch: 0, pec: 0, lobtail: 0, whip: 0,
    // Its gesture, eased, whether any of it shows, and the phase of its shivers.
    gesture: noGesture(), gesturing: false, shake: 0,
  };
  if (spec.kind === 'turtle' || spec.kind === 'pinniped' || (spec.kind === 'manta' && spec.bout)) state.strokes = spec.bout![0];
  // The head's curvature over the last RING samples (`ringAt` the newest, `ringClock` seconds old), its curvature at the last step,
  // and whether it starts afresh.
  const ring = new Float32Array(along.length ? RING : 0);
  let ringAt = 0, ringClock = 0, lastCurve = 0, fresh = true;
  /** The head's curvature `delay` seconds ago, between two samples (or between now and the newest sample). */
  const past = (delay: number) => {
    if (delay < ringClock) return state.curvature + (ring[ringAt] - state.curvature) * (delay / ringClock);
    const back = Math.max(0, delay - ringClock) / RING_STEP, whole = Math.min(RING - 2, Math.floor(back)), part = Math.min(1, back - whole);
    const a = ring[(ringAt - whole + RING) % RING], b = ring[(ringAt - whole - 1 + RING) % RING];
    return a + (b - a) * part;
  };
  const slot = Object.fromEntries(bones.map((bone, index) => [bone, index * 3])) as Record<string, number>;
  const set = (bone: string, x: number, y: number, z: number) => {
    const i = slot[bone];
    rotation[i] = x; rotation[i + 1] = y; rotation[i + 2] = z;
  };
  const setScale = (bone: string, x: number, y: number, z: number) => {
    const i = slot[bone];
    scale[i] = x; scale[i + 1] = y; scale[i + 2] = z;
  };
  const pose = () => {
    if (spec.kind === 'shark') poseShark(spec, state, set, offset, setScale);
    else if (spec.kind === 'manta') poseManta(spec, state, set, offset);
    else if (spec.kind === 'stingray') poseStingray(spec, state, set, offset);
    else if (spec.kind === 'sunfish') poseSunfish(spec, state, set, offset);
    else if (spec.kind === 'cetacean') poseCetacean(spec, state, set, offset);
    else if (spec.kind === 'octopus') poseOctopus(spec, state, set, offset, setScale);
    else if (spec.kind === 'cuttlefish') poseCuttlefish(spec, state, set, offset, setScale);
    else if (spec.kind === 'moray') poseMoray(spec, state, set, offset);
    else if (spec.kind === 'pinniped') posePinniped(spec, state, set, offset);
    else if (spec.kind === 'jelly') poseJelly(spec, state, set, offset, setScale);
    else poseTurtle(spec, state, set, offset);
    if (state.gesturing) gesture();
  };
  /** The gesture over the stroke: the stroke stilled as far as it says, then its turns on top; a puffer's body grown, its fins and tail not. */
  const add = (bone: string, x: number, y: number, z: number) => {
    const i = slot[bone];
    rotation[i] += x; rotation[i + 1] += y; rotation[i + 2] += z;
  };
  const gesture = () => {
    const g = state.gesture, keep = 1 - g.still;
    if (g.still) { for (let i = 0; i < rotation.length; i++) rotation[i] *= keep; offset.x *= keep; offset.y *= keep; }
    addGesture(spec.kind, g, state.shake, add, spec.kind === 'octopus' ? OCTOPUS_ARMS : spec.kind === 'jelly' && !spec.burrows ? JELLY_ARM_LIST : []);
    // (one after another, quick as they are: a wave across the colony)
    if (spec.kind === 'jelly' && spec.burrows) BURROWERS.forEach((bone, i) => setScale(bone, 1, 1 - .97 * smooth(0, 1, 1.5 * g.hunch - .07 * i), 1));
    if (spec.kind === 'shark' && spec.puff) {
      const wide = 1 + spec.puff.wide * g.puff, high = 1 + spec.puff.high * g.puff;
      setScale('Root', wide, high, 1);
      for (const bone of PUFF_KEEPS) setScale(bone, 1 / wide, 1 / high, 1);
    }
  };
  // A slow phase of its own: reef animals breathe on it, a sea lion or a turtle looks about, a jellyfish turns.
  const breathRate = 'breathRate' in spec ? spec.breathRate : spec.kind === 'pinniped' || spec.kind === 'turtle' ? spec.lookRate : spec.kind === 'jelly' ? spec.spin / TAU : 0;
  const bouts = spec.kind === 'turtle' || spec.kind === 'pinniped' || (spec.kind === 'manta' && !!spec.bout);
  const spring = TAU * TAIL_SPRING.frequency, root = along.length ? along[0] : 0, span = along.length ? along[along.length - 1] - root : 1;
  pose();
  return {
    model, spec, bones, rotation, offset,
    /** Per-bone scale (x, y, z per bone, in `bones` order); only the bones in `scaled` (indices) ever change from 1. */
    scale, scaled,
    get phase() { return state.phase; },
    /** The pace its strokes follow (a share of its cruise), eased toward what it is driven at. */
    get pace() { return state.pace; },
    /** Advance by `dt` seconds. Inputs are eased so sudden changes never snap the pose. */
    step(dt: number, drive: SwimDrive) {
      if (dt <= 0) return;
      if (dt > GAP) fresh = true;
      // Speeding up it answers at once; easing off it lets the pace go gently.
      const pace = clamp(drive.effort, 0, PACE_MAX);
      state.pace = ease(state.pace, pace, pace > state.pace ? 6 : 1.5, dt);
      state.effort = clamp(state.pace, .25, 1.6);
      // Held in place (well under half its cruise), its stroke all but stops; it comes back as it swims on.
      state.held = ease(state.held, .12 + .88 * smooth(.08, .55, pace), 3, dt);
      const thrust = clamp(drive.thrust ?? 0, -1, 2);
      state.kick = ease(state.kick, Math.max(0, thrust), thrust > state.kick ? 6 : 3, dt);
      const coast = clamp((-thrust - .15) / .35, 0, 1);
      state.coast = ease(state.coast, coast, coast > state.coast ? 4 : 1.2, dt);
      state.intent = ease(state.intent, clamp(drive.intent ?? 0, -.8, .8), 4, dt);
      state.look = ease(state.look, clamp(drive.look ?? 0, -.8, .8), 4, dt);
      state.turn = ease(state.turn, clamp(drive.turn, -1.2, 1.2), 5, dt);
      // (the path's curvature taken up through two eases, so the bend changes smoothly: CURVE_EASE; at once after a gap)
      const curve = clamp(drive.curvature, -1.5, 1.5);
      if (fresh) state.curveIn = state.curvature = curve;
      else {
        const k = 1 - Math.exp(-CURVE_EASE * dt);
        state.curveIn += (curve - state.curveIn) * k;
        state.curvature += (state.curveIn - state.curvature) * k;
      }
      state.climb = ease(state.climb, clamp(drive.climb, -1, 1), 1.4, dt);
      state.air = ease(state.air, clamp(drive.air ?? 0, 0, 1), 6, dt);
      // A jet comes on fast and fades as the glide slows; settling and getting up are gentle.
      const jet = clamp(drive.jet ?? 0, 0, 1);
      state.jet = ease(state.jet, jet, jet > state.jet ? 9 : 2.4, dt);
      state.rest = ease(state.rest, clamp(drive.rest ?? 0, 0, 1), 1.6, dt);
      state.ground = ease(state.ground, clamp(drive.ground ?? 1, 0, 1), 3, dt);
      state.arch = ease(state.arch, clamp(drive.arch ?? 0, 0, 1), MOVE_EASE, dt);
      state.pec = ease(state.pec, clamp(drive.pec ?? 0, -1, 1), MOVE_EASE, dt);
      state.lobtail = ease(state.lobtail, clamp(drive.lobtail ?? 0, -1, 1), MOVE_EASE, dt);
      state.whip = ease(state.whip, clamp(drive.whip ?? 0, 0, 1), MOVE_EASE, dt);
      if (drive.gesture || state.gesturing) {
        state.gesturing = false;
        for (const key of GESTURES) {
          const to = drive.gesture?.[key] ?? 0, now = state.gesture[key] = ease(state.gesture[key], to, GESTURE_EASE, dt);
          if (now !== 0 || to !== 0) state.gesturing = true;
        }
        state.shake = (state.shake + TAU * SHIVER_RATE * dt) % TAU;
        if (!state.gesturing) scale.fill(1);
      }
      // A sail folds quickly for a burst and rises more slowly.
      if (spec.kind === 'shark' && spec.sail) {
        const sail = clamp(drive.sail ?? spec.sail.cruise, 0, 1);
        state.sail = ease(state.sail, sail, spec.sail.snap ?? (sail < state.sail ? 3.5 : 1.8), dt);
      }
      // A manta's lobes unfurl as it slows, turns or feeds, and roll up again as it cruises on.
      if (spec.kind === 'manta' && spec.cephalic > 0) state.unfurl = ease(state.unfurl, unfurled(pace, drive), 1.2, dt);
      state.breath = (state.breath + TAU * breathRate * dt) % TAU;
      // (each animal at a tempo of its own, so the members of a group drift in and out of step)
      const beat = Math.min(MAX_BEAT, tempo * strokeFrequency(spec, state.pace));
      state.drift = (state.drift + TAU * .8 * beat * dt) % TAU;
      state.scan = (state.scan + Math.PI * beat * dt) % TAU;
      if (bouts) stepBouts(spec as TurtleRig | PinnipedRig | MantaRig, state, dt, tempo);
      else { state.phase = (state.phase + TAU * beat * dt) % TAU; state.beats += beat * dt; }
      if (along.length) {
        // The head's curvature into the ring (filled with it after a gap), each sample as it was at its own moment (between this step's
        // and the last), then each joint's from as long ago as its bend takes to reach it.
        if (fresh) { ring.fill(state.curvature); ringClock = 0; lastCurve = state.curvature; state.tip = state.tail = state.curvature; state.tailRate = 0; fresh = false; }
        ringClock += dt;
        while (ringClock >= RING_STEP) {
          ringClock -= RING_STEP; ringAt = (ringAt + 1) % RING;
          ring[ringAt] = state.curvature + (lastCurve - state.curvature) * Math.min(1, ringClock / dt);
        }
        lastCurve = state.curvature;
        const lag = LEAD / Math.max(drive.speed ?? SPEED_DEFAULT, .05), tip = past(Math.min(LEAD_MOST, lag * span));
        // The tail's spring chases the bend reaching the tip, and how fast that changes (so it keeps up through a turn and swings on past
        // where the bend stops: past straight as a turn ends), in steps of at most a 60th of a second, so it holds at any frame rate.
        const tipRate = (tip - state.tip) / dt;
        state.tip = tip;
        for (let left = dt; left > 1e-6;) {
          const h = Math.min(left, 1 / 60);
          state.tailRate += (spring * spring * (tip - state.tail) + 2 * TAIL_SPRING.damping * spring * (tipRate - state.tailRate)) * h;
          state.tail += state.tailRate * h;
          left -= h;
        }
        for (let j = 0; j < along.length; j++) {
          const u = Math.max(0, along[j] - root) / span;
          state.curve[j] = past(Math.min(LEAD_MOST, lag * span * u)) + TAIL_SPRING.whip * u * (state.tail - tip);
        }
        bendAlong(along, state);
      }
      pose();
    },
    /** Pose at an exact cycle phase with steady inputs; used to bake seamless loops. */
    sample(at: number, drive: SwimDrive = CRUISE) {
      state.phase = ((at % TAU) + TAU) % TAU;
      state.effort = clamp(drive.effort, .25, 1.6);
      state.pace = drive.effort;
      state.turn = drive.turn; state.curvature = state.curveIn = drive.curvature; state.climb = drive.climb; state.air = drive.air ?? 0;
      state.rest = drive.rest ?? 0; state.jet = drive.jet ?? 0; state.ground = drive.ground ?? 1;
      state.arch = clamp(drive.arch ?? 0, 0, 1); state.pec = clamp(drive.pec ?? 0, -1, 1);
      state.lobtail = clamp(drive.lobtail ?? 0, -1, 1); state.whip = clamp(drive.whip ?? 0, 0, 1);
      state.gesturing = !!drive.gesture;
      if (drive.gesture) Object.assign(state.gesture, drive.gesture);
      if (spec.kind === 'shark' && spec.sail) state.sail = clamp(drive.sail ?? spec.sail.cruise, 0, 1);
      // Steady: nothing held back or lagging (the same bend all along the body), a steady kick or coast, the lobes as the pace has them.
      const thrust = clamp(drive.thrust ?? 0, -1, 2);
      state.held = 1; state.kick = Math.max(0, thrust); state.coast = clamp((-thrust - .15) / .35, 0, 1);
      state.intent = clamp(drive.intent ?? 0, -.8, .8); state.look = clamp(drive.look ?? 0, -.8, .8);
      state.unfurl = spec.kind === 'manta' && spec.cephalic > 0 ? unfurled(drive.effort, drive) : 0;
      state.curve.fill(drive.curvature); state.tip = state.tail = drive.curvature; state.tailRate = 0; fresh = true;
      bendAlong(along, state);
      // One breath (and one head scan) per stroke while baking, so the loop stays seamless (and no turning for a jellyfish).
      state.breath = spec.kind === 'jelly' ? 0 : state.phase;
      state.scan = state.drift = state.phase; state.beats = 0;
      state.activity = 1;
      pose();
    },
    /** Let the bend start afresh down the body at the next step (it was not stepped for a while: off screen, or covered). */
    reset() { fresh = true; },
  };
}
export type SwimRig = ReturnType<typeof createSwimRig>;

/**
 * The close-up's showreel (/inspect): one animal swimming in place through SHOWREEL_SECONDS of what it does in the island, then round
 * again, seamlessly: a cruise, a left turn with its bend, a burst and the coast after it, a glance either way, a right turn, and a gentle
 * climb as it turns back to where it began. Each beat is a smooth swell (sin²) over its seconds, so the turn rate's integral (the yaw
 * the close-up turns it by, rad from its resting yaw, positive to its left) is exact; it stays within SHOWREEL_YAW either way and is back
 * at 0 as the reel loops. `ahead` is the turn it will be making half a second on (rad/s), as an animal sets itself to turn (the close-up
 * makes its intent of it); `glance` is a look either way with its head alone (rad), its body going straight on.
 */
export const SHOWREEL_SECONDS = 28, SHOWREEL_YAW = .6;
export type ShowreelBeat = { pace: number; turn: number; ahead: number; glance: number; thrust: number; climb: number; yaw: number };
const REEL = {
  // (the turns' areas: +.3, -.85 and +.55 rad, so it spends its time three-quarters on or broadside, never turned to face the camera)
  left: { from: 3, to: 7, rate: .15 }, right: { from: 16.5, to: 22.5, rate: -.85 / 3 }, back: { from: 23, to: 28, rate: .55 / 2.5 },
  burst: { from: 8, to: 9.2 }, coast: { from: 9.2, to: 12.6 }, glance: { from: 13, to: 16 }, climb: { from: 22.5, to: 27.5 },
};
/** A swell from 0 up to 1 and back over [from, to] (sin²), and its integral from `from` up to `t` (seconds). */
const swell = (t: number, from: number, to: number) => (t <= from || t >= to ? 0 : Math.sin(Math.PI * (t - from) / (to - from)) ** 2);
const swellArea = (t: number, from: number, to: number) => {
  const span = to - from, u = clamp((t - from) / span, 0, 1);
  return span * (u / 2 - Math.sin(TAU * u) / (2 * TAU));
};
const turnAt = (t: number) => REEL.left.rate * swell(t, REEL.left.from, REEL.left.to) + REEL.right.rate * swell(t, REEL.right.from, REEL.right.to)
  + REEL.back.rate * swell(t, REEL.back.from, REEL.back.to);
/** The showreel's beat at `t` seconds (looping every SHOWREEL_SECONDS), written into `out`. Deterministic: a function of `t` alone. */
export function showreel(t: number, out: ShowreelBeat = { pace: 1, turn: 0, ahead: 0, glance: 0, thrust: 0, climb: 0, yaw: 0 }): ShowreelBeat {
  const at = ((t % SHOWREEL_SECONDS) + SHOWREEL_SECONDS) % SHOWREEL_SECONDS;
  const { burst, coast, glance, climb, left, right, back } = REEL;
  out.turn = turnAt(at);
  out.yaw = left.rate * swellArea(at, left.from, left.to) + right.rate * swellArea(at, right.from, right.to) + back.rate * swellArea(at, back.from, back.to);
  // It sets itself into each turn half a second ahead, and glances left, then right.
  out.ahead = turnAt((at + .5) % SHOWREEL_SECONDS);
  out.glance = .6 * (swell(at, glance.from, glance.from + 1.5) - swell(at, glance.from + 1.5, glance.to));
  // The burst kicks it up to 2.4 times its cruise; it coasts down to .8 of it after, and eases back.
  const rise = swell(at, burst.from, burst.to + 2.4);
  out.pace = 1 + 1.4 * rise - .2 * swell(at, coast.from + 1, coast.to + 1.5);
  out.thrust = 1.6 * swell(at, burst.from, burst.to) - .8 * swell(at, coast.from, coast.to);
  out.climb = .5 * swell(at, climb.from, climb.to);
  return out;
}
/** How far a manta's cephalic lobes unfurl (0 rolled up, 1 open): as it slows below .75 of its cruise, turns, or feeds. */
const unfurled = (pace: number, drive: SwimDrive) => Math.max(smooth(.75, .5, pace), smooth(.08, .25, Math.abs(drive.turn)), clamp(drive.feed ?? 0, 0, 1));
/**
 * The body's sideways bend at each joint in `along` (`bend`, units for a bend of 1), from the curvature reaching each joint (`curve`):
 * bent joint by joint from the root back, so a bend that has not yet reached the tail leaves it straight behind the bend rather than
 * kinked. A curvature the same all along gives `curve·(x - root)²`, the C-bend of a steady turn.
 */
function bendAlong(along: Float32Array, s: { curve: Float32Array; bend: Float32Array }) {
  let slope = 0;
  s.bend[0] = 0;
  for (let j = 0; j + 1 < along.length; j++) {
    const dx = along[j + 1] - along[j], k0 = 2 * s.curve[j], k1 = 2 * s.curve[j + 1];
    s.bend[j + 1] = s.bend[j] + slope * dx + (2 * k0 + k1) / 6 * dx * dx;
    slope += (k0 + k1) / 2 * dx;
  }
}

type RigState = {
  phase: number; effort: number; turn: number; curvature: number; climb: number; air: number;
  activity: number; strokes: number; glide: number; bouts: number;
  rest: number; jet: number; ground: number; breath: number;
  sail: number;
  pace: number; kick: number; coast: number; held: number; intent: number; look: number; curveIn: number;
  unfurl: number; scan: number; drift: number;
  beats: number;
  curve: Float32Array; bend: Float32Array; tip: number; tail: number; tailRate: number;
  arch: number; pec: number; lobtail: number; whip: number;
  gesture: Gesture; gesturing: boolean; shake: number;
};
type SetBone = (bone: string, x: number, y: number, z: number) => void;

/**
 * Z·X·Y Euler angles for a bone whose segment points `theta` (rad from +Z toward +X) in its parent's
 * frame: swung `beta` sideways about the vertical and tipped `alpha` down about the horizontal axis
 * across it (R = Ry(theta + beta)·Rx(alpha)·Ry(-theta)), in closed form so arms bend about their own
 * axes, whichever way they point.
 */
function armRotation(set: SetBone, bone: string, theta: number, beta: number, alpha: number) {
  const c1 = Math.cos(theta + beta), s1 = Math.sin(theta + beta), c2 = Math.cos(theta), s2 = -Math.sin(theta);
  const ca = Math.cos(alpha), sa = Math.sin(alpha);
  set(bone, Math.asin(clamp(c1 * sa, -1, 1)), Math.atan2(s1 * c2 + c1 * ca * s2, c1 * ca * c2 - s1 * s2), Math.atan2(-s1 * sa, ca));
}
/** Z·X·Y Euler angles for a roll of `alpha` about the horizontal hinge line along `psi` (rad from +Z toward +X): R = Ry(psi)·Rz(alpha)·Ry(-psi). */
function hingeRotation(set: SetBone, bone: string, psi: number, alpha: number) {
  const c = Math.cos(psi), s = Math.sin(psi), ca = Math.cos(alpha), sa = Math.sin(alpha);
  set(bone, Math.asin(clamp(s * sa, -1, 1)), Math.atan2(-s * c * (1 - ca), s * s * ca + c * c), Math.atan2(c * sa, ca));
}

/** The spine's bones from the root back, each from one joint to the next (sharks, cetaceans and pinnipeds). */
const SPINE_BONES = ['Spine1', 'Spine2', 'RearBody', 'TailBase', 'Tail'] as const;
/**
 * How much of its stroke a swimmer keeps (cruising 1): less held in place or coasting, more on a fish's kick (`kicks`). Steady in a baked
 * loop (`sample`), which holds nothing back.
 */
const drivePower = (s: RigState, kicks = false) => s.held * (1 - (1 - COAST_HOLD) * s.coast) * (kicks ? 1 + KICK * Math.min(KICK_MOST, s.kick) : 1);

/**
 * A traveling wave runs down the body midline; the amplitude envelope grows
 * toward the tail so the head stays steady. Each spine bone takes the change in
 * midline angle across its segment, so the caudal fin lags the peduncle the way
 * a real tail stroke does. Turning adds a C-shaped bend toward the inside, the
 * head first; speeding up the stroke kicks harder, easing off it coasts.
 */
function poseShark(spec: SharkRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }, setScale: SetBone) {
  const joints = spec.joints, root = joints[0];
  const k = TAU / spec.wavelength;
  // A hovering fish all but stops its tail below half its cruising pace.
  const still = spec.hover === undefined ? 1 : 1 - (1 - spec.hover) * clamp((.65 - s.effort) / .35, 0, 1) ** 1.5;
  // (a tail-whip stills the stroke)
  const power = (.7 + .3 * s.effort) * still * drivePower(s, true) * (1 - .9 * s.whip);
  // (one that swims with its fins keeps its body and tail stiff until it is in a hurry)
  const median = spec.median, idle = spec.idle ?? 1, strength = power * (idle + (1 - idle) * smooth(1.6, 2.4, s.pace));
  // Turning bends the body into a C, each joint as the bend reaches it (`curve`: from the head back), the head first.
  const bendAt = .5 * spec.bend;
  const envelope = (x: number) => x >= root
    ? spec.rootAmplitude + (spec.tailAmplitude - spec.rootAmplitude) * ((x - root) / (1 - root)) ** spec.envelope
    : spec.rootAmplitude + (spec.headAmplitude - spec.rootAmplitude) * ((root - x) / root) ** 2;
  const sway = (x: number) => envelope(x) * strength * Math.sin(s.phase - k * (x - root));
  const lateral = (j: number) => sway(j < 5 ? joints[j] : 1) + bendAt * s.bend[j];

  // The whole body sways slightly with the root; the head only yaws a little against it (less still
  // for a steady-headed species), but leads into turns, and into the turn it is about to make; a
  // hammerhead sweeps its head from side to side as it swims.
  // Lying down: below a walking pace it settles on the sand, the pectorals flat, the gills pumping.
  const down = spec.lie ? clamp((.65 - s.effort) / .4, 0, 1) : 0, lying = down * down * (3 - 2 * down);
  offset.x = lateral(0);
  offset.y = spec.lie ? -spec.lie.sink * lying : 0;
  offset.z = 0;
  set('Root', 0, 0, spec.roll * strength * Math.sin(s.phase - k * (.75 - root)));
  const scan = spec.scan ? spec.scan * (.6 + .4 * still) * Math.sin(s.scan) : 0;
  const head = Math.atan2((spec.headSteady ?? 1) * (sway(0) - sway(root)) + bendAt * s.curvature * root * root, root) + HEAD_LEAD * (s.intent + s.look);
  let previous = 0;
  for (let i = 0; i < 5; i++) {
    const angle = -Math.atan2(lateral(i + 1) - lateral(i), (i < 4 ? joints[i + 1] : 1) - joints[i]);
    if (i === 0) set('Head', spec.lie ? spec.lie.pump * lying * Math.sin(4 * s.phase) : 0, neck(head, angle) + scan, 0);
    // (a tail-whip swings the tail up and forward over its back)
    set(SPINE_BONES[i], s.whip ? WHIP[i] * s.whip : 0, angle - previous, 0);
    previous = angle;
  }

  // Lobes trail the stroke: positive flex swings a lobe tip toward the right (-X).
  const tailPhase = s.phase - k * (1 - root);
  const upper = spec.lobes.upper * strength * Math.cos((spec.lobes.rate ?? 1) * tailPhase - spec.lobes.lag);
  const lower = spec.lobes.lower * strength * Math.cos(tailPhase - spec.lobes.lag);
  set('TailUpper', s.whip ? WHIP_LOBE * s.whip : 0, upper * Math.cos(spec.lobes.upperAngle), upper * Math.sin(spec.lobes.upperAngle));
  set('TailLower', 0, lower * Math.cos(spec.lobes.lowerAngle), -lower * Math.sin(spec.lobes.lowerAngle));
  set('Dorsal', 0, 0, spec.dorsal * strength * Math.cos(s.phase - k * (spec.dorsalAt - root) - .6));
  if (median) {
    // Up, a positive roll swings the dorsal's edge toward -X; the anal's points down, so the opposite sign swings it to the same side.
    const beat = (median.rate ?? 1) * s.phase, sweep = median.sweep * (.55 + .45 * s.effort) * (.35 + .65 * drivePower(s));
    for (let i = 0; i < 3; i++) {
      set(MEDIAN_BONES[i], 0, 0, sweep * (.8 + .1 * i) * Math.sin(beat - i * median.lag));
      set(MEDIAN_BONES[i + 3], 0, 0, -sweep * (.8 + .1 * i) * Math.sin(beat - median.anal - i * median.lag));
    }
  }
  // A sail folds down onto the back: its height shrinks toward the fold (its length stays).
  if (spec.sail) setScale('Dorsal', 1, spec.sail.folded + (1 - spec.sail.folded) * s.sail, 1);

  // Pectorals: a slight rhythmic trim, the inside fin dips in a turn, both pitch up to climb. A
  // hovering fish sculls them harder to hold its place.
  const trim = spec.pectoral.flap * (1 + 1.5 * (1 - still)) * Math.sin(s.phase + 1.3);
  const lift = spec.pectoral.pitch * Math.sin(s.phase + 2.2) - spec.pectoral.climb * s.climb;
  // (the inside fin dips as it sets itself to turn, before the turn comes)
  const turn = spec.pectoral.turn * leading(s);
  // Rowing: each fin sweeps back broadside and returns feathered, the right half a stroke behind the
  // left (mirrored, so the same yaw on both fins puts them in opposite phases).
  const row = (spec.pectoral.row ?? 0) * (1 + .6 * (1 - still));
  const sweep = row * Math.sin(s.phase + .4);
  const feather = .45 * row * Math.cos(s.phase + .4);
  const flat = spec.lie ? spec.lie.fins * lying : 0;
  set('PectoralL', lift + feather, sweep, trim - Math.max(0, turn) + .4 * Math.max(0, -turn) + flat);
  // (`together`: both back at once, the mirror of the left's)
  const other = spec.pectoral.together ? -1 : 1;
  set('PectoralR', lift - other * feather, other * sweep, -(trim - Math.max(0, -turn) + .4 * Math.max(0, turn)) - flat);
}

/**
 * A stingray holds its body still and runs waves round the edge of its disc, from its snout back to its tail, the two sides mirrored; in a
 * turn the outer edge works harder. Easing off, the waves shrink and it glides, its edge a little raised.
 */
const RIM_L = STINGRAY_BONES.slice(2, 2 + RIM), RIM_R = STINGRAY_BONES.slice(2 + RIM, 2 + 2 * RIM);
function poseStingray(spec: StingrayRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }) {
  const effort = clamp(s.effort, .25, 1.6), glide = Math.max(clamp((.8 - effort) / .5, 0, 1) * .6, s.coast);
  const power = (.45 + .55 * effort) * (1 + spec.climbGain * s.climb) * (1 - .75 * glide) * drivePower(s, true);
  const asymmetry = clamp(spec.turnAsymmetry * s.turn, -.45, .45), lag = TAU * spec.waves / RIM;
  for (let i = 0; i < RIM; i++) {
    const wave = spec.amplitude[i] * power * Math.sin(s.phase - i * lag), hold = .05 * glide;
    set(RIM_L[i], 0, 0, wave * (1 - asymmetry) + hold);
    set(RIM_R[i], 0, 0, -(wave * (1 + asymmetry) + hold));
  }
  offset.x = 0;
  offset.y = spec.bob * power * Math.sin(2 * s.phase - .6);
  offset.z = 0;
  set('Root', spec.pitch * power * Math.sin(s.phase - 1.2) - .1 * s.climb, 0, 0);
  set('Head', .08 * Math.max(0, s.climb), neck(.5 * HEAD_LEAD * (s.intent + s.look)), 0);
  for (let i = 0; i < 3; i++) set(`Tail${i + 1}`, spec.tail[i] * power * Math.sin(s.phase - 1.6 - .75 * i), -.12 * s.turn * (i + 1), 0);
}

/**
 * The dolphin's stroke is the shark's turned on its side: a traveling wave runs down the body in
 * the vertical plane, growing toward the flukes, so each spine bone pitches (rotation about X)
 * instead of yawing and the flukes heave up and down. The flukes also angle into each beat
 * (trailing the stroke) and their tips flex. The head and front body stay steady; turns add a
 * sideways C-bend, as a dolphin flexes into a turn.
 */
function poseCetacean(spec: CetaceanRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }) {
  const joints = spec.joints, root = joints[0];
  const k = TAU / spec.wavelength;
  // In the air the stroke all but stops and the body stretches out straight.
  // Big whales glide between bouts of strokes (the head stays steady either way).
  const g = spec.glide, at = g ? s.beats % (g.strokes + g.rest) - g.strokes : -1;
  const gliding = g && at > 0 ? g.floor + (1 - g.floor) * (.5 + .5 * Math.cos(TAU * at / g.rest)) : 1;
  // (arched, or slapping its flukes, the stroke all but stills)
  const strength = (.7 + .3 * s.effort) * (1 + .15 * s.climb) * (1 - .9 * s.air) * drivePower(s) * gliding * (1 - .8 * Math.max(s.arch, Math.abs(s.lobtail)));
  const bendAt = .5 * spec.bend;
  const envelope = (x: number) => x >= root
    ? spec.rootAmplitude + (spec.tailAmplitude - spec.rootAmplitude) * ((x - root) / (1 - root)) ** spec.envelope
    : spec.rootAmplitude + (spec.headAmplitude - spec.rootAmplitude) * ((root - x) / root) ** 2;
  const vertical = (x: number) => envelope(x) * strength * Math.sin(s.phase - k * (x - root));
  // Sideways, a C-bend into a turn, each joint as the bend reaches it.
  const lateral = (j: number) => bendAt * s.bend[j];

  // The body rides a little against the flukes and rocks against them, so a stroke reads from above too; the head pitches slightly
  // against the root, and leads turns (and the turn it is setting up).
  offset.x = 0;
  offset.y = vertical(root) - spec.heave * strength * Math.sin(s.phase - k * (1 - root));
  offset.z = 0;
  set('Root', (spec.rock ?? 0) * strength * Math.sin(s.phase - k * (1 - root)), 0, 0);
  const behind = -Math.atan2(lateral(1) - lateral(0), joints[1] - joints[0]);
  set('Head', -Math.atan2(vertical(0) - vertical(root), root), neck(Math.atan2(bendAt * s.curvature * root * root, root) + .7 * HEAD_LEAD * (s.intent + s.look), behind), 0);
  // Positive pitch raises the bones behind a joint (the tail runs along -Z); positive yaw swings them toward -X.
  let pitched = 0, yawed = 0;
  for (let i = 0; i < 5; i++) {
    const length = (i < 4 ? joints[i + 1] : 1) - joints[i];
    const pitch = Math.atan2(vertical(i < 4 ? joints[i + 1] : 1) - vertical(joints[i]), length);
    const yaw = -Math.atan2(lateral(i + 1) - lateral(i), length);
    // The flukes add their own angle, trailing the stroke.
    const extra = i === 4 ? spec.fluke * strength * Math.cos(s.phase - k * (1 - root) - spec.flukeLag) : 0;
    // (and an arch, or a fluke slap, swings the tail stock up or down)
    let x = pitch - pitched + extra;
    if (s.arch || s.lobtail) x += ARCH[i] * s.arch + LOBTAIL[i] * s.lobtail;
    set(SPINE_BONES[i], x, yaw - yawed, 0);
    pitched = pitch; yawed = yaw;
  }
  // Fluke tips: a roll about the body axis raises the left tip for positive values and lowers the right.
  const flex = spec.flukeFlex * strength * Math.cos(s.phase - k * (1 - root) - spec.flukeLag - .7);
  set('FlukeL', 0, 0, flex);
  set('FlukeR', 0, 0, -flex);

  // Flippers: a slight trim with each beat, the inside one dips into a turn (first as it sets itself to turn), both pitch up to climb.
  const trim = spec.pectoral.flap * Math.sin(s.phase + 1.1);
  const lift = -spec.pectoral.climb * s.climb;
  const turn = spec.pectoral.turn * leading(s);
  // In the air they fold in against the flanks.
  const tuck = .35 * s.air;
  // A pectoral slap raises one flipper (the left for positive values) up off its flank.
  const finL = trim + tuck - Math.max(0, turn) + .4 * Math.max(0, -turn), finR = trim + tuck - Math.max(0, -turn) + .4 * Math.max(0, turn);
  set('PectoralL', lift * (1 - s.air), 0, s.pec > 0 ? finL + PEC_RAISE * s.pec : finL);
  set('PectoralR', lift * (1 - s.air), 0, -(s.pec < 0 ? finR - PEC_RAISE * s.pec : finR));
}

/**
 * Wing segments flap about axes parallel to the body with a growing phase delay,
 * so each stroke rolls outward from the shoulder to the tip. Twist lags the flap
 * by a quarter cycle, lifting the trailing edge after the leading edge. The body
 * rides up on each downstroke; the outer wing strokes harder through turns.
 */
/** The share of its tail's wave a bout ray keeps through a glide. */
const GLIDE_TAIL = .35;
const WING_L = MANTA_BONES.slice(4, 9), WING_R = MANTA_BONES.slice(9, 14), MANTA_TAIL = MANTA_BONES.slice(14);
function poseManta(spec: MantaRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }) {
  const effort = clamp(s.effort, .25, 1.6);
  // Below cruising effort the manta increasingly glides, holding its wings in a shallow V; easing off, it glides on.
  // Bouts (the mantas, bull and cownose rays) ease the whole stroke out between bouts, into the same shallow V.
  const glide = Math.max(clamp((1 - effort) / .5, 0, 1), spec.bout ? 1 - s.activity : 0, s.coast);
  const effortPower = (.35 + .65 * effort) * (1 + spec.climbGain * s.climb), power = effortPower * (1 - .45 * glide);
  const stroke = power * (spec.bout ? s.activity : 1);
  const asymmetry = clamp(spec.turnAsymmetry * s.turn, -.45, .45);
  const left = stroke * (1 - asymmetry), right = stroke * (1 + asymmetry);
  // Gliding between bouts the wings are never quite still: a small ripple runs out to the tips (on a clock that runs on through glides),
  // coming in and going as smoothly as the glide does.
  const resting = spec.bout ? smooth(0, 1, 1 - s.activity) : 0;
  for (let i = 0; i < spec.flap.length; i++) {
    const wave = s.phase - i * spec.waveLag;
    const hold = spec.glideDihedral[i] * glide + .02 * resting * (i / (spec.flap.length - 1)) ** 2 * Math.sin(s.drift - i * spec.waveLag);
    const twist = -spec.twist[i] * stroke * Math.cos(wave);
    set(WING_L[i], twist, 0, spec.flap[i] * left * Math.sin(wave) + hold);
    set(WING_R[i], twist, 0, -(spec.flap[i] * right * Math.sin(wave) + hold));
  }
  offset.x = 0;
  offset.y = -spec.bob * stroke * Math.sin(s.phase - .5);
  offset.z = 0;
  set('Root', spec.pitch * stroke * Math.cos(s.phase - .5), 0, 0);
  set('Head', -.5 * spec.pitch * stroke * Math.cos(s.phase - .9), 0, 0);
  // The cephalic lobes are rolled up into horns cruising; slowing, turning or feeding they unfurl, down and out, into a funnel.
  const curl = spec.cephalic * (.6 + .4 * Math.sin(s.phase - 1.2)) * (1 - s.unfurl), open = spec.cephalic * s.unfurl;
  set('CephalicL', .3 * curl + 2.6 * open, 0, curl - 4 * open);
  set('CephalicR', .3 * curl + 2.6 * open, 0, -(curl - 4 * open));
  // A bout ray's tail keeps a slow wave of its own through its glides (on the same running clock): GLIDE_TAIL of its wave at the same
  // effort, its glide not easing it further.
  for (let i = 0; i < spec.tail.length; i++) {
    const wave = spec.bout
      ? power * s.activity * Math.sin(s.phase - 1.6 - .75 * i) + GLIDE_TAIL * effortPower * resting * Math.sin(s.drift - 1.6 - .75 * i)
      : power * Math.sin(s.phase - 1.6 - .75 * i);
    // (an electric ray's tail sweeps from side to side: its stroke)
    const sweep = spec.scull ? spec.scull.tail[i] * (.4 + .6 * effort) * drivePower(s, true) * Math.sin(s.phase - .9 * i) : 0;
    set(MANTA_TAIL[i], spec.tail[i] * wave, sweep - .12 * s.turn * (i + 1), 0);
  }
  if (spec.scull) set('Root', 0, -spec.scull.sway * effort * Math.sin(s.phase - .5), 0);
}

/**
 * The dorsal and anal fins beat together from side to side (both tips swing to the same side),
 * so their sideways forces add while their rolling forces cancel: the stiff disc only sways a
 * little against each beat. The tips lag their bases, curling each fin through the stroke.
 */
function poseSunfish(spec: SunfishRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }) {
  const strength = .65 + .35 * clamp(s.effort, .25, 1.6);
  const beat = (lag: number) => Math.sin(s.phase - lag);
  // The dorsal fin points up: a positive roll about the body axis swings its tip toward -X.
  // The anal fin points down, so the opposite sign swings its tip to the same side.
  set('Dorsal1', 0, 0, spec.sweep * strength * beat(0));
  set('Dorsal2', 0, 0, spec.flex * strength * beat(spec.tipLag));
  set('Anal1', 0, 0, -spec.sweep * strength * beat(spec.analLag));
  set('Anal2', 0, 0, -spec.flex * strength * beat(spec.analLag + spec.tipLag));
  set('Root', -.06 * s.climb, spec.bodyYaw * strength * beat(.9), spec.bodyRoll * strength * beat(.4));
  offset.x = .006 * strength * beat(1.3);
  offset.y = 0;
  offset.z = 0;
  // The clavus ripples down its length and deflects like a rudder into turns.
  const rudder = clamp(spec.rudder * s.turn, -.45, .45);
  for (let i = 0; i < 3; i++) set(`Clavus${i + 1}`, 0, spec.clavus * strength * beat(1.1 + .5 * i) + rudder, 0);
  const flutter = spec.pectoral * Math.sin(2 * s.phase + .7);
  set('PectoralL', 0, flutter, 0);
  set('PectoralR', 0, -flutter, 0);
}

/**
 * Bouts of strokes, then glides (turtles and sea lions). A stroke cycle starts and ends with the
 * flippers swept back (phase 0), so a bout can end at any cycle boundary and ease straight into the
 * glide pose.
 */
function stepBouts(spec: TurtleRig | PinnipedRig | MantaRig, s: RigState, dt: number, tempo: number) {
  const bout = spec.bout!, glideTime = spec.glide!;
  if (s.glide > 0) {
    s.glide = Math.max(0, s.glide - dt);
    s.activity = ease(s.activity, 0, 1.4, dt);
    if (s.glide === 0) {
      s.bouts++;
      s.strokes = bout[0] + Math.round(variation(s.bouts) * (bout[1] - bout[0]));
    }
    return;
  }
  s.activity = ease(s.activity, 1, 2.6, dt);
  const next = s.phase + TAU * Math.min(MAX_BEAT, tempo * strokeFrequency(spec, s.pace)) * dt;
  if (next < TAU) { s.phase = next; return; }
  s.strokes--;
  if (s.strokes > 0) { s.phase = next - TAU; return; }
  // Faster swimming shortens the glides; gliding never lasts less than a second.
  s.phase = 0;
  const [short, long] = glideTime;
  s.glide = Math.max(1, (short + (long - short) * variation(s.bouts + .5)) / clamp(s.effort, .6, 1.6));
}

/**
 * Front flippers trace an elongated loop: up and forward on the recovery, then down and back on
 * the power stroke, feathered edge-on while recovering. While gliding they hold swept back along
 * the shell. The outer flipper works harder through turns; the rear flippers steer.
 */
function poseTurtle(spec: TurtleRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }) {
  // (its glide's life comes in as smoothly as the glide does, and goes as gently when the strokes start again: never a jolt)
  const a = s.activity, g = smooth(0, 1, 1 - a), clock = s.breath;
  const strength = (.75 + .25 * clamp(s.effort, .25, 1.6)) * (1 + .25 * s.climb);
  const asymmetry = clamp(.45 * s.turn, -.35, .35);
  for (let k = 0; k < 2; k++) {
    const mirror = k ? -1 : 1, p = s.phase - (k ? spec.offset : 0);
    const stroke = strength * (k ? 1 + asymmetry : 1 - asymmetry);
    // Stroke pose blended with the glide pose. Mirrored axes keep both flippers moving the same way.
    const flap = (spec.flap * stroke * Math.sin(p)) * a - spec.glideDroop * (1 - a);
    const sweep = (spec.sweep * stroke * -Math.cos(p)) * a - spec.glideSweep * (1 - a);
    // Leading edge up while recovering (edge-on), angled down to push on the power stroke; gliding, a gentle feathering to trim.
    const feather = -spec.feather * stroke * Math.sin(p) * a + .04 * g * Math.sin(clock + 1.9 * k + 2.1);
    set(TURTLE_FRONT[2 * k], feather, -mirror * sweep, mirror * flap);
    set(TURTLE_FRONT[2 * k + 1], .5 * feather, 0, mirror * spec.elbow * stroke * Math.sin(p - .8) * a);
  }
  set('Root', spec.pitch * a * Math.sin(s.phase + .6) - .05 * s.climb, 0, 0);
  offset.x = 0;
  offset.y = spec.bob * a * Math.sin(s.phase + .3);
  offset.z = 0;
  // Gliding, the head looks about and nods; the rear flippers trim, each in its own time.
  set('Head', -spec.head * a * Math.sin(s.phase + 1.2) + .3 * spec.look * g * Math.sin(2 * clock + .7), neck(.25 * clamp(s.turn, -1, 1) + HEAD_LEAD * s.look) + spec.look * g * Math.sin(clock), 0);
  const steer = clamp(spec.rudder * s.turn, -.5, .5);
  const paddle = spec.paddle * a * Math.sin(s.phase + 2);
  set('RearL', 0, steer + paddle + spec.trim * g * Math.sin(2 * clock + .4), 0);
  set('RearR', 0, steer - paddle - spec.trim * g * Math.sin(2 * clock + 2.3), 0);
  set('Tail', 0, .6 * steer, 0);
}
const TURTLE_FRONT = ['FrontL1', 'FrontL2', 'FrontR1', 'FrontR2'] as const;

/**
 * Sea lions fly with their long fore flippers: a bout of strokes, raised and forward on the
 * recovery, then down and back on the power stroke until they press along the flanks, and a glide
 * with them held there. The body heaves a little with each stroke and the hind flippers trail
 * together; turns bend the whole supple body, the head on its long neck leading and, gliding,
 * looking about.
 */
function posePinniped(spec: PinnipedRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }) {
  if (spec.stroke === 'hind' || spec.stroke === 'otter') { poseHindSwimmer(spec, s, set, offset); return; }
  const a = s.activity;
  const strength = (.75 + .25 * clamp(s.effort, .25, 1.6)) * (1 + .2 * s.climb);
  const asymmetry = clamp(.4 * s.turn, -.35, .35);
  for (const [side, mirror, power] of [['L', 1, 1 - asymmetry], ['R', -1, 1 + asymmetry]] as const) {
    const stroke = strength * power;
    // Stroke pose blended with the glide pose; mirrored axes keep both flippers moving the same way.
    const flap = spec.flap * stroke * Math.sin(s.phase) * a - spec.glideDroop * (1 - a);
    const sweep = spec.sweep * stroke * -Math.cos(s.phase) * a - spec.glideSweep * (1 - a);
    // Edge-on while recovering, angled to push on the power stroke.
    const feather = -spec.feather * stroke * Math.sin(s.phase) * a;
    set(`Fore${side}1`, feather, -mirror * sweep, mirror * flap);
    set(`Fore${side}2`, .5 * feather, mirror * .3 * spec.glideSweep * (1 - a), mirror * spec.wrist * stroke * Math.sin(s.phase - .8) * a);
  }
  offset.x = 0;
  offset.y = spec.bob * a * Math.sin(s.phase + .3);
  offset.z = 0;
  set('Root', spec.pitch * a * Math.sin(s.phase + .6) - .06 * s.climb, 0, 0);
  // The whole body curves into a turn (a left turn swings the rear toward +X, as the sharks' does), each bone as the bend reaches it,
  // and a gentle wave runs down the spine with each stroke.
  for (let i = 0; i < 5; i++) set(SPINE_BONES[i], spec.wave * a * Math.sin(s.phase - .9 - .7 * i) * (i + 1) / 5, -.25 * spec.bend * clamp(s.curve[i], -1.5, 1.5), 0);
  // The head on its long neck leads into turns, and into the turn it is setting up.
  set('Head', -spec.head * a * Math.sin(s.phase + 1.2), neck(spec.lead * soft(s.turn + 2 * (s.intent + s.look), 1.2), -.25 * spec.bend * clamp(s.curve[0], -1.5, 1.5)) + spec.look * (1 - a) * Math.sin(s.breath), 0);
  // The hind flippers carry on the body's curve, and part a little as each stroke drives.
  const steer = -clamp(spec.rudder * s.turn, -.5, .5);
  const part = spec.splay * a * (.5 + .5 * Math.sin(s.phase - .5));
  set('HindL', 0, steer - part, 0);
  set('HindR', 0, steer + part, 0);
}

/**
 * Seals and sea otters swim with their back ends. A harbor seal's stroke is a side-to-side sweep
 * growing down its rear body to the hind flippers, which beat alternately (the one sweeping forward
 * folds narrow, the one driving back spreads), its fore flippers held against the flanks and
 * steering. A sea otter's is an up-and-down wave down its body to its big webbed hind feet. Both
 * glide between bouts. At rest an otter floats on its back (the motion rolls it over): body arched
 * with head and feet up out of the water, forepaws on its chest, its tail sculling slowly.
 */
/** How far each spine bone of a sea otter floating on its back curls toward its belly (rad). */
const OTTER_ARCH = [.05, .06, .05, .12, .15];
function poseHindSwimmer(spec: PinnipedRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }) {
  const otter = spec.stroke === 'otter';
  const rest = otter ? s.rest : 0, a = s.activity * (1 - rest);
  const strength = (.75 + .25 * clamp(s.effort, .25, 1.6)) * (1 + .15 * s.climb);
  for (let i = 0; i < 5; i++) {
    const grow = (i + 1) / 5, wave = Math.sin(s.phase - .8 * i) * grow * grow;
    // A seal sweeps sideways (about the vertical), an otter undulates (about the body's lateral axis).
    const sweep = otter ? 0 : spec.wave * strength * a * wave, undulate = otter ? spec.wave * strength * a * wave : 0;
    // Floating on its back, the otter curls toward its belly (skyward), head and tail end up out of the water.
    const arch = -rest * OTTER_ARCH[i];
    // (bent into a turn as the bend reaches each bone)
    set(SPINE_BONES[i], undulate + arch, sweep - .25 * spec.bend * clamp(s.curve[i], -1.5, 1.5), 0);
  }
  const bend = spec.bend * clamp(s.curvature, -1.5, 1.5);
  offset.x = 0;
  offset.y = spec.bob * a * Math.sin(s.phase + .3);
  offset.z = 0;
  set('Root', spec.pitch * a * Math.sin(s.phase + .6) - .06 * s.climb, 0, 0);
  // The head steadies against the stroke, leads into turns (and the turn it is setting up) and looks about while gliding; floating, it lifts.
  set('Head', -spec.head * a * Math.sin(s.phase + 1.2) + .4 * rest, neck(spec.lead * soft(s.turn + 2 * (s.intent + s.look), 1.2), -.25 * spec.bend * clamp(s.curve[0], -1.5, 1.5)) + spec.look * (1 - a) * Math.sin(s.breath), 0);
  // Fore flippers (forepaws) tucked along the flanks, steering a little; floating, paws on the chest.
  const steer = clamp(spec.rudder * s.turn, -.5, .5);
  for (const [side, mirror] of [['L', 1], ['R', -1]] as const) {
    set(`Fore${side}1`, -.5 * rest, -mirror * (spec.glideSweep * (1 - rest) - .3 * steer * mirror), -mirror * (spec.glideDroop * (1 - rest) + 1.1 * rest));
    set(`Fore${side}2`, -.3 * rest, 0, -mirror * .6 * rest);
  }
  // Hind flippers: a seal's beat alternately sideways, spreading on the drive; an otter's paddle up
  // and down together with the wave; floating, the otter's feet rise and its tail sculls.
  const beat = Math.sin(s.phase - 4 * .8 - .6) * strength * a;
  if (otter) {
    const scull = .25 * rest * Math.sin(s.breath * 3);
    set('HindL', spec.flap * beat - .5 * rest, -spec.splay * a + scull, 0);
    set('HindR', spec.flap * beat - .5 * rest, spec.splay * a + scull, 0);
  } else {
    const spread = spec.splay * (.5 + .5 * Math.sin(s.phase - 3.4));
    set('HindL', 0, spec.flap * beat - spread * a - .4 * bend, 0);
    set('HindR', 0, spec.flap * beat + spread * a - .4 * bend, 0);
  }
}

/**
 * A jellyfish rows with its bell: a quick contraction (the bell narrows and deepens, its rim most)
 * and a slower relaxation, rising a little with each. The oral arms swing in and out behind the
 * pulse, the lag growing down each arm, and trail behind its drift; the bell tilts into the drift
 * (and into a turn) and turns slowly about its axis.
 */
function poseJelly(spec: JellyRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }, setScale: SetScale) {
  const strength = .6 + .4 * clamp(s.effort, .25, 1.6);
  const pulse = (phase: number) => {
    const t = (((phase % TAU) + TAU) % TAU) / TAU, c = spec.contract;
    return t < c ? Math.sin(.5 * Math.PI * t / c) : .5 + .5 * Math.cos(Math.PI * (t - c) / (1 - c));
  };
  const k = pulse(s.phase) * strength;
  setScale('Bell', 1 - .5 * spec.squeeze * k, 1 + .5 * spec.stretch * k, 1 - .5 * spec.squeeze * k);
  setScale('Rim', 1 - spec.squeeze * k, 1 + spec.stretch * k, 1 - spec.squeeze * k);
  offset.x = 0;
  offset.y = spec.bob * (pulse(s.phase - 1.2) - .5) * strength;
  offset.z = 0;
  // Tilted into its drift, and sideways into a turn (a left turn tips the top toward +X).
  const drift = clamp(s.effort, 0, 1.6), spin = s.breath;
  set('Root', spec.tilt * drift, spin, -.6 * spec.tilt * clamp(s.turn, -1, 1));
  // The arms hang in the bell's turning frame, so trailing (tips toward -Z in the world) is a swing
  // about an axis that turns with it.
  const trail = spec.trail * drift;
  for (let i = 0; i < JELLY_ARMS; i++) {
    const phi = jellyArmAngle(i), c = Math.cos(phi), sn = Math.sin(phi);
    for (const [segment, lag, gain, share] of [['A', spec.lag, 1, 1], ['B', 2 * spec.lag, 1.3, .5]] as const) {
      // Out (positive) as the bell relaxes, in as it squeezes; a little sideways sway of their own.
      const swing = spec.sway * gain * (.5 - pulse(s.phase - lag)) * strength;
      const sway = .35 * spec.sway * gain * Math.sin(s.phase - lag + 1.3 * i);
      set(`Arm${i + 1}${segment}`, -swing * c + sway * sn + share * trail * Math.cos(spin), 0, swing * sn + sway * c + share * trail * Math.sin(spin));
    }
  }
}

/**
 * The octopus walks on its arms. Each arm reaches forward and pulls back in its own rhythm (its own
 * phase and vigor, front arms reaching farthest), its tip pressing to the floor and lifting on the
 * way back, while a slow sideways wave runs out along it. Resting, the arms coil to one side and the
 * body settles; the mantle breathes. A jet sweeps the arms back together behind the squeezed mantle,
 * which lowers into the line of travel (the octopus jets mantle-first, toward -Z).
 */
type SetScale = (bone: string, x: number, y: number, z: number) => void;
function poseOctopus(spec: OctopusRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }, setScale: SetScale) {
  const jet = s.jet, rest = s.rest * (1 - jet), ground = s.ground;
  const pace = clamp(s.effort, 0, 1.3);
  // How much it is walking: on the floor, not resting or jetting, and moving.
  const crawl = ground * (1 - rest) * (1 - jet) * clamp(pace, 0, 1);
  // Swimming off the floor (gliding after a jet), the arms hang back loosely rather than reaching.
  const loose = (1 - ground) * (1 - jet);
  const calm = 1 - .55 * rest;
  // Turning, the arms lag behind the body's turn, swirling the other way, the tips most.
  const swirl = -clamp(s.turn, -1.2, 1.2) * spec.swirl;
  for (let i = 0; i < OCTOPUS_ARMS.length; i++) {
    const { name, angle } = OCTOPUS_ARMS[i];
    const side = angle > 0 ? 1 : -1, v = spec.vigor[i], ph = s.phase + spec.phases[i];
    const front = .5 + .5 * Math.cos(angle);
    // Reaching forward swings an arm toward straight ahead (smaller |angle|).
    const reach = -side * spec.reach * crawl * v * (.35 + .65 * front) * Math.sin(ph);
    const press = spec.press * crawl * v * Math.cos(ph);
    // Jetting, the base swings the arm round toward +Z (behind the mantle-first travel), bunched together.
    const tuck = -angle * spec.trail * jet;
    // Hanging back while it glides: a softer version of the same.
    const drift = -angle * .45 * loose;
    for (let k = 0; k < OCTOPUS_SEGMENTS; k++) {
      const t = (k + 1) / OCTOPUS_SEGMENTS;
      // A slow curl wave runs out along the arm, mirrored left to right, in step with the reach at its base.
      let beta = -side * spec.curl * calm * v * (.35 + .65 * t) * Math.sin(ph - k * spec.curlLag) * (1 - .75 * jet);
      // At rest the arms coil to one side, the tips most (a loose pinwheel), varying arm to arm.
      beta += side * spec.coil * rest * t * t * (.7 + .3 * v);
      // Tips press down on the stance and lift on the recovery; resting they curl up a little; jetting they stream straight.
      let alpha = k ? press * (.5 + .6 * t) * (1 - jet) : 0;
      alpha -= rest * (k === OCTOPUS_SEGMENTS - 1 ? .28 : 0) + loose * .06 * t;
      beta += swirl * (.5 + .5 * t);
      if (k === 0) beta = beta + reach + tuck + drift;
      armRotation(set, octopusArmBone(name, k + 1), angle, beta, alpha);
    }
  }
  const breathe = spec.breath * Math.sin(s.breath), squeeze = 1 - spec.squeeze * jet;
  setScale('Mantle', (1 + breathe) * squeeze, (1 + breathe) * squeeze, 1 + .4 * breathe);
  // The mantle rides up and down as it walks, settles low at rest, and lowers into the line of a jet.
  set('Mantle', spec.mantle * crawl * Math.sin(2 * s.phase + .8) - .22 * rest - spec.streamline * jet, 0, 0);
  set('Root', 0, 0, 0);
  offset.x = 0;
  offset.y = spec.bob * crawl * Math.sin(2 * s.phase) - spec.settle * rest;
  offset.z = 0;
}

/**
 * A cuttlefish has no tail: the fin skirt along each side of its mantle carries a wave that ripples
 * from front to back, gentler while it hovers, the outer fin working harder in a turn. The body stays
 * level. The arms sway, the upper pair held up while it hovers; speeding up or jetting closes them
 * together. A jet squeezes the mantle and folds the fins down against it; the mantle breathes.
 */
function poseCuttlefish(spec: CuttlefishRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }, setScale: SetScale) {
  const moving = clamp(s.effort, 0, 1.4), jet = s.jet, hovering = 1 - clamp(moving, 0, 1);
  const amplitude = (spec.hover + (spec.amplitude - spec.hover) * clamp(moving, 0, 1)) * (1 - .85 * jet);
  const asymmetry = clamp(spec.turnAsymmetry * s.turn, -.5, .5);
  const n = CUTTLEFISH_FINS.length;
  for (let i = 0; i < n; i++) {
    const { yaw } = CUTTLEFISH_FINS[i];
    // The wave fades toward the ends of the skirt, which is narrower there.
    const envelope = Math.sin(Math.PI * (i + .6) / (n + .2)) ** .6;
    const wave = Math.sin(s.phase - i * spec.waveLag), fold = spec.fold * jet;
    // Positive roll raises the left fin's margin; the right fin mirrors.
    hingeRotation(set, `FinL${i + 1}`, yaw, amplitude * envelope * (1 - asymmetry) * wave - fold);
    hingeRotation(set, `FinR${i + 1}`, -yaw, -(amplitude * envelope * (1 + asymmetry) * wave - fold));
  }
  const breathe = spec.breath * Math.sin(s.breath), squeeze = 1 - spec.squeeze * jet;
  setScale('Mantle', (1 + breathe) * squeeze, (1 + .7 * breathe) * squeeze, 1);
  set('Mantle', 0, 0, 0);
  set('Root', -spec.pitch * s.climb, 0, 0);
  // Hovering, it looks about a little; turning, its head and arms lead into the turn.
  const lead = clamp(s.turn, -1, 1) * .15;
  set('Head', .05 * hovering * Math.sin(s.breath + .9), .09 * hovering * Math.sin(s.breath) + neck(lead), 0);
  const together = clamp(jet + .6 * clamp(moving - .7, 0, 1), 0, 1) * spec.trail;
  const arms: [string, number, boolean, number][] = [['ArmLU', 1, true, 0], ['ArmRU', -1, true, 1.7], ['ArmLD', 1, false, 3.1], ['ArmRD', -1, false, 4.6]];
  for (const [name, side, upper, lag] of arms) {
    const sway = spec.sway * (1 - together) * Math.sin(s.phase + lag);
    // Positive pitch lowers an arm's tip; positive yaw swings it toward +X.
    const raise = upper ? -spec.raise * hovering * (1 - together) : .04 * (1 - together);
    set(`${name}1`, raise + (upper ? .5 : -.5) * .08 * together, side * .09 * (1 - together) + sway + lead, 0);
    set(`${name}2`, (upper ? -.12 : .1) * hovering * (1 - together), .8 * sway, 0);
  }
  offset.x = 0;
  offset.y = spec.bob * Math.sin(2 * s.phase + .4) * (1 - jet);
  offset.z = 0;
}

/**
 * Swimming, a moray waves its whole body: a traveling wave from head to tail, growing toward the tail
 * (anguilliform, unlike a shark's stiff front). Resting in its den it lies in a lazy curve that sways
 * slowly, its head looking about, its mouth opening and closing as it breathes (respiration, not a
 * threat). Turns bend the body into the turn.
 */
function poseMoray(spec: MorayRig, s: RigState, set: SetBone, offset: { x: number; y: number; z: number }) {
  const root = spec.joints[0], rest = s.rest, k = TAU / spec.wavelength;
  const strength = (.7 + .3 * clamp(s.effort, .25, 1.6)) * (1 - rest);
  const envelope = (x: number) => spec.headAmplitude + (spec.amplitude - spec.headAmplitude) * clamp(x, 0, 1) ** spec.envelope;
  // Resting: a lazy curve and slow sway along the body, and an S in the front half (out of the den), straight again where it goes in.
  const drape = (x: number) => rest * (x * (spec.drape * .05 * Math.sin(TAU * .85 * x - .9) + spec.sway * Math.sin(s.breath - 2.5 * x))
    + (x < .5 ? spec.curve * Math.sin(TAU * x / .5) : 0));
  // Turns bend the body into the turn, each joint as the bend reaches it (`curve`: the joints, then the tail tip).
  const bendAt = .5 * spec.bend, joints = spec.joints;
  const wave = (x: number) => envelope(x) * strength * Math.sin(s.phase - k * x) + drape(x);
  const lateral = (j: number) => wave(j < 8 ? joints[j] : 1) + bendAt * s.bend[j];
  offset.x = lateral(0);
  offset.y = 0;
  offset.z = 0;
  set('Root', 0, 0, 0);
  // The head follows the body's line, and swimming, leads into the turn it is setting up; resting, it turns to look about and nods a
  // little as it breathes.
  const about = spec.look * rest * (.65 * Math.sin(s.breath + 1.1) + .35 * Math.sin(2 * s.breath + 2.6));
  const head = Math.atan2(wave(0) - wave(root) + bendAt * s.curvature * root * root, root) + .85 * HEAD_LEAD * (s.intent + s.look) * (1 - rest);
  set('Head', -.06 * rest * Math.sin(s.breath + .4), neck(head, -Math.atan2(lateral(1) - lateral(0), joints[1] - joints[0])) + about, 0);
  // The mouth: a slow gape and close with each breath, a little open while swimming.
  set('Jaw', spec.gape * (.3 + .7 * (.5 + .5 * Math.sin(s.breath))) * (.35 + .65 * rest), 0, 0);
  let previous = 0;
  for (let i = 0; i < 8; i++) {
    const angle = -Math.atan2(lateral(i + 1) - lateral(i), (i < 7 ? joints[i + 1] : 1) - joints[i]);
    set(MORAY_BODY[i], 0, angle - previous, 0);
    previous = angle;
  }
}
const MORAY_BODY = MORAY_BONES.slice(3);
