/**
 * Leaf scorpionfish (Taenianotus triacanthus): a thin, flat-sided fish shaped like a leaf. A blunt head with an upturned
 * mouth and a tattered frill over the eye, a deep, compressed body, and one tall, ragged dorsal fin running from the
 * brow to the tail so that the whole fish is a drifting leaf in outline; big rounded pectorals, a small tail. Butter
 * yellow blotched with brown (it is also found pink, white, red or nearly black).
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';
import { leafFin, tube } from './bottom-kit';

const YELLOW = hex('#e8c441'), CREAM = hex('#f3e7b5'), BROWN = hex('#7b4a1c'), RUST = hex('#b8651e'), BELLY = hex('#efdca0');
const MOUTH = hex('#3a2410'), LIP = hex('#c89a38');
const FIN = hex('#e8c040'), FIN_DARK = hex('#8a5420'), FIN_EDGE = hex('#f6edc0'), PECTORAL = hex('#eccb58');
const IRIS = hex('#d8962a'), PUPIL = hex('#05070a');

const rig = SWIM_RIGS['leaf-scorpionfish'] as SharkRig;
const SQUARE = 2.2;

// Body sections: [s, back y, belly y, half width]. Deep and thin, a blunt head, tapering to a short tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .02, -.03, .012],
  [.015, .07, -.06, .028],
  [.04, .105, -.09, .04],
  [.08, .125, -.105, .046],
  [.14, .135, -.115, .05],
  [.22, .13, -.11, .048],
  [.3, .115, -.1, .044],
  [.38, .095, -.085, .038],
  [.46, .075, -.07, .03],
  [.54, .058, -.056, .022],
  [.6, .048, -.048, .018],
  [.65, .044, -.044, .015],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Butter yellow, blotched with brown and rust and paler over the head; a pale belly.
  const blot = (f: number, seed: number) => noise(p.z * f + seed, seed) * noise((p.x * 3 + p.y * 2.4) * f + seed * 2, seed + 5);
  let c = mix(YELLOW, CREAM, .7 * smoothstep(.1, .4, blot(18, 2)) + .5 * (1 - smoothstep(.04, .12, s)));
  c = mix(c, BROWN, .85 * smoothstep(.2, .34, blot(16, 6)));
  c = mix(c, RUST, .6 * smoothstep(.25, .4, blot(26, 9)));
  return mix(c, BELLY, smoothstep(2.1, 2.8, theta));
};

export const LEAF_SCORPIONFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .65, frontDome: .008,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.2, SQUARE], [.65, SQUARE]],
  squareBottom: [[0, 2], [.2, SQUARE], [.65, SQUARE]],
  rings: 48, columnsAbove: 8, columnsBelow: 7,
  boundary: () => 2.2, boundaryGap: .3,
  paint: skin,
};

export function buildLeafScorpionfish() {
  const ctx = sharkContext(LEAF_SCORPIONFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  /** The angle round the body at axial position s of the flank point at height y. */
  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos((up ? 1 : -1) * f ** (SQUARE / 2));
  };

  // A blunt, upturned mouth: the gape rising steeply to the front, edged in a pale lip.
  for (const side of [1, -1]) {
    const gape = [[.005, 1.5], [.03, 1.72], [.07, 1.95], [.12, 2.08], [.16, 2.12]] as const;
    ctx.ribbon(gape.map(([s, t]) => [s, side * t] as const), (t) => .005 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0013);
    ctx.ribbon(gape.map(([s, t]) => [s, side * (t - .18)] as const), (t) => .0025 * (.6 + .4 * Math.sin(Math.PI * t)), LIP, .0011);
  }

  // The dorsal fin: a ragged crest of four lobes from the brow to the tail, as tall as the body is deep, torn at its tips,
  // so the whole fish is a leaf in outline.
  const lobe = (centre: number, half: number, height: number, bone?: string) => ctx.midlineFin({
    le: [[-.012, centre - half], [0, centre - half], [height * .55, centre - half * .75], [height, centre - half * .25]],
    te: [[-.012, centre + half], [0, centre + half], [height * .55, centre + half * .75], [height, centre + half * .25]],
    height, thickness: .006, stations: 7, chordPoints: 5, bone, sink: .02,
    color: (_p, v, u) => mix(mix(FIN, FIN_DARK, .75 * smoothstep(.3, .5, noise(v * 7 + u * 9 + centre * 20, 4))), FIN_EDGE, .55 * smoothstep(.75, 1, v)),
  });
  lobe(.06, .06, .12);
  const dorsal = lobe(.2, .11, .22, 'Dorsal');
  lobe(.35, .11, .2, 'Dorsal');
  lobe(.48, .09, .15, 'Dorsal');
  lobe(.58, .07, .09, 'Dorsal');
  // The anal fin: two lobes beneath.
  const under = (centre: number, half: number, height: number) => ctx.midlineFin({
    le: [[-.012, centre - half], [0, centre - half], [height, centre - half * .3]],
    te: [[-.012, centre + half], [0, centre + half], [height, centre + half * .3]],
    height, thickness: .006, stations: 6, chordPoints: 5, ventral: true, sink: .02,
    color: (_p, v, u) => mix(mix(FIN, FIN_DARK, .6 * smoothstep(.3, .5, noise(v * 7 + u * 9 + centre * 20, 8))), FIN_EDGE, .5 * smoothstep(.75, 1, v)),
  });
  under(.42, .08, .08);
  under(.54, .07, .06);

  // A frill over each eye, and a tassel on the chin.
  for (const side of [1, -1]) {
    const from = ctx.surface(.06, side * .95, 0);
    tube(ctx, [from, from.clone().add(new Vector3(side * .004, .03, -.01)), from.clone().add(new Vector3(side * .01, .05, -.035))],
      (t) => .01 * (1 - t) + .002, () => FIN_DARK, { sides: 5, stations: 4, flat: 1 });
  }

  // Big, rounded pectorals, spread against the bottom, with a pale rim.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .17, theta = side * angle(s, -.03);
    const root = ctx.surface(s, theta, 0);
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.008),
      axis: new Vector3(side * .5, -.1, -.86).normalize(), up: new Vector3(side * .1, 1, 0).normalize(),
      length: .2, half: (t) => .09 * Math.sqrt(Math.max(0, 1 - ((t - .45) / (t > .45 ? .55 : .5)) ** 2)),
      thickness: .005, stations: 9, chordPoints: 8, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t, u) => mix(mix(PECTORAL, FIN_DARK, .7 * smoothstep(.4, .55, noise(t * 9 + u * 11, 3))), FIN_EDGE, .5 * smoothstep(.8, 1, t)),
    });
    pectorals.push(root);
  }
  // Pelvic fins, held out in front like props.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.14, side * 2.6);
    leafFin(ctx, {
      root: ctx.surface(.14, side * 2.6, 0).addScaledVector(normal, -.008),
      axis: new Vector3(side * .35, -.35, -.87).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .1, half: (t) => .02 * Math.min(1, (t + .18) / .4) * (1 - t) ** .8,
      thickness: .005, stations: 5, chordPoints: 5, side, color: () => FIN,
    });
  }

  // A small, rounded tail.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .085, high: axis + .085,
    le: [[axis - .085, .78], [axis - .07, .73], [axis - .05, .69], [axis - .025, .655], [axis, .635], [axis + .025, .655], [axis + .05, .69], [axis + .07, .73], [axis + .085, .78]],
    te: [[axis - .085, .78], [axis - .07, .83], [axis - .05, .85], [axis - .025, .865], [axis, .87], [axis + .025, .865], [axis + .05, .85], [axis + .07, .83], [axis + .085, .78]],
    thickness: (y) => .004 + .007 * Math.max(0, 1 - Math.abs(y - axis) / .09) ** 1.2,
    upperPivot: .035, lowerPivot: .035, stations: 14,
    color: (_p, v, u) => mix(mix(FIN, FIN_DARK, .6 * smoothstep(.4, .55, noise(v * 12 + u * 6, 9))), FIN_EDGE, .5 * smoothstep(.85, 1, u)),
  });

  // A big eye high on the brow, a gold iris round a dark pupil.
  const eyeS = .075, eyeTheta = angle(eyeS, .045);
  ctx.eyes({ s: eyeS, theta: eyeTheta, radius: .03, color: LIP, sink: .3, glint: false });
  ctx.eyes({ s: eyeS, theta: eyeTheta, radius: .024, color: IRIS, sink: .15, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: eyeTheta, radius: .013, color: PUPIL, sink: -.3 });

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
