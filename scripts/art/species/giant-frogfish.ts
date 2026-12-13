/**
 * Giant frogfish (Antennarius commerson): a round, baggy, warty angler. A huge upturned mouth, small eyes high on the head,
 * a short rod on the brow ending in a tuft (the lure), a rounded dorsal fin behind it, a small rounded tail, and
 * hand-like pectoral and pelvic fins it stands and walks on. Orange-yellow, blotched with brown and speckled with
 * dark spots; paler below.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';
import { leafFin, tube } from './bottom-kit';

const ORANGE = hex('#e08a2a'), YELLOW = hex('#f0bc4a'), BROWN = hex('#85411a'), DARK = hex('#2e1a10'), BELLY = hex('#f2cf86');
const MOUTH = hex('#3a1c10'), LIP = hex('#c0762a');
const FIN = hex('#e69a38'), FIN_DARK = hex('#8a461c'), FIN_EDGE = hex('#f4d890'), PECTORAL = hex('#eaa444');
const LURE = hex('#f4e4d0'), LURE_TIP = hex('#e8b0a0'), IRIS = hex('#e8c050'), PUPIL = hex('#05070a');

const rig = SWIM_RIGS['giant-frogfish'] as SharkRig;
const SQUARE = 2.1;

// Body sections: [s, back y, belly y, half width]. A deep, round, baggy body behind a huge head, a short tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .05, -.06, .03],
  [.02, .13, -.11, .08],
  [.05, .19, -.15, .115],
  [.1, .235, -.17, .14],
  [.18, .25, -.18, .15],
  [.27, .24, -.175, .145],
  [.36, .2, -.15, .125],
  [.45, .15, -.11, .09],
  [.52, .105, -.08, .06],
  [.58, .08, -.065, .04],
  [.62, .07, -.06, .03],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Orange-yellow, blotched with brown and speckled with dark, paler on the belly.
  const blot = (f: number, seed: number) => noise(p.z * f + seed, seed) * noise((p.x * 3 + p.y * 2.4) * f + seed * 2, seed + 5);
  let c = mix(ORANGE, YELLOW, .75 * smoothstep(.15, .4, blot(15, 3)));
  c = mix(c, BROWN, .8 * smoothstep(.2, .34, blot(13, 7)));
  c = mix(c, DARK, .8 * smoothstep(.42, .55, blot(34, 11)));
  return mix(c, BELLY, smoothstep(2.0, 2.7, theta));
};

export const GIANT_FROGFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .62, frontDome: .015,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.2, SQUARE], [.62, SQUARE]],
  squareBottom: [[0, 2], [.2, SQUARE], [.62, SQUARE]],
  rings: 48, columnsAbove: 8, columnsBelow: 7,
  boundary: () => 2.2, boundaryGap: .3,
  paint: skin,
};

export function buildGiantFrogfish() {
  const ctx = sharkContext(GIANT_FROGFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  /** The angle round the body at axial position s of the flank point at height y. */
  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos((up ? 1 : -1) * f ** (SQUARE / 2));
  };

  // A huge mouth, turned up: the gape rises steeply to the snout, a dark line edged in a ruddy lip.
  for (const side of [1, -1]) {
    const gape = [[.006, 1.45], [.04, 1.7], [.1, 1.95], [.17, 2.1], [.24, 2.18]] as const;
    ctx.ribbon(gape.map(([s, t]) => [s, side * t] as const), (t) => .011 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0013);
    ctx.ribbon(gape.map(([s, t]) => [s, side * (t - .17)] as const), (t) => .005 * (.6 + .4 * Math.sin(Math.PI * t)), LIP, .0011);
  }
  const cy = ctx.center(.02);
  tube(ctx, [new Vector3(.08, cy - .035, ctx.z(.045)), new Vector3(.035, cy - .015, ctx.z(-.012)), new Vector3(-.035, cy - .015, ctx.z(-.012)), new Vector3(-.08, cy - .035, ctx.z(.045))],
    (t) => .008 + .026 * Math.sin(Math.PI * t) ** .6, () => LIP, { sides: 7, stations: 10 });

  // The lure: a short rod on the brow ending in a pale tuft.
  const top = new Vector3(0, ctx.yTop(.07) - .01, ctx.z(.07));
  tube(ctx, [top, top.clone().add(new Vector3(0, .07, -.01)), top.clone().add(new Vector3(0, .12, .03)), top.clone().add(new Vector3(0, .13, .05))],
    (t) => .005 * (1 - .4 * t) + .001, (t) => mix(FIN_DARK, LURE, t), { sides: 5, stations: 7 });
  const tip = top.clone().add(new Vector3(0, .13, .05));
  tube(ctx, [tip.clone().add(new Vector3(0, -.01, -.02)), tip.clone().add(new Vector3(0, .005, .0)), tip.clone().add(new Vector3(0, .02, .025))],
    (t) => .006 + .014 * Math.sin(Math.PI * t) ** .7, (t) => mix(LURE, LURE_TIP, t), { sides: 6, stations: 6 });

  // A rounded dorsal fin behind the head, and a smaller anal fin.
  const finColor = (v: number, u: number, seed: number) => mix(mix(FIN, FIN_DARK, .8 * smoothstep(.35, .5, noise(v * 8 + u * 10, seed))), FIN_EDGE, .5 * smoothstep(.8, 1, v));
  const dorsal = ctx.midlineFin({
    le: [[-.012, .2], [0, .205], [.05, .215], [.1, .26], [.14, .34], [.15, .4]],
    te: [[-.012, .6], [0, .595], [.05, .585], [.1, .55], [.14, .48], [.15, .42]],
    height: .15, thickness: .01, stations: 10, chordPoints: 6, bone: 'Dorsal',
    color: (_p, v, u) => finColor(v, u, 4),
  });
  ctx.midlineFin({
    le: [[-.012, .38], [0, .385], [.04, .4], [.07, .44], [.08, .48]],
    te: [[-.012, .6], [0, .595], [.04, .585], [.07, .54], [.08, .5]],
    height: .08, thickness: .008, stations: 7, chordPoints: 6, ventral: true,
    color: (_p, v, u) => finColor(v, u, 8),
  });

  // The "hands": thick-armed pectorals held forward and out, ending in a rounded, spotted fan, and small pelvics below.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .22, theta = side * angle(s, -.06);
    const root = ctx.surface(s, theta, 0);
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.012),
      axis: new Vector3(side * .55, -.3, -.75).normalize(), up: new Vector3(side * .2, 1, 0).normalize(),
      length: .24, half: (t) => .09 * Math.sqrt(Math.max(0, 1 - ((t - .6) / (t > .6 ? .4 : .62)) ** 2)) + .012,
      thickness: .014, stations: 9, chordPoints: 8, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t, u) => mix(mix(PECTORAL, FIN_DARK, .8 * smoothstep(.4, .52, noise(t * 12 + u * 14, 2))), FIN_EDGE, .6 * smoothstep(.85, 1, t)),
    });
    pectorals.push(root);
    const normal = ctx.normal(.14, side * 2.7);
    leafFin(ctx, {
      root: ctx.surface(.14, side * 2.7, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .3, -.5, -.8).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .12, half: (t) => .026 * Math.min(1, (t + .2) / .4) * (1 - .4 * t),
      thickness: .01, stations: 5, chordPoints: 5, side, color: () => FIN,
    });
  }

  // A small rounded tail.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .1, high: axis + .1,
    le: [[axis - .1, .76], [axis - .085, .71], [axis - .06, .67], [axis - .03, .635], [axis, .615], [axis + .03, .635], [axis + .06, .67], [axis + .085, .71], [axis + .1, .76]],
    te: [[axis - .1, .76], [axis - .085, .8], [axis - .06, .83], [axis - .03, .85], [axis, .855], [axis + .03, .85], [axis + .06, .83], [axis + .085, .8], [axis + .1, .76]],
    thickness: (y) => .005 + .01 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 14,
    color: (_p, v, u) => finColor(u, v, 12),
  });

  // Small eyes high on the head, a gold iris round a dark pupil.
  const eyeS = .15, eyeTheta = .75;
  ctx.eyes({ s: eyeS, theta: eyeTheta, radius: .028, color: LIP, sink: .3, glint: false });
  ctx.eyes({ s: eyeS, theta: eyeTheta, radius: .02, color: IRIS, sink: .15, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: eyeTheta, radius: .011, color: PUPIL, sink: -.3 });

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
