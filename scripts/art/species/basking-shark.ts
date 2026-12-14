/**
 * Basking shark (Cetorhinus maximus): the second-largest fish, a slow filter-feeder of cool coastal seas. A short,
 * pointed conical snout overhanging a huge mouth whose jaw line runs back almost to the gills; five enormous gill
 * slits that all but ring the head, from near the back to the throat; small eyes; a stout, deep body; a big, tall
 * triangular first dorsal fin; long pectorals; small second dorsal and anal fins; a keeled tail stock and a
 * near-symmetric crescent tail. Grey-brown, mottled with paler blotches, a little paler below. The mouth is drawn
 * gaping, as it is when the shark feeds: a pale lining under the snout with dark gill rakers hanging across it.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, noise, smoothstep } from './kit';
import { sharkContext, type SharkDesign } from './shark';

const TOP = hex('#5a5753'), FLANK = hex('#6f6b66'), BLOTCH = hex('#8a857e'), BELLY = hex('#aaa59c');
const GILL = hex('#2f3332'), EYE = hex('#07090a'), MOUTH = hex('#2a2c2c'), SNOUT = hex('#7a7570');
// The gaping feeding mouth: a pale lining, dark gill rakers hanging across it, a pale rim.
const LINING = hex('#c3ccd0'), RAKER = hex('#2a3236'), GAPE = hex('#4a5256');

const rig = SWIM_RIGS['basking-shark'] as SharkRig;
// The open mouth's oval on the head: centre along the body, half-length, and half-angle round the underside.
const GAPE_S = .05, GAPE_HALF_S = .044, GAPE_HALF_THETA = 1.5;

export const BASKING_SHARK: SharkDesign = {
  rig, nose: .4, bodyEnd: .8,
  // A short conical snout overhanging a dropped lower jaw (the mouth held open to feed), the head as deep as the body behind the gills, the stout body tapering to a keeled stock.
  width: [[0, 0], [.01, .018], [.025, .036], [.05, .054], [.09, .068], [.14, .076], [.2, .082], [.27, .088], [.34, .09], [.42, .086], [.5, .075], [.58, .059], [.65, .042], [.71, .029], [.76, .02], [.8, .013]],
  top: [[0, 0], [.01, .01], [.025, .019], [.05, .031], [.09, .046], [.14, .062], [.2, .077], [.27, .088], [.34, .093], [.42, .089], [.5, .078], [.58, .062], [.65, .044], [.71, .029], [.76, .018], [.8, .013]],
  bottom: [[0, 0], [.012, .03], [.03, .06], [.055, .076], [.09, .08], [.14, .076], [.2, .066], [.27, .074], [.34, .077], [.42, .073], [.5, .063], [.58, .049], [.65, .034], [.71, .022], [.76, .014], [.8, .012]],
  // The snout rides high, overhanging the mouth.
  center: [[0, .012], [.05, .008], [.12, .002], [.2, 0], [.4, .002], [.6, .004], [.8, .007]],
  squareTop: [[0, 2], [.1, 2.05], [.3, 2.1], [.6, 2.1], [.8, 2]],
  squareBottom: [[0, 2.1], [.1, 2.3], [.3, 2.35], [.6, 2.2], [.8, 2]],
  keel: [[.62, 0], [.68, .009], [.74, .014], [.775, .008], [.8, 0]],
  rings: 64, columnsAbove: 7, columnsBelow: 5,
  boundary: () => 2.2, boundaryGap: .05,
  paint: (s, theta, p) => {
    let color = mix(TOP, FLANK, smoothstep(.4, 1.6, theta));
    color = mix(color, BELLY, smoothstep(1.9, 2.6, theta));
    // Pale blotches all over the back and flanks, the snout paler and warmer.
    const blotch = smoothstep(.25, .55, noise(p.z * 26 + p.x * 9, 2) + .4 * noise(p.x * 41 - p.z * 17 + p.y * 23, 7));
    color = mix(color, BLOTCH, .35 * blotch * (1 - smoothstep(1.8, 2.4, theta)));
    color = mix(color, SNOUT, .5 * smoothstep(.06, .015, s) * smoothstep(.3, 1.2, theta));
    // The open mouth: an oval on the underside of the head, wrapping up the sides, lined pale.
    const gape = 1 - smoothstep(.9, 1, Math.hypot((s - GAPE_S) / GAPE_HALF_S, (Math.PI - theta) / GAPE_HALF_THETA));
    return mix(color, LINING, gape);
  },
};

export function buildBaskingShark() {
  const ctx = sharkContext(BASKING_SHARK);
  const { mesh, bones } = ctx;
  ctx.body();
  const finColor = (_p: Vector3, _v: number, u: number) => mix(TOP, FLANK, .2 + .2 * u);
  // A big, tall triangular first dorsal fin, its trailing edge a little concave; it flops as it swims.
  const dorsal = ctx.midlineFin({
    le: [[-.012, .322], [0, .327], [.03, .343], [.07, .366], [.11, .386], [.132, .398]],
    te: [[-.012, .456], [0, .46], [.006, .463], [.025, .446], [.06, .427], [.1, .411], [.132, .398]],
    height: .132, thickness: .021, bone: 'Dorsal', color: finColor,
  });
  ctx.midlineFin({
    le: [[-.008, .655], [0, .658], [.012, .668], [.02, .676]],
    te: [[-.008, .686], [0, .688], [.005, .691], [.013, .683], [.02, .676]],
    height: .02, thickness: .006, stations: 4, color: finColor,
  });
  ctx.midlineFin({
    le: [[-.008, .675], [0, .678], [.012, .688], [.019, .696]],
    te: [[-.008, .703], [0, .705], [.005, .707], [.012, .7], [.019, .696]],
    height: .019, thickness: .006, stations: 4, ventral: true,
    color: (_p, v) => mix(BELLY, TOP, .25 + .3 * v),
  });
  // Long, broad pectorals, swept back a little.
  const pectorals = ctx.pairedFin({
    rootS: .235, theta: 1.98, span: .17, droop: .38, sweep: .18, thickness: .02,
    le: [[-.015, 0], [0, 0], [.04, .017], [.09, .045], [.13, .072], [.155, .092], [.17, .106]],
    te: [[-.015, .088], [0, .09], [.04, .093], [.08, .096], [.12, .1], [.15, .104], [.17, .106]],
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: (_p, v, u, _left, face) => (face > 0 ? mix(TOP, FLANK, .2 + .1 * u) : mix(BELLY, TOP, .3 + .3 * v)),
  });
  ctx.pairedFin({
    rootS: .53, theta: 2.35, span: .055, droop: .85, sweep: .12, thickness: .009, stations: 5,
    le: [[-.01, 0], [0, 0], [.025, .015], [.055, .038]],
    te: [[-.01, .05], [0, .051], [.025, .047], [.045, .043], [.055, .038]],
    color: (_p, v, _u, _left, face) => (face > 0 ? mix(TOP, FLANK, .2) : mix(BELLY, TOP, .25 * v)),
  });
  const axis = ctx.center(rig.joints[4]);
  // A near-symmetric crescent tail, the upper lobe a little the longer.
  const tail = ctx.caudalFin({
    low: axis - .125, high: axis + .158,
    le: [[axis - .125, .962], [axis - .095, .917], [axis - .06, .863], [axis - .03, .82], [axis - .012, .796], [axis + .002, .785], [axis + .016, .792], [axis + .045, .832], [axis + .085, .892], [axis + .123, .948], [axis + .147, .983], [axis + .158, 1]],
    te: [[axis - .125, .962], [axis - .095, .955], [axis - .06, .93], [axis - .028, .9], [axis + .002, .879], [axis + .032, .907], [axis + .072, .947], [axis + .112, .977], [axis + .142, .995], [axis + .158, 1]],
    thickness: (y) => .004 + .02 * Math.max(0, 1 - Math.abs(y - axis) / .12) ** 1.2,
    upperPivot: .05, lowerPivot: .045, stations: 18,
    color: (_p, _v, u) => mix(TOP, FLANK, .25 + .2 * u),
  });
  ctx.eyes({ s: .058, theta: 1.25, radius: .0052, color: EYE, sink: .35 });
  // The five enormous gill slits, all but ringing the head from near the back to the throat.
  // (Drawn here rather than with ctx.gills, whose six points per slit cut under the skin on an arc this long.)
  for (const side of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      const s = .118 + .024 * i;
      const slit = Array.from({ length: 16 }, (_, j) => {
        const t = j / 15;
        return [s + .006 * (t - .5) - .005 * Math.sin(Math.PI * t), side * (.5 + 2.35 * t)] as const;
      });
      ctx.ribbon(slit, (t) => .0024 * (.45 + .55 * Math.sin(Math.PI * t)), GILL);
    }
  }
  // The huge mouth, held open to feed: a dark rim round the gape, the dark gill rakers hanging across the pale lining
  // in curtains, a shadow deep in the throat.
  const rim = Array.from({ length: 40 }, (_, i) => {
    const a = Math.PI * 2 * i / 40;
    return [GAPE_S + GAPE_HALF_S * Math.cos(a), Math.PI + GAPE_HALF_THETA * Math.sin(a)] as const;
  });
  ctx.ribbon(rim, () => .0036, MOUTH, .0012);
  // The gill rakers: dark curtains hanging side by side across the gape, each running from the lower jaw up under the snout.
  for (let k = 0; k < 7; k++) {
    const theta = Math.PI + (k - 3) * GAPE_HALF_THETA * .3;
    const half = GAPE_HALF_S * Math.sqrt(Math.max(.05, 1 - ((theta - Math.PI) / GAPE_HALF_THETA) ** 2)) * .85;
    ctx.ribbon(Array.from({ length: 6 }, (_, i) => [GAPE_S + half * (2 * i / 5 - 1), theta] as const), () => .0034, RAKER, .0014);
  }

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
