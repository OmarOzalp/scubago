/**
 * Banded coral shrimp (Stenopus hispidus): a small body slung between two enormous arms, longer than itself, banded red and white and thorned all along; red bands across the face
 * and the tail end on glassy white; six white feelers, longer again, sweeping out on every side; and thin white legs that go violet where they join it.
 * Traced from photographs of its back and front.
 */
import { hex, MeshBuilder, mix, smoothstep, type RGB, type RGBA, type Skin } from './kit';
import { lay, lumps, mottle } from './draw';
import { between, blunted, bone, down, fringe, joints, knob, limb, teeth, through, tube, v3, type MacroDesign, type P3 } from './macro-kit';

const WHITE = hex('#fbf8f4'), GLASS = hex('#efe2d2'), RED = hex('#d6202a'), DEEP = hex('#970f1e'), FLAME = hex('#ee4a22'), VIOLET = hex('#5a45cf'), AMBER = hex('#f0a14a'), INK = hex('#0c0608');

/** Ribs from the face back: how far along (z), the back's height, the belly's, half the width. */
const RIBS: readonly (readonly [z: number, top: number, under: number, wide: number])[] = [
  [.15, .186, .168, .012], [.135, .205, .15, .028], [.1, .222, .132, .042], [.05, .23, .122, .05], [0, .228, .122, .052], [-.03, .224, .128, .049], [-.07, .232, .136, .05], [-.12, .232, .143, .05], [-.17, .217, .145, .044], [-.215, .197, .141, .036], [-.26, .176, .131, .029], [-.29, .162, .128, .022],
];
const places = RIBS.map((r) => (RIBS[0][0] - r[0]) / .44), top = through(RIBS.map((r) => r[1]), places), under = through(RIBS.map((r) => r[2]), places), half = through(RIBS.map((r) => r[3]), places);
/** Red bands along an arm, from its joint with the body to the wrist (white between them; the first stretch is glassy). */
const BANDS = [[.27, .37], [.49, .58], [.69, .79], [.9, 1.02]] as const;

export function buildBandedCoralShrimp(): MacroDesign {
  const mesh = new MeshBuilder(), skin = (t: number): Skin => between('Root', 'Tail', t, .5, .95), zAt = (t: number) => .15 - .44 * t;
  const spine = (t: number) => v3(0, (top(t) + under(t)) / 2, zAt(t));
  /** The red across it: its mask, a wide band on the hump, one before the tail. */
  const red = (t: number, w: number) => Math.max(.2 - t - .11 * w - .02 * Math.sin(w * 30), .062 - Math.abs(t - .66 + .02 * w), .058 - Math.abs(t - .95), .035 - Math.hypot(t - .42, (w - .72) * .5));
  const shell = (t: number, w: number): RGB => {
    let c = mix(GLASS, WHITE, .5 + .5 * mottle(t * 14, w * 5, 3)); c = mix(c, AMBER, .55 * smoothstep(.35, .8, w) * smoothstep(.5, .3, t)); c = mix(c, WHITE, smoothstep(.72, .78, t) * smoothstep(.92, .88, t));
    return lay(c, mix(mix(RED, DEEP, smoothstep(.02, .06, red(t, w))), DEEP, .4 * smoothstep(0, .6, lumps(t * 40, w * 9, 5))), red(t, w), .012);
  };
  tube(mesh, { spine, deep: (t) => (top(t) - under(t)) / 2 * blunted(t, .02, .02) + 1e-7, wide: (t) => half(t) * blunted(t, .02, .02) + 1e-7, swell: (t) => 1 + .04 * ((t * 11) % 1) * smoothstep(.42, .5, t), sides: 10, mirrored: true, texels: [70, 210], rings: [0, .015, .05, .12, .2, .3, .4, .5, .56, .63, .7, .77, .84, .91, .97, 1], skin: (t) => skin(t), paint: (t, a) => shell(t, down(a)) });
  // Thorns: along the back, and along each side of it.
  const thorns = (count: number, colour: (t: number) => RGB) => (t: number, h: number): RGBA => [...colour(t), smoothstep(-.06, .06, teeth(t, h, count, -.5))];
  let side1: ReturnType<typeof fringe> | undefined;
  for (const turn of [0, .85, -.85]) side1 = fringe(mesh, { spine: (t) => spine(t * .98), out: () => v3(Math.sin(turn), Math.cos(turn), 0), from: (t) => .93 * Math.hypot(Math.sin(turn) * half(t), Math.cos(turn) * (top(t) - under(t)) / 2), reach: () => .02, cols: 8, texels: side1 ?? [300, 14], paint: thorns(34, (t) => mix(shell(t, .15), WHITE, .25)), skin: (t) => skin(t) });

  // The tail: a small fan, white with amber.
  let leaf: ReturnType<typeof tube> | undefined;
  for (const k of [0, 1, -1, 2, -2]) leaf = limb(mesh, [[k * .005, .146, -.275], [k * .014, .13, -.33], [k * .03, .112, -.385 + .012 * Math.abs(k)]], [1, 1, 1], { smooth: 4, sides: 5, flat: .25, skin: () => ({ Tail: 1 }), texels: leaf ?? [14, 30], paint: (t) => lay(lay(WHITE, RED, .3 - t, .06), AMBER, .1 - Math.abs(t - .68), .05, .9) }, (t) => .02 * through([.7, 1, .95, .6, .02])(t));

  // The face: a white beak with thorns, and the eyes.
  limb(mesh, [[0, .205, .12], [0, .212, .165], [0, .222, .195]], [.012, .008, .001], { sides: 4, skin: () => ({ Root: 1 }), texels: [6, 12], paint: (t) => lay(DEEP, WHITE, t - .25, .1) });
  let eyes: ReturnType<typeof knob> | undefined;
  for (const side of [1, -1]) eyes = knob(mesh, { center: v3(side * .03, .204, .128), out: v3(side, .3, .55), radius: .0145, height: 1.1, round: 7, skin: { Root: 1 }, cell: eyes, texels: 20, paint: (x, y, r) => lay(lay(WHITE, INK, .78 - r, .06), [1, 1, 1], .2 - Math.hypot(x + .2, y - .3), .06) });

  let arm: ReturnType<typeof tube> | undefined, hem: ReturnType<typeof fringe> | undefined, finger: ReturnType<typeof tube> | undefined, feeler: ReturnType<typeof tube> | undefined, leg: ReturnType<typeof tube> | undefined;
  const banded = (t: number, a = 0): RGB => { let c = mix(GLASS, WHITE, smoothstep(.12, .3, t)); c = lay(c, AMBER, .06 - Math.abs(t - .16), .06, .4); c = lay(c, VIOLET, .05 - t, .015); const band = Math.max(...BANDS.map(([from, to]) => Math.min(t - from, to - t))); return lay(c, mix(mix(RED, FLAME, smoothstep(.35, .9, t)), DEEP, .55 * smoothstep(.0, .5, lumps(t * 30, a * 6, 4)) * smoothstep(.01, .03, band)), band, .006); };
  for (const side of [1, -1]) {
    const name = side > 0 ? 'ArmL' : 'ArmR', lift = side > 0 ? 0 : .02, reach = side > 0 ? 1 : .94;
    const points: P3[] = [[side * .035, .145, .05], [side * .2 * reach, .262 + lift, .03], [side * .325 * reach, .235 + lift, .15], [side * .335 * reach, .165 + lift, .315]], line = joints(points), wide = through([.0085, .0095, .018, .023, .026, .026, .029, .027]);
    arm = tube(mesh, { spine: line, wide, sides: 7, rings: [0, .12, .24, line.bends[1] - .03, line.bends[1] + .03, .52, line.bends[2] - .035, line.bends[2] + .035, .8, .92, 1], skin: (t) => between('Root', name, t, .02, .14), texels: arm ?? [30, 260], paint: (t, a) => banded(t, a) });
    for (const out of [v3(side * .8, .6, .1), v3(-side * .75, .1, .75)]) hem = fringe(mesh, { spine: line, out: () => out.clone().normalize(), from: (t) => wide(t) * .85, reach: (t) => .024 * smoothstep(.15, .32, t), cols: [0, .18, line.bends[1], .55, line.bends[2], .85, 1], texels: hem ?? [330, 12], paint: thorns(46, (t) => mix(banded(t), WHITE, .3)), skin: (t) => between('Root', name, t, .02, .14) });
    // (its two fingers, white, red at the root)
    const wrist = line(1), on = wrist.clone().sub(line(.93)).normalize();
    for (const k of [1, -1]) { const tip = wrist.clone().addScaledVector(on, .15 - .012 * (k + 1)).add(v3(-side * .035 + k * .014, -.012, 0)), mid = wrist.clone().lerp(tip, .5).add(v3(k * .012, 0, 0)); finger = limb(mesh, [wrist.clone().addScaledVector(on, -.02), mid, tip].map((p) => p.toArray() as unknown as P3), [.02, .014, .0015], { sides: 5, skin: () => ({ [name]: 1 }), texels: finger ?? [10, 30], paint: (t) => lay(FLAME, WHITE, t - .22, .05) }); }
    // Three feelers a side, long and white.
    for (const [mid, to] of [[[.09, .34, .06], [.2, .44, -.12]], [[.14, .33, .22], [.34, .36, .33]], [[.09, .27, .3], [.13, .1, .5]]] as const) feeler = limb(mesh, [[side * .014, .205, .14], [side * mid[0], mid[1], mid[2]], [side * to[0], to[1], to[2]]], [1, 1, 1], { smooth: 8, sides: 3, skin: (t) => between('Root', side > 0 ? 'FeelerL' : 'FeelerR', t, 0, .25), texels: feeler ?? [6, 60], paint: (t) => lay(WHITE, AMBER, .08 - t, .05, .7) }, (t) => .0062 * (1 - .62 * t));
    // Its walking legs.
    for (const [z, knee, foot] of [[.075, [.14, .185, .14], [.185, 0, .2]], [.03, [.17, .19, .03], [.235, 0, .03]], [-.005, [.155, .2, -.09], [.22, 0, -.16]]] as const) leg = limb(mesh, [[side * .032, .135, z], [side * knee[0], knee[1], knee[2]], [side * (knee[0] * .3 + foot[0] * .7), .09, knee[2] * .3 + foot[2] * .7], [side * foot[0], foot[1], foot[2]]], [.0105, .0075, .006, .0025], { sides: 4, skin: () => ({ Root: 1 }), texels: leg ?? [6, 60], paint: (t) => lay(mix(GLASS, WHITE, smoothstep(.3, .6, t)), VIOLET, .1 - t, .05, .95) });
  }
  return { mesh, bones: [bone('Root', null, 0, .15, 0), bone('Tail', 'Root', 0, .185, -.12), ...[1, -1].flatMap((side) => [bone(side > 0 ? 'ArmL' : 'ArmR', 'Root', side * .035, .145, .05), bone(side > 0 ? 'FeelerL' : 'FeelerR', 'Root', side * .014, .205, .14)])] };
}
