/**
 * Blue shark (Prionace glauca): the slimmest of the big requiem sharks. A long, slender body behind a
 * long, narrow, conical snout and big round eyes; very long, narrow, scythe-shaped pectoral fins; a
 * modest first dorsal set well back, behind the pectorals' free tips; a long upper tail lobe. Deep
 * indigo above, brilliant blue along the flanks and a crisp white belly.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, noise, smoothstep } from './kit';
import { sharkContext, type SharkDesign } from './shark';

const TOP = hex('#2c4f91'), FLANK = hex('#4a7bc2'), BELLY = hex('#f3f5f4');
const GILL = hex('#1d3561'), EYE = hex('#07090c'), MOUTH = hex('#2a3f63');

const rig = SWIM_RIGS['blue-shark'] as SharkRig;

/** Where the blue meets the white belly: low on the flank and crisp, rising a little toward the tail. */
const boundary = (s: number) => 1.95 - .08 * smoothstep(.35, .7, s) + .02 * noise(s * 16, 5);
/** The back's indigo, giving way to the flanks' brighter blue a little above the white. */
const blue = (s: number, theta: number) => mix(TOP, FLANK, smoothstep(.55, boundary(s) - .1, theta));

export const BLUE_SHARK: SharkDesign = {
  rig, nose: .4, bodyEnd: .75,
  // A long, narrow, pointed snout; the body deepest over the pectorals, then a long, slim taper to a slender tail stock.
  width: [[0, 0], [.01, .009], [.03, .017], [.06, .026], [.1, .035], [.16, .044], [.22, .049], [.3, .05], [.38, .047], [.46, .042], [.54, .033], [.62, .023], [.68, .015], [.72, .011], [.75, .009]],
  top: [[0, 0], [.01, .006], [.03, .012], [.06, .02], [.1, .03], [.16, .042], [.22, .052], [.3, .058], [.38, .057], [.46, .051], [.54, .04], [.62, .027], [.68, .018], [.72, .013], [.75, .011]],
  bottom: [[0, 0], [.01, .005], [.03, .01], [.06, .016], [.1, .024], [.16, .034], [.22, .042], [.3, .046], [.38, .045], [.46, .04], [.54, .031], [.62, .021], [.68, .014], [.72, .011], [.75, .01]],
  center: [[0, -.003], [.08, -.001], [.2, 0], [.4, .002], [.6, .004], [.75, .006]],
  squareTop: [[0, 2], [.1, 2.05], [.3, 2.1], [.6, 2.05], [.75, 2]],
  squareBottom: [[0, 2.05], [.1, 2.2], [.3, 2.3], [.6, 2.15], [.75, 2]],
  rings: 44, columnsAbove: 7, columnsBelow: 5,
  boundary, boundaryGap: .025,
  paint: (s, theta) => mix(blue(s, theta), BELLY, smoothstep(boundary(s) - .025, boundary(s) + .025, theta)),
};

export function buildBlueShark() {
  const ctx = sharkContext(BLUE_SHARK);
  const { mesh, bones } = ctx;
  ctx.body();
  const finColor = (_p: Vector3, v: number, u: number) => mix(TOP, FLANK, .25 + .2 * u - .15 * v);
  // A modest first dorsal, well back: its apex rounded, its rear edge hollowed to a short free tip.
  const dorsal = ctx.midlineFin({
    le: [[-.01, .381], [0, .385], [.025, .398], [.045, .412], [.058, .424], [.064, .434], [.066, .44]],
    te: [[-.01, .462], [0, .466], [.005, .47], [.016, .461], [.032, .453], [.048, .447], [.06, .443], [.066, .44]],
    height: .066, thickness: .013, bone: 'Dorsal', stations: 9, color: finColor,
  });
  // Small second dorsal and anal fins, facing each other in front of the tail.
  ctx.midlineFin({
    le: [[-.006, .656], [0, .659], [.01, .669], [.016, .678]],
    te: [[-.006, .69], [0, .692], [.004, .695], [.011, .686], [.016, .678]],
    height: .016, thickness: .005, stations: 4, color: (_p, _v, u) => mix(TOP, FLANK, .3 + .2 * u),
  });
  ctx.midlineFin({
    le: [[-.006, .66], [0, .663], [.01, .674], [.016, .683]],
    te: [[-.006, .696], [0, .698], [.004, .7], [.011, .691], [.016, .683]],
    height: .016, thickness: .005, stations: 4, ventral: true,
    color: (_p, v) => mix(BELLY, FLANK, .1 + .35 * v),
  });
  // The long pectorals: narrow scythes swept back along a curving mid-line, closing to a sharp tip, blue above and white
  // below with a dusky edge toward the tip.
  const pectoralEnd = .232;
  const chord = (x: number) => .072 * Math.max(0, 1 - Math.max(0, x) / pectoralEnd) ** .75 + (x < 0 ? .004 : 0);
  const sweep = (x: number) => .04 + .55 * Math.max(0, x) + .6 * Math.max(0, x) ** 2;
  const outline = [-.012, 0, .03, .06, .09, .12, .15, .175, .195, .21, .222, pectoralEnd];
  const pectorals = ctx.pairedFin({
    rootS: .22, theta: 2, span: .222, droop: .26, sweep: .26, thickness: .015, stations: 12,
    le: outline.map((x) => [x, sweep(x) - chord(x) * .42] as const),
    te: outline.map((x) => [x, sweep(x) + chord(x) * .58] as const),
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: (_p, v, u, _left, face) => face > 0
      ? mix(mix(TOP, FLANK, .3 + .15 * u), TOP, smoothstep(.7, 1, v) * .5)
      : mix(BELLY, mix(FLANK, TOP, .4), smoothstep(.55, .95, v) * .55),
  });
  // Small pelvic fins.
  ctx.pairedFin({
    rootS: .52, theta: 2.35, span: .042, droop: .8, sweep: .12, thickness: .007, stations: 5,
    le: [[-.008, 0], [0, 0], [.02, .012], [.042, .03]],
    te: [[-.008, .04], [0, .041], [.02, .038], [.035, .034], [.042, .03]],
    color: (_p, v, _u, _left, face) => face > 0 ? mix(FLANK, TOP, .2) : mix(BELLY, FLANK, .25 * v),
  });
  const axis = ctx.center(rig.joints[4]);
  // A long, narrow upper lobe rising at a low angle, almost on the line of the back, notched near its tip; a short, pointed lower lobe.
  const tail = ctx.caudalFin({
    low: axis - .056, high: axis + .088,
    le: [[axis - .056, .838], [axis - .04, .806], [axis - .024, .778], [axis - .01, .755], [axis - .002, .745], [axis + .006, .735], [axis + .016, .76], [axis + .032, .81], [axis + .05, .865], [axis + .066, .915], [axis + .078, .955], [axis + .088, .99]],
    te: [[axis - .056, .838], [axis - .044, .842], [axis - .028, .836], [axis - .012, .826], [axis + .003, .818], [axis + .012, .846], [axis + .026, .877], [axis + .042, .907], [axis + .058, .936], [axis + .07, .962], [axis + .078, .978], [axis + .088, .99]],
    thickness: (y) => .003 + .015 * Math.max(0, 1 - Math.abs(y - axis) / .08) ** 1.2,
    upperPivot: .05, lowerPivot: .03, stations: 18,
    color: (_p, _v, u) => mix(TOP, FLANK, .25 + .2 * u),
  });


  // Big round eyes, set well forward on the long snout.
  ctx.eyes({ s: .066, theta: 1.24, radius: .0088, color: EYE, sink: .3 });
  ctx.gills({ from: .17, to: .212, count: 5, top: 1.32, bottom: 2.02, halfWidth: .0014, slant: .006, color: GILL });
  ctx.ribbon(Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, theta = Math.PI + (t - .5) * 1.3;
    return [.086 + .02 * (2 * t - 1) ** 2, theta] as const;
  }), (t) => .0015 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH);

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
