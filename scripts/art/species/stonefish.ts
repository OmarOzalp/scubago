/**
 * Reef stonefish (Synanceia verrucosa): a heavy, lumpy fish that looks like a rock. A huge, bony head with a big
 * upturned mouth and tiny eyes set high on it, a thick body tapering to a short rounded tail, a long, low dorsal fin
 * of stout spines buried in warty skin, and big fan pectorals. Mottled grey-brown and olive, patched with rust, ochre
 * and pale lichen-like grey; a paler, pinkish belly.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, curve, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';
import { leafFin, tube } from './bottom-kit';

const BASE = hex('#7a6d58'), DARK = hex('#3e362b'), RUST = hex('#9a5a36'), OCHRE = hex('#b49a58'), LICHEN = hex('#a9a595'), BELLY = hex('#b8a68c');
const MOUTH = hex('#2a1e18'), LIP = hex('#8f7c64');
const FIN = hex('#6e6250'), FIN_EDGE = hex('#c0a46a'), PECTORAL = hex('#8a7a60');
const IRIS = hex('#b8863a'), PUPIL = hex('#05070a');

const unit = (x: number, seed: number) => (noise(x, seed) + 1) / 2;
const rig = SWIM_RIGS['stonefish'] as SharkRig;
const SQUARE = 2.3;

// Body sections: [s, back y, belly y, half width]. A huge head, a thick body, a short tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .04, -.05, .035],
  [.02, .11, -.09, .09],
  [.05, .17, -.12, .125],
  [.1, .215, -.135, .155],
  [.18, .235, -.14, .165],
  [.28, .225, -.135, .155],
  [.4, .19, -.115, .13],
  [.52, .15, -.095, .1],
  [.62, .115, -.078, .07],
  [.7, .085, -.064, .048],
  [.76, .066, -.054, .036],
  [.8, .058, -.05, .03],
];
// Lumpy: the back and sides bulge and dip a little from one section to the next, as a rock's do.
const lump = (s: number) => (s > .06 && s < .72 ? .011 * noise(s * 13, 5) : 0);
const rows = Array.from({ length: 30 }, (_, i) => {
  const s = i * .8 / 29, at = curve(SECTIONS.map((r) => [r[0], r[1]] as const)), under = curve(SECTIONS.map((r) => [r[0], r[2]] as const)), wide = curve(SECTIONS.map((r) => [r[0], r[3]] as const));
  return [s, at(s) + lump(s), under(s) - .6 * lump(s + .02), wide(s) * (1 + 1.6 * lump(s + .03))] as const;
});
const column = (pick: (row: readonly number[]) => number) => rows.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Lichen-like blotches: dark base patches, with rust, ochre and pale grey ones, a paler belly.
  const blot = (f: number, seed: number) => noise(p.z * f + seed, seed) * noise((p.x * 3.2 + p.y * 2.6) * f + seed * 2, seed + 5);
  let c = mix(BASE, DARK, .8 * smoothstep(.22, .34, blot(22, 3)));
  c = mix(c, RUST, .75 * smoothstep(.24, .36, blot(17, 7)));
  c = mix(c, OCHRE, .6 * smoothstep(.26, .38, blot(30, 11)));
  c = mix(c, LICHEN, .7 * smoothstep(.24, .36, blot(36, 15)));
  return mix(c, BELLY, smoothstep(2, 2.7, theta));
};

export const STONEFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .8, frontDome: .015,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.2, SQUARE], [.8, SQUARE]],
  squareBottom: [[0, 2], [.2, SQUARE], [.8, SQUARE]],
  rings: 64, columnsAbove: 8, columnsBelow: 7,
  boundary: () => 2.2, boundaryGap: .3,
  paint: skin,
};

export function buildStonefish() {
  const ctx = sharkContext(STONEFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  /** The angle round the body at axial position s of the flank point at height y. */
  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos((up ? 1 : -1) * f ** (SQUARE / 2));
  };

  // A huge mouth, turned up: the gape rises steeply to the front, a dark line edged in a pale lip, over a jutting chin.
  for (const side of [1, -1]) {
    const gape = [[.006, 1.5], [.04, 1.72], [.09, 1.95], [.16, 2.1], [.22, 2.16]] as const;
    ctx.ribbon(gape.map(([s, t]) => [s, side * t] as const), (t) => .009 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0013);
    ctx.ribbon(gape.map(([s, t]) => [s, side * (t - .16)] as const), (t) => .004 * (.6 + .4 * Math.sin(Math.PI * t)), LIP, .0011);
  }
  const cy = ctx.center(.02);
  tube(ctx, [new Vector3(.07, cy - .02, ctx.z(.04)), new Vector3(.03, cy - .005, ctx.z(-.012)), new Vector3(-.03, cy - .005, ctx.z(-.012)), new Vector3(-.07, cy - .02, ctx.z(.04))],
    (t) => .006 + .024 * Math.sin(Math.PI * t) ** .6, () => LIP, { sides: 7, stations: 10 });

  // Warts: pale, rust and ochre knobs scattered over the head and back, and a ridge of short, ragged dorsal spines.
  for (let i = 0; i < 36; i++) {
    const s = .08 + .6 * unit(i * 3.7, 21), theta = .1 + 1.9 * unit(i * 5.3, 33);
    const side = i % 2 ? 1 : -1;
    ctx.spot(s, side * theta, .006 + .008 * unit(i * 7.1, 55), mix(BASE, [LICHEN, OCHRE, DARK][i % 3], .6), 1.2, .0025);
  }
  const dorsal = ctx.midlineFin({
    le: [[-.012, .16], [0, .165], [.018, .19], [.034, .26], [.046, .4], [.05, .56], [.046, .66], [.034, .72]],
    te: [[-.012, .76], [0, .755], [.014, .745], [.03, .74], [.046, .73], [.034, .72]],
    height: .035, thickness: .012, stations: 14, chordPoints: 6, bone: 'Dorsal',
    color: (_p, v) => mix(BASE, FIN_EDGE, .3 * smoothstep(.6, 1, v)),
  });
  for (let i = 0; i < 13; i++) {
    const s = .16 + .55 * i / 12, base = new Vector3(0, ctx.yTop(s) - .006, ctx.z(s)), h = .03 + .022 * unit(i * 2.3, 9);
    tube(ctx, [base, base.clone().add(new Vector3(0, h * .6, -.006)), base.clone().add(new Vector3(0, h, -.014))],
      (t) => .011 * (1 - t) ** .8 + .001, (t) => mix(DARK, FIN_EDGE, t), { sides: 5, stations: 3 });
  }
  const finColor = (v: number, u: number) => mix(mix(FIN, RUST, .4 * smoothstep(.4, .7, noise(v * 8 + u * 12, 5))), FIN_EDGE, .4 * smoothstep(.7, 1, v));
  ctx.midlineFin({
    le: [[-.012, .5], [0, .505], [.012, .54], [.024, .6], [.028, .68], [.02, .74]],
    te: [[-.012, .78], [0, .775], [.01, .765], [.018, .755], [.02, .74]],
    height: .03, thickness: .008, stations: 8, chordPoints: 6, ventral: true,
    color: (_p, v, u) => finColor(v, u),
  });

  // Big, rounded fan pectorals held out low on either side, the edge frilled with pale.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .26, theta = side * angle(s, -.035);
    const root = ctx.surface(s, theta, 0);
    const yaw = .55;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.012),
      axis: new Vector3(side * Math.sin(yaw), -.05, -Math.cos(yaw)).normalize(), up: new Vector3(side * .2, 1, 0).normalize(),
      length: .21, half: (t) => .085 * Math.sqrt(Math.max(0, 1 - ((t - .45) / (t > .45 ? .55 : .5)) ** 2)),
      thickness: .009, stations: 9, chordPoints: 8, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t, u) => mix(mix(PECTORAL, RUST, .35 * smoothstep(.4, .7, noise(t * 10 + u * 7, 9))), FIN_EDGE, .6 * smoothstep(.8, 1, t)),
    });
    pectorals.push(root);
  }
  // Short pelvics under the chin.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.2, side * 2.7);
    leafFin(ctx, {
      root: ctx.surface(.2, side * 2.7, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .15, -.3, -.9).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .08, half: (t) => .02 * Math.min(1, (t + .18) / .4) * (1 - t) ** .8,
      thickness: .007, stations: 5, chordPoints: 5, side, color: () => FIN,
    });
  }

  // A short rounded tail, banded with dark.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .12, high: axis + .12,
    le: [[axis - .12, .98], [axis - .1, .93], [axis - .07, .87], [axis - .035, .825], [axis, .8], [axis + .035, .825], [axis + .07, .87], [axis + .1, .93], [axis + .12, .98]],
    te: [[axis - .12, .98], [axis - .1, 1.02], [axis - .07, 1.05], [axis - .035, 1.065], [axis, 1.07], [axis + .035, 1.065], [axis + .07, 1.05], [axis + .1, 1.02], [axis + .12, .98]],
    thickness: (y) => .006 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .13) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 16,
    color: (_p, v, u) => mix(mix(FIN, DARK, .6 * smoothstep(.55, .62, Math.sin(u * 14 + v * 2) * .5 + .5)), FIN_EDGE, .5 * smoothstep(.85, 1, u)),
  });

  // Tiny eyes high on the head, each on a little knob, looking up.
  const eyeS = .12;
  ctx.eyes({ s: eyeS, theta: .62, radius: .026, color: LIP, sink: .2, glint: false });
  ctx.eyes({ s: eyeS, theta: .6, radius: .017, color: IRIS, sink: .1, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: .6, radius: .01, color: PUPIL, sink: -.3 });

  ctx.spineBones();
  bones.push(
    { name: 'TailUpper', parent: 'Tail', position: tail.upper },
    { name: 'TailLower', parent: 'Tail', position: tail.lower },
    { name: 'Dorsal', parent: rig.dorsalParent, position: dorsal.base },
    { name: 'PectoralL', parent: 'Root', position: pectorals[0] },
    { name: 'PectoralR', parent: 'Root', position: pectorals[1] },
  );
  return { mesh, bones };
}
