/**
 * Crocodilefish (Cymbacephalus beauforti): a long, flat ambusher. A broad, flat, crocodile-like head a third of its
 * length with bony ridges and a wide mouth, two raised eyes each with a fringed lappet over the iris, a long, low,
 * tapering body, a low spiny first dorsal and a longer soft second, big fan pectorals, and a rounded, banded tail.
 * Sandy brown and grey, mottled and barred with dark brown; the pectorals and tail spotted and banded.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';
import { leafFin, tube } from './bottom-kit';

const SAND = hex('#a89a74'), DARK = hex('#4a3a26'), PALE = hex('#d4c8a4'), RUSTY = hex('#8a5e34'), BELLY = hex('#d8cdb0');
const MOUTH = hex('#3a2418'), LIP = hex('#c4b48c');
const FIN = hex('#a8986e'), FIN_DARK = hex('#4e3e2a'), FIN_EDGE = hex('#e0d4b0'), PECTORAL = hex('#b0a07a');
const IRIS = hex('#c8a850'), PUPIL = hex('#05070a');

const rig = SWIM_RIGS['crocodilefish'] as SharkRig;
const SQUARE = 2.8;

// Body sections: [s, back y, belly y, half width]. Flat and broad: a wide, depressed head tapering back to a slim stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .012, -.014, .03],
  [.02, .034, -.032, .075],
  [.06, .044, -.04, .118],
  [.12, .05, -.045, .145],
  [.2, .052, -.046, .145],
  [.3, .05, -.045, .125],
  [.42, .046, -.042, .098],
  [.55, .04, -.038, .072],
  [.68, .034, -.033, .052],
  [.8, .029, -.029, .036],
  [.9, .025, -.025, .026],
  [.95, .023, -.023, .021],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Sandy, mottled with dark brown and pale grey, crossed by broken dark bars on the back and tail stock.
  const blot = (f: number, seed: number) => noise(p.z * f + seed, seed) * noise((p.x * 3 + p.y * 2.4) * f + seed * 2, seed + 5);
  let c = mix(SAND, PALE, .8 * smoothstep(.15, .38, blot(22, 3)));
  c = mix(c, DARK, .8 * smoothstep(.22, .36, blot(20, 7)));
  c = mix(c, RUSTY, .55 * smoothstep(.28, .42, blot(28, 11)));
  const bar = smoothstep(.55, .75, Math.sin(p.z * 26) * .5 + .5) * smoothstep(.06, .18, s) * (1 - smoothstep(1.3, 1.9, theta));
  c = mix(c, DARK, .5 * bar);
  return mix(c, BELLY, smoothstep(1.9, 2.5, theta));
};

export const CROCODILEFISH: SharkDesign = {
  rig, nose: .5, bodyEnd: .95, frontDome: .012,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.1, SQUARE], [.95, SQUARE]],
  squareBottom: [[0, 2], [.1, SQUARE], [.95, SQUARE]],
  ridges: [
    { angle: .5, height: [[0, 0], [.04, .004], [.12, .012], [.22, .01], [.3, 0]] },
    { angle: 1.0, height: [[0, 0], [.06, .003], [.14, .008], [.24, .006], [.3, 0]] },
  ],
  rings: 56, columnsAbove: 8, columnsBelow: 7,
  boundary: () => 1.9, boundaryGap: .3,
  paint: skin,
};

export function buildCrocodilefish() {
  const ctx = sharkContext(CROCODILEFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  /** The angle round the body at axial position s of the flank point at height y. */
  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos((up ? 1 : -1) * f ** (SQUARE / 2));
  };

  // A wide mouth: the gape runs round the front of the flat snout, dark under a pale lip.
  for (const side of [1, -1]) {
    const gape = [[.004, 1.9], [.03, 1.62], [.08, 1.52], [.16, 1.6], [.22, 1.7]] as const;
    ctx.ribbon(gape.map(([s, t]) => [s, side * t] as const), (t) => .006 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0013);
    ctx.ribbon(gape.map(([s, t]) => [s, side * (t - .14)] as const), (t) => .0028 * (.6 + .4 * Math.sin(Math.PI * t)), LIP, .0011);
  }

  // Two dorsal fins: a short, low, spiny first behind the head, and a longer, soft second (on `Dorsal`); and an anal fin.
  const finColor = (v: number, u: number, seed: number) => mix(mix(FIN, FIN_DARK, .85 * smoothstep(.55, .62, Math.sin(u * 20 + v * 3 + seed) * .5 + .5)), FIN_EDGE, .4 * smoothstep(.8, 1, v));
  ctx.midlineFin({
    le: [[-.012, .27], [0, .275], [.03, .29], [.055, .32], [.065, .34]],
    te: [[-.012, .46], [0, .455], [.03, .44], [.055, .4], [.065, .37]],
    height: .065, thickness: .005, stations: 8, chordPoints: 6,
    color: (_p, v, u) => finColor(v, u, 1),
  });
  const dorsal = ctx.midlineFin({
    le: [[-.012, .5], [0, .505], [.02, .52], [.04, .56], [.048, .62]],
    te: [[-.012, .88], [0, .875], [.02, .86], [.04, .84], [.048, .8]],
    height: .048, thickness: .005, stations: 9, chordPoints: 6, bone: 'Dorsal',
    color: (_p, v, u) => finColor(v, u, 3),
  });
  ctx.midlineFin({
    le: [[-.012, .52], [0, .525], [.014, .54], [.028, .6], [.032, .66]],
    te: [[-.012, .88], [0, .875], [.014, .86], [.028, .84], [.032, .8]],
    height: .032, thickness: .005, stations: 8, chordPoints: 6, ventral: true,
    color: (_p, v, u) => finColor(v, u, 5),
  });

  // Raised eyes on the flat head, each under a fringed lappet over the top of the iris.
  const eyeS = .15, eyeTheta = .36;
  ctx.eyes({ s: eyeS, theta: eyeTheta, radius: .026, color: IRIS, sink: .1, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: eyeTheta, radius: .014, color: PUPIL, sink: -.3 });
  for (const side of [1, -1]) {
    const c = ctx.surface(eyeS, side * eyeTheta, 0);
    for (let k = 0; k < 5; k++) {
      const a = Math.PI * (k + .5) / 5, base = c.clone().add(new Vector3(Math.cos(a) * .024 * side, .013, -Math.sin(a) * .024));
      tube(ctx, [base, base.clone().add(new Vector3(Math.cos(a) * .008 * side, .011, -Math.sin(a) * .008)), base.clone().add(new Vector3(Math.cos(a) * .012 * side, .02, -Math.sin(a) * .012))],
        (t) => .005 * (1 - t) + .0008, (t) => mix(RUSTY, PALE, t), { sides: 4, stations: 3 });
    }
  }

  // Big fan pectorals held out low and flat, barred and spotted.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .24, theta = side * angle(s, -.034);
    const root = ctx.surface(s, theta, 0);
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * .93, -.06, -.36).normalize(), up: new Vector3(side * .38, .08, 1).normalize(), facing: new Vector3(0, 1, 0),
      length: .27, half: (t) => .1 * Math.sqrt(Math.max(0, 1 - ((t - .5) / (t > .5 ? .5 : .55)) ** 2)),
      thickness: .006, stations: 9, chordPoints: 8, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t, u) => mix(mix(PECTORAL, FIN_DARK, .8 * smoothstep(.45, .55, noise(t * 14 + u * 16, 2))), FIN_EDGE, .6 * smoothstep(.85, 1, t)),
    });
    pectorals.push(root);
  }
  for (const side of [1, -1]) {
    const normal = ctx.normal(.2, side * 2.5);
    leafFin(ctx, {
      root: ctx.surface(.2, side * 2.5, 0).addScaledVector(normal, -.008),
      axis: new Vector3(side * .4, -.1, -.9).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .1, half: (t) => .022 * Math.min(1, (t + .2) / .4) * (1 - t) ** .7,
      thickness: .005, stations: 5, chordPoints: 5, side, color: () => FIN,
    });
  }

  // A rounded tail, barred.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .075, high: axis + .075,
    le: [[axis - .075, 1.12], [axis - .06, 1.06], [axis - .04, 1.0], [axis - .02, .965], [axis, .94], [axis + .02, .965], [axis + .04, 1.0], [axis + .06, 1.06], [axis + .075, 1.12]],
    te: [[axis - .075, 1.12], [axis - .06, 1.16], [axis - .04, 1.19], [axis - .02, 1.205], [axis, 1.21], [axis + .02, 1.205], [axis + .04, 1.19], [axis + .06, 1.16], [axis + .075, 1.12]],
    thickness: (y) => .004 + .007 * Math.max(0, 1 - Math.abs(y - axis) / .08) ** 1.2,
    upperPivot: .03, lowerPivot: .03, stations: 14,
    color: (_p, v, u) => finColor(u, v, 7),
  });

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
