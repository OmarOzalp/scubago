/**
 * Hairy squat lobster (Lauriea siagiani): a fingernail of a creature, a flat pink oval striped across with violet, two long spotted arms with slim violet pincers held out before
 * it, small orange eyes, three pairs of short violet-striped legs, and long pale hairs standing out all over it like a brush. Traced from photographs of its front and its back.
 */
import { Vector3 } from 'three';
import { hex, MeshBuilder, mix, smoothstep, TAU, type RGB, type RGBA } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { between, blunted, bone, down, fringe, hairs, joints, knob, limb, through, tube, v3, type MacroDesign, type P3 } from './macro-kit';

const PINK = hex('#ff9fae'), PEACH = hex('#ffc2ae'), ROSE = hex('#f0709a'), PURPLE = hex('#a32ad6'), VIOLET = hex('#7a1fc0'), DARK = hex('#4a0f6e'), HAIR = hex('#fff3dc'), ORANGE = hex('#ff7a1c'), INK = hex('#1a0a14');

/** Ribs from the face back (z): the back's height, the belly's, half the width. */
const RIBS: readonly (readonly [z: number, top: number, under: number, wide: number])[] = [
  [.15, .115, .085, .05], [.13, .132, .07, .088], [.09, .15, .055, .112], [.03, .165, .045, .132], [-.04, .168, .04, .14], [-.1, .155, .04, .13], [-.155, .128, .045, .1], [-.19, .098, .055, .056],
];
const places = RIBS.map((r) => (RIBS[0][0] - r[0]) / .34), top = through(RIBS.map((r) => r[1]), places), under = through(RIBS.map((r) => r[2]), places), half = through(RIBS.map((r) => r[3]), places);

export function buildHairySquatLobster(): MacroDesign {
  const mesh = new MeshBuilder(), zAt = (t: number) => .15 - .34 * t, middle = (t: number) => .62 * top(t) + .38 * under(t);
  const shell = (t: number, w: number): RGB => {
    let c = mix(PEACH, PINK, .5 + .5 * mottle(t * 9, w * 6, 3)); c = mix(c, ROSE, .4 * smoothstep(.55, 1, w));
    // Fine violet ridges across it, broken; a strong bar over the brow; a stripe down each side.
    const ridge = Math.abs(((t * 9 + .25 * Math.sin(w * 9)) % 1) - .5); c = lay(c, PURPLE, .13 - ridge - .1 * smoothstep(-.1, .5, lumps(w * 14, Math.floor(t * 9 + .25 * Math.sin(w * 9)) * 3.1, 4)), .06, .85);
    c = lay(c, VIOLET, .045 - Math.abs(t - .11 - .05 * w), .012, .95); c = lay(c, VIOLET, .03 - Math.abs(w - .5 - .03 * Math.sin(t * 20)), .015, .85 * smoothstep(.9, .6, t));
    const dot = scattered(t * 14, w * 12, 6, .9); return dot.own > .5 && w > .5 ? lay(c, DARK, .2 - dot.near, .06) : c;
  };
  tube(mesh, { spine: (t) => v3(0, middle(t), zAt(t)), deep: (t) => (top(t) - under(t)) * .5 * blunted(t, .05, .05) + 1e-7, wide: (t) => half(t) * blunted(t, .05, .05) + 1e-7, sides: 14, mirrored: true, texels: [130, 190], rings: [0, .02, .06, .14, .26, .4, .55, .7, .82, .92, .98, 1], skin: () => ({ Root: 1 }), paint: (t, a) => shell(t, down(a)) });

  // The hairs: tufts across the back in rows, leaning back a little, and a brush round its edge.
  const strand = (count: number, seed: number) => (t: number, h: number): RGBA => [...mix(mix(PINK, HAIR, smoothstep(0, .25, h)), HAIR, .5), smoothstep(-.05, .05, hairs(t, h, count, seed, .17 + .0014 * (60 - count) ** 1.02))];
  let row: ReturnType<typeof fringe> | undefined, armHair: ReturnType<typeof fringe> | undefined;
  for (const t of [.14, .4, .66, .88]) {
    const over = (u: number) => (u - .5) * Math.PI * .92;
    row = fringe(mesh, { spine: (u) => v3(Math.sin(over(u)) * half(t), middle(t) + Math.cos(over(u)) * (top(t) - under(t)) * .47, zAt(t)), out: (u) => v3(Math.sin(over(u)) * 1.1, Math.cos(over(u)), -.55 + .9 * (.5 - t)).normalize(), reach: () => .115, cols: 7, texels: row ?? [200, 60], paint: strand(20, 1), skin: () => ({ Root: 1 }) });
  }
  fringe(mesh, { spine: (u) => { const a = TAU * (u * .74 + .13); return v3(Math.sin(a) * .128, .085, -.02 + Math.cos(a) * .16); }, out: (u) => { const a = TAU * (u * .74 + .13); return v3(Math.sin(a), .22, Math.cos(a)).normalize(); }, reach: () => .11, cols: 12, texels: [300, 56], paint: strand(58, 4), skin: () => ({ Root: 1 }) });

  let arm: ReturnType<typeof tube> | undefined, finger: ReturnType<typeof tube> | undefined, leg: ReturnType<typeof tube> | undefined, eyes: ReturnType<typeof knob> | undefined;
  /** Pink, spotted with dark violet in rows, violet stripes along it. */
  const spotted = (t: number, a: number): RGB => {
    let c = mix(PINK, PEACH, .4 + .4 * lumps(t * 6, a * 6, 3)); const stripe = Math.min(...[.08, .92, .5].map((at) => Math.abs(a - at - .02 * Math.sin(t * 30)))); c = lay(c, PURPLE, .05 - stripe, .025, .8 * smoothstep(-.6, .1, Math.sin(t * 34 + a * 6)));
    const spot = scattered(t * 15, a * 6, 7, .75); c = lay(c, DARK, .27 - spot.near, .07); return lay(c, VIOLET, Math.max(.03 - Math.abs(t - .36), .025 - Math.abs(t - .64), t - .985), .015, .85);
  };
  for (const side of [1, -1]) {
    const name = side > 0 ? 'ArmL' : 'ArmR', points: P3[] = side > 0 ? [[.066, .1, .1], [.125, .15, .235], [.185, .128, .345], [.215, .09, .475]] : [[-.066, .1, .1], [-.15, .145, .22], [-.165, .12, .34], [-.125, .085, .465]];
    const line = joints(points), wide = through([.024, .031, .034, .033, .037, .041, .038, .03]);
    arm = tube(mesh, { spine: line, wide, sides: 8, rings: [0, .14, line.bends[1] - .03, line.bends[1] + .03, line.bends[2] - .03, line.bends[2] + .03, .85, 1], skin: (t) => between('Root', name, t, .02, .15), texels: arm ?? [70, 190], paint: spotted });
    for (const turn of [0, 1, 2, 3]) { const a = TAU * (turn / 4 + .125); armHair = fringe(mesh, { spine: line, out: (t) => { const along = line(Math.min(1, t + .02)).sub(line(Math.max(0, t - .02))).normalize(), across = new Vector3(0, 1, 0).cross(along).normalize(), up = along.clone().cross(across); return up.multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a)).addScaledVector(along, .35).normalize(); }, from: (t) => wide(t) * .8, reach: () => .09, cols: [0, line.bends[1], line.bends[2], 1], texels: armHair ?? [230, 48], paint: strand(34, 9), skin: (t) => between('Root', name, t, .02, .15) }); }
    const wrist = line(1), on = wrist.clone().sub(line(.9)).normalize(), across = new Vector3(0, 1, 0).cross(on).normalize();
    for (const k of [1, -1]) { const at = (d: number, w: number) => wrist.clone().addScaledVector(on, d).addScaledVector(across, k * w).toArray() as unknown as P3; finger = limb(mesh, [at(-.03, .009), at(.05, .026), at(.145, .024 + .009 * k)], [.022, .0135, .002], { sides: 6, skin: () => ({ [name]: 1 }), texels: finger ?? [20, 40], paint: (t) => mix(mix(ROSE, PURPLE, .35), VIOLET, smoothstep(.15, .8, t)) }); }
    for (const [z, out, ahead] of [[.05, .27, .13], [-.03, .29, .0], [-.1, .25, -.13]] as const) {
      leg = limb(mesh, [[side * .1, .085, z], [side * (.1 + out * .36), .145, z + ahead * .4], [side * (.1 + out * .62), .075, z + ahead * .75], [side * (.1 + out * .84), .004, z + ahead]], [.017, .0165, .0135, .003], { sides: 6, skin: () => ({ Root: 1 }), texels: leg ?? [24, 90], paint: (t, a) => { let c = mix(PINK, PEACH, .3); c = lay(c, PURPLE, .16 - Math.abs(((a * 2) % 1) - .5) + .3 * smoothstep(.6, .8, t), .06); return lay(c, VIOLET, t - .72, .05); } });
      const line2 = joints([[side * .1, .1, z], [side * (.1 + out * .36), .16, z + ahead * .4], [side * (.1 + out * .7), .07, z + ahead * .8]]); fringe(mesh, { spine: line2, out: () => v3(side * .25, 1, -.1).normalize(), reach: () => .075, cols: 2, texels: armHair!, skin: () => ({ Root: 1 }) });
    }
    eyes = knob(mesh, { center: v3(side * .058, .128, .142), out: v3(side * .3, .5, 1), radius: .0165, height: 1.1, round: 8, skin: { Root: 1 }, cell: eyes, texels: 24, paint: (x, y, r) => lay(lay(lay(PURPLE, ORANGE, .85 - r, .06), INK, .36 - Math.abs(y) - .3 * Math.abs(x), .06), [1, 1, 1], .17 - Math.hypot(x + .25, y - .4), .05) });
    limb(mesh, [[side * .03, .105, .145], [side * .05, .13, .19], [side * .1, .16, .23]], [.007, .005, .001], { sides: 4, skin: () => ({ Root: 1 }), texels: [6, 20], paint: (t) => mix(VIOLET, ROSE, t) });
  }
  // The little beak between its eyes, violet.
  limb(mesh, [[0, .125, .13], [0, .128, .165], [0, .122, .195]], [.022, .016, .002], { sides: 6, flat: .5, skin: () => ({ Root: 1 }), texels: [16, 20], paint: (t) => mix(VIOLET, PURPLE, t) });
  return { mesh, bones: [bone('Root', null, 0, .09, 0), bone('ArmL', 'Root', .066, .1, .1), bone('ArmR', 'Root', -.066, .1, .1)] };
}
