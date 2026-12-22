/**
 * Christmas tree worms (Spirobranchus giganteus) in a head of brain coral: each worm shows a pair of little fir trees, a feathery ruffle wound five times up a striped stem, wide
 * at the foot and coming to a point, its rays tipped with white; the stopper of its tube, pink, between them. Three worms, each its own colour.
 * Traced from photographs of their side and from above.
 *
 * Model space: the coral's foot at y = 0. Each worm hangs from a bone of its own at the mouth of its tube, so that it can snap back in.
 */
import { Vector3 } from 'three';
import { hex, MeshBuilder, mix, smoothstep, TAU, type RGB, type RGBA } from './kit';
import { lay, lumps, mottle } from './draw';
import { bone, fringe, knob, limb, through, tube, v3, type MacroDesign, type P3 } from './macro-kit';

const WHITE = hex('#fffaf0'), INK = hex('#2a1016'), PINK = hex('#ff9f8c'), CORAL = hex('#c9a53e'), GROOVE = hex('#857a2a'), SAND = hex('#ecd58a');
/** Where each worm's tube opens on the coral (x, z), how tall it stands, which way its pair spreads (rad), its rays' colour, and the shade near the stem. */
const WORMS: readonly (readonly [x: number, z: number, tall: number, turn: number, ray: RGB, root: RGB])[] = [
  [.0, .19, .4, .15, hex('#f2521f'), hex('#8e1a14')], [-.21, -.05, .37, .5, hex('#3f63e8'), hex('#23207c')], [.2, -.07, .39, -.5, hex('#ffc02a'), hex('#a3560c')],
];
const WIDE = .41, HIGH = .235;
const domeAt = (x: number, z: number) => HIGH * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (WIDE * WIDE)) ** .9);

export function buildChristmasTreeWorm(): MacroDesign {
  const mesh = new MeshBuilder(), rise = through([1, .985, .93, .82, .64, .4, .0001]);
  // The coral: a low dome of winding ridges, golden, green in the grooves.
  tube(mesh, {
    spine: (t) => v3(.012 * Math.sin(t * 5), t * HIGH, 0), up: v3(0, 0, 1), wide: (t) => WIDE * rise(t), deep: (t) => WIDE * .95 * rise(t), swell: (t, a) => 1 + .035 * Math.sin(a * TAU * 3 + 1) + .02 * Math.sin(a * TAU * 5 + t * 6), sides: 22, rings: [0, .2, .42, .62, .78, .9, .97, 1], skin: () => ({ Root: 1 }), texels: [500, 150],
    paint: (_t, _a, p) => { const r = Math.hypot(p.x, p.z) + p.y * .55, a = Math.atan2(p.x, p.z), maze = Math.sin(98 * r + 7 * lumps(p.x * 4.6 + 3, p.z * 4.6 + p.y * 3, 3) + 2.2 * lumps(p.x * 11, p.z * 11 + p.y * 8, 5) + a); const c = mix(GROOVE, CORAL, smoothstep(-.95, -.3, maze)); return mix(c, SAND, (.7 * smoothstep(.1, .9, maze)) * (.75 + .25 * mottle(p.x * 40, p.z * 40, 8))); },
  });

  let stem: ReturnType<typeof tube> | undefined, lid: ReturnType<typeof knob> | undefined, collar: ReturnType<typeof tube> | undefined;
  WORMS.forEach(([x, z, tall, turn, ray, root], w) => {
    const name = `Worm${w + 1}`, foot = v3(x, domeAt(x, z) - .012, z), lean = v3(x * 1.1, 1, z * 1.1 + .12).normalize(), apart = v3(Math.cos(turn), 0, Math.sin(turn)).addScaledVector(lean, -v3(Math.cos(turn), 0, Math.sin(turn)).dot(lean)).normalize();
    /** One turn of the ruffle, seen flat: fine rays from the stem, clear between them toward the edge, their tips white. */
    let ruffle: ReturnType<typeof fringe> | undefined;
    const feather = (t: number, h: number): RGBA => { const k = t * 34, beam = Math.abs((k % 1) - .5) * 2, open = smoothstep(.68, 1, h) * .7; let c = mix(root, ray, smoothstep(.12, .5, h)); c = mix(c, root, .5 * smoothstep(.45, .95, beam)); c = lay(c, WHITE, h - .84 + .06 * Math.sin(Math.floor(k) * 5.1), .05, .95); return [...c, smoothstep(-.12, .12, 1 - open - beam) * smoothstep(1, .97, h - .04 * Math.sin(Math.floor(k) * 3.3))]; };
    for (const k of [1, -1]) {
      const axis = lean.clone().addScaledVector(apart, k * .4).normalize(), from = foot.clone().addScaledVector(apart, k * .035), side = apart.clone().addScaledVector(axis, -apart.dot(axis)).normalize(), round = axis.clone().cross(side), TURNS = 5;
      const dir = (a: number) => side.clone().multiplyScalar(Math.cos(a)).addScaledVector(round, Math.sin(a) * k), wide = (s: number) => tall * (.42 * (1 - s) ** .8 + .05);
      const cone = (s: number) => from.clone().addScaledVector(axis, tall * (.1 + .9 * s));
      for (let turnNo = 0; turnNo < TURNS; turnNo++) ruffle = fringe(mesh, { spine: (t) => cone((turnNo + t) / TURNS), out: (t) => dir((turnNo + t) * TAU + w).addScaledVector(axis, .3 - .22 * Math.cos(t * TAU * 3) * .3).normalize(), reach: (t) => wide((turnNo + t) / TURNS), cols: turnNo > 3 ? 8 : 11, texels: ruffle ?? [260, 40], paint: feather, skin: () => ({ [name]: 1 }) });
      stem = limb(mesh, [from.clone().addScaledVector(axis, -.02), from.clone().addScaledVector(axis, tall * .5), from.clone().addScaledVector(axis, tall * .99)].map((p) => p.toArray() as unknown as P3), [tall * .055, tall * .04, tall * .01], { sides: 5, up: new Vector3(0, 0, 1), skin: () => ({ [name]: 1 }), texels: stem ?? [24, 80], paint: (t, a) => lay(INK, WHITE, Math.sin(t * 31 + a * TAU) - .1, .25) });
    }
    // The mouth of its tube, and the stopper standing beside the trees.
    collar = tube(mesh, { spine: (t) => foot.clone().addScaledVector(lean, -.01 + .05 * t), up: v3(0, 0, 1), wide: (t) => .034 + .008 * t, rings: 1, sides: 8, skin: () => ({ Root: 1 }), texels: collar ?? [12, 12], paint: (t) => mix(CORAL, WHITE, .2 + .5 * t) });
    const front = lean.clone().cross(apart).multiplyScalar(-1); if (front.z < 0) front.negate();
    limb(mesh, [foot.clone(), foot.clone().addScaledVector(front, .05).addScaledVector(lean, .045)].map((p) => p.toArray() as unknown as P3), [.012, .012], { sides: 4, up: v3(1, 0, 0), skin: () => ({ [name]: 1 }), texels: [4, 4], paint: () => PINK });
    lid = knob(mesh, { center: foot.clone().addScaledVector(front, .052).addScaledVector(lean, .045), out: front.clone().add(lean), radius: .034, height: .45, round: 9, skin: { [name]: 1 }, cell: lid, texels: 24, paint: (_x, _y, r) => lay(mix(PINK, hex('#e8553e'), smoothstep(.2, .8, r)), WHITE, r - .82, .08) });
  });
  return { mesh, bones: [bone('Root', null, 0, 0, 0), ...WORMS.map(([x, z], i) => bone(`Worm${i + 1}`, 'Root', x, domeAt(x, z) - .012, z))] };
}
