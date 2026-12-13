/**
 * Shortfin mako (Isurus oxyrinchus): the fastest shark, a slender spindle with a long, sharply pointed conical
 * snout; big black eyes; long gill slits; a first dorsal with a rounded apex, set just behind the pectorals;
 * pectorals shorter than the head; tiny second dorsal and anal fins; a strongly keeled tail stock and a lunate,
 * near-symmetric tail. Metallic indigo-blue above, brilliant white below and under the snout, split by a crisp line.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, noise, smoothstep } from './kit';
import { sharkContext, type SharkDesign } from './shark';

const TOP = hex('#2f4580'), DARK = hex('#263a6e'), BELLY = hex('#f3f5f5');
const GILL = hex('#24345f'), EYE = hex('#040506'), MOUTH = hex('#3a3f48');

const rig = SWIM_RIGS['shortfin-mako'] as SharkRig;

/** The crisp blue/white line: high under the eye and the snout, a little lower along the body. */
function boundary(s: number) {
  return 1.42 + .12 * smoothstep(.1, .3, s) + .08 * smoothstep(.45, .75, s) + .02 * noise(s * 22, 8);
}

export const SHORTFIN_MAKO: SharkDesign = {
  rig, nose: .4, bodyEnd: .8,
  // A long, sharply pointed snout, the slender spindle fullest a third of the way back.
  width: [[0, 0], [.01, .008], [.025, .016], [.05, .028], [.09, .042], [.14, .054], [.2, .063], [.27, .068], [.34, .069], [.42, .065], [.5, .056], [.58, .044], [.65, .031], [.71, .021], [.76, .014], [.8, .0095]],
  top: [[0, 0], [.01, .0066], [.025, .0143], [.05, .0253], [.09, .0396], [.14, .0539], [.2, .0671], [.27, .0781], [.34, .0825], [.42, .0781], [.5, .0671], [.58, .0517], [.65, .0363], [.71, .0231], [.76, .0154], [.8, .0121]],
  bottom: [[0, 0], [.01, .0055], [.025, .011], [.05, .0187], [.09, .0297], [.14, .0418], [.2, .0528], [.27, .0616], [.34, .0649], [.42, .0616], [.5, .0528], [.58, .0407], [.65, .0286], [.71, .0187], [.76, .0132], [.8, .0105]],
  center: [[0, .004], [.08, .001], [.2, 0], [.4, .002], [.6, .004], [.8, .007]],
  squareTop: [[0, 2], [.1, 2.05], [.3, 2.1], [.6, 2.1], [.8, 2]],
  squareBottom: [[0, 2.1], [.1, 2.3], [.3, 2.4], [.6, 2.2], [.8, 2]],
  keel: [[.62, 0], [.68, .009], [.74, .014], [.775, .008], [.8, 0]],
  rings: 42, columnsAbove: 7, columnsBelow: 5,
  boundary, boundaryGap: .018,
  paint: (s, theta) => {
    const white = theta > boundary(s) ? 1 : 0;
    return mix(mix(DARK, TOP, smoothstep(.2, 1.3, theta)), BELLY, white);
  },
};

export function buildShortfinMako() {
  const ctx = sharkContext(SHORTFIN_MAKO);
  const { mesh, bones } = ctx;
  ctx.body();
  const finColor = (_p: Vector3, _v: number, u: number) => mix(TOP, DARK, .3 + .2 * u);
  // The first dorsal, its apex rounded, set just behind the pectorals.
  const dorsal = ctx.midlineFin({
    le: [[-.012, .33], [0, .335], [.027, .348], [.054, .366], [.077, .385], [.086, .398], [.09, .41]],
    te: [[-.012, .432], [0, .436], [.006, .439], [.018, .427], [.04, .417], [.067, .412], [.084, .411], [.09, .41]],
    height: .09, thickness: .018, bone: 'Dorsal', color: finColor,
  });
  ctx.midlineFin({
    le: [[-.008, .672], [0, .675], [.012, .686], [.019, .694]],
    te: [[-.008, .7], [0, .702], [.005, .705], [.013, .698], [.019, .694]],
    height: .019, thickness: .006, stations: 4, color: finColor,
  });
  ctx.midlineFin({
    le: [[-.008, .688], [0, .69], [.011, .7], [.017, .707]],
    te: [[-.008, .713], [0, .715], [.005, .717], [.012, .71], [.017, .707]],
    height: .017, thickness: .006, stations: 4, ventral: true,
    color: (_p, v) => mix(BELLY, TOP, .15 + .3 * v),
  });
  // Pectorals shorter than the head, swept back a little: blue above, white below.
  const pectorals = ctx.pairedFin({
    rootS: .225, theta: 1.95, span: .14, droop: .34, sweep: .2, thickness: .017,
    le: [[-.015, 0], [0, 0], [.035, .015], [.07, .036], [.105, .06], [.128, .078], [.14, .09]],
    te: [[-.015, .07], [0, .072], [.035, .075], [.07, .079], [.1, .083], [.125, .087], [.14, .09]],
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: (_p, v, u, _left, face) => (face > 0 ? mix(TOP, DARK, .25 + .1 * u) : mix(BELLY, TOP, .25 * smoothstep(.6, 1, v))),
  });
  ctx.pairedFin({
    rootS: .515, theta: 2.35, span: .05, droop: .85, sweep: .12, thickness: .009, stations: 5,
    le: [[-.01, 0], [0, 0], [.025, .014], [.05, .036]],
    te: [[-.01, .046], [0, .047], [.025, .044], [.042, .04], [.05, .036]],
    color: (_p, v, _u, _left, face) => (face > 0 ? mix(TOP, DARK, .2) : mix(BELLY, TOP, .2 * v)),
  });
  const axis = ctx.center(rig.joints[4]);
  // Crescent tail: lobes of nearly equal size meeting at a shallow fork.
  const tail = ctx.caudalFin({
    low: axis - .099, high: axis + .117,
    le: [[axis - .099, .965], [axis - .075, .918], [axis - .0465, .862], [axis - .0225, .818], [axis - .009, .794], [axis + .0015, .783], [axis + .012, .79], [axis + .0338, .83], [axis + .0638, .89], [axis + .0922, .947], [axis + .1095, .982], [axis + .117, 1]],
    te: [[axis - .099, .965], [axis - .075, .957], [axis - .0465, .932], [axis - .021, .9], [axis + .0015, .878], [axis + .024, .906], [axis + .054, .946], [axis + .084, .976], [axis + .1065, .994], [axis + .117, 1]],
    thickness: (y) => .004 + .02 * Math.max(0, 1 - Math.abs(y - axis) / .09) ** 1.2,
    upperPivot: .05, lowerPivot: .045, stations: 18,
    color: (_p, _v, u) => mix(TOP, DARK, .35 + .2 * u),
  });
  ctx.eyes({ s: .074, theta: 1.25, radius: .0096, color: EYE, sink: .3 });
  ctx.gills({ from: .162, to: .222, count: 5, top: 1.12, bottom: 2.2, halfWidth: .0017, slant: .008, color: GILL });
  ctx.ribbon(Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, theta = Math.PI + (t - .5) * 1.45;
    return [.08 + .036 * (2 * t - 1) ** 2, theta] as const;
  }), (t) => .0018 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH);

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

