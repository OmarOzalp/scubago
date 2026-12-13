/**
 * Silky shark (Carcharhinus falciformis): the slim, sleek requiem shark of the open ocean, named for its smooth,
 * fine-scaled skin. A long, slender body behind a fairly long, narrowly rounded snout; a smallish first dorsal fin
 * with a rounded tip, set well back, behind the pectorals' free rear tips; a low ridge along the spine to a tiny
 * second dorsal whose free rear tip trails twice as long as the fin is tall; very long, narrow, sickle-shaped
 * pectorals; a heterocercal tail with a long upper lobe. Metallic grey-bronze above, a faint pale band along the
 * flank, white below; the fin tips a little dusky, never marked.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';

const BACK = hex('#4e5150'), FLANK = hex('#737673'), BAND = hex('#adb0ac'), BELLY = hex('#f0f0ec');
const DUSK = hex('#3f413f'), GILL = hex('#494b49'), EYE = hex('#07090a'), MOUTH = hex('#575957');

const rig = SWIM_RIGS['silky-shark'] as SharkRig;

/** The pale flank wedge: absent at the pectorals, widest over the pelvics, gone again toward the tail. */
const wedge = (s: number) => smoothstep(.26, .52, s) * (1 - smoothstep(.62, .74, s));

/** Where the bronze back meets the white belly: high over the jaw, a little wavy, lifted by the wedge. */
const boundary = (s: number) => 1.5 + .17 * smoothstep(.06, .24, s) - .16 * wedge(s) + .03 * noise(s * 16, 3);

/** The dorsal bronze fading to paler flanks, the faint wedge, then the white belly. */
const skinColor = (s: number, theta: number): RGB => {
  const upper = mix(BACK, FLANK, smoothstep(.2, 1.45, theta));
  const pale = mix(upper, BAND, .85 * wedge(s) * smoothstep(1, 1.45, theta));
  return mix(pale, BELLY, smoothstep(boundary(s) - .03, boundary(s) + .03, theta));
};

/** A fin's colour: bronze, going dusky toward its tip (`v`, 0 at the root) and along its rear margin (`u`, 0 at the front). */
const dusky = (base: RGB, v: number, u: number, tip = .6) =>
  mix(base, DUSK, clamp(.65 * smoothstep(tip, 1, v) + .5 * smoothstep(.7, 1, u), 0, .8));

/**
 * A fin outline from `at(t)`, the leading and trailing edge positions at t = height / full height
 * (the two meet at t = 1), sampled densely toward the tip so its rounding survives.
 */
function outline(height: number, at: (t: number) => readonly [number, number], sink = .012) {
  const ts = [0, .05, .12, .2, .3, .4, .5, .6, .7, .8, .88, .93, .96, .98, 1];
  const le = ts.map((t) => [t * height, at(t)[0]] as const), te = ts.map((t) => [t * height, at(t)[1]] as const);
  // Below the skin the edges simply continue their slope.
  const below = (pts: typeof le) => (sink ? [[-sink, pts[0][1] - (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]) * sink] as const] : []);
  return { le: [...below(le), ...le], te: [...below(te), ...te] };
}

export const SILKY_SHARK: SharkDesign = {
  rig, nose: .4, bodyEnd: .8,
  // A long, narrowly rounded snout, a slim, sleek body and a slender tail stock.
  width: [[0, 0], [.006, .011], [.015, .02], [.03, .03], [.05, .039], [.08, .048], [.12, .055], [.16, .06], [.22, .064], [.29, .065], [.36, .062], [.44, .055], [.52, .046], [.6, .036], [.66, .028], [.72, .021], [.77, .014], [.8, .0085]],
  top: [[0, 0], [.006, .012], [.015, .022], [.03, .032], [.05, .041], [.08, .05], [.12, .057], [.16, .063], [.22, .069], [.29, .073], [.36, .073], [.44, .067], [.52, .057], [.6, .045], [.66, .034], [.72, .025], [.77, .018], [.8, .013]],
  bottom: [[0, 0], [.006, .01], [.015, .018], [.03, .026], [.05, .034], [.08, .042], [.12, .049], [.16, .055], [.22, .06], [.29, .062], [.36, .06], [.44, .054], [.52, .045], [.6, .036], [.66, .028], [.72, .021], [.77, .016], [.8, .012]],
  center: [[0, -.007], [.04, -.003], [.1, 0], [.2, 0], [.4, .002], [.6, .004], [.8, .006]],
  squareTop: [[0, 2], [.1, 2.05], [.3, 2.1], [.6, 2.05], [.8, 2]],
  squareBottom: [[0, 2.1], [.1, 2.25], [.3, 2.35], [.6, 2.2], [.8, 2]],
  // The low interdorsal ridge, from behind the first dorsal to the second.
  ridges: [{ angle: 0, height: [[.47, 0], [.5, .004], [.57, .0055], [.63, .004], [.66, 0]] }],
  rings: 46, columnsAbove: 7, columnsBelow: 5,
  boundary, boundaryGap: .03,
  paint: (s, theta) => skinColor(s, theta),
};

export function buildSilkyShark() {
  const ctx = sharkContext(SILKY_SHARK);
  const { mesh, bones } = ctx;
  ctx.body();
  const finColor = (_p: Vector3, v: number, u: number) => dusky(mix(BACK, FLANK, .4 + .25 * u), v, u);
  // The smallish first dorsal, set well back behind the pectorals: a gently convex front edge, a rounded
  // tip and a concave rear edge ending in a short free tip.
  const dorsal = ctx.midlineFin({
    ...outline(.082, (t) => [.372 + .058 * t ** 1.4, .43 + .052 * (1 - t) ** 2.2 + .03 * Math.sqrt(1 - t) * t ** 3.5]),
    height: .082, thickness: .015, bone: 'Dorsal', stations: 10, color: finColor,
  });
  // A tiny second dorsal whose free rear tip trails twice as long as the fin is tall, and an anal fin like it.
  ctx.midlineFin({
    ...outline(.02, (t) => [.655 + .026 * t ** 1.1, .681 + .045 * (1 - t) ** 2.6 + .006 * Math.sqrt(1 - t) * t ** 6], .006),
    height: .02, thickness: .006, stations: 5, color: finColor,
  });
  ctx.midlineFin({
    ...outline(.026, (t) => [.66 + .03 * t ** 1.1, .69 + .035 * (1 - t) ** 2.4 + .008 * Math.sqrt(1 - t) * t ** 6], .007),
    height: .026, thickness: .007, stations: 5, ventral: true,
    color: (_p, v, u) => dusky(mix(BELLY, FLANK, .3 + .3 * v), v, u, .75),
  });
  // Very long, narrow, sickle-shaped pectorals: a convex front edge sweeping back to a narrowly rounded
  // tip and a concave rear edge. Grey above; white below with a dusky tip.
  const pectorals = ctx.pairedFin({
    rootS: .2, theta: 2, span: .19, droop: .36, sweep: .1, thickness: .015, stations: 13,
    ...outline(.21, (t) => {
      const b = t * .21;
      const front = .4 * b + 8 * b ** 3;
      return [front, front + .092 * (1 - t) ** 1.1 + .01 * Math.exp(-(((t - .12) / .1) ** 2)) + .028 * Math.sqrt(1 - t) * t ** 3];
    }, 0),
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: (_p, v, u, _left, face) => dusky(face > 0 ? mix(BACK, FLANK, .25 + .3 * u) : mix(BELLY, FLANK, .15 * v), v, u, face > 0 ? .6 : .45),
  });
  // Small pelvic fins.
  ctx.pairedFin({
    rootS: .5, theta: 2.4, span: .055, droop: .8, sweep: .15, thickness: .009, stations: 5,
    le: [[-.01, 0], [0, 0], [.025, .014], [.055, .038]],
    te: [[-.01, .05], [0, .051], [.025, .048], [.045, .043], [.055, .038]],
    color: (_p, v, u, _left, face) => dusky(face > 0 ? mix(BACK, FLANK, .4) : mix(BELLY, FLANK, .2 * v), v, u, .8),
  });
  const axis = ctx.center(rig.joints[4]);
  // A heterocercal tail: the upper lobe long, slim and notched near its tip, the lower lobe well developed.
  const tail = ctx.caudalFin({
    low: axis - .085, high: axis + .19,
    le: [[axis - .085, .942], [axis - .065, .906], [axis - .04, .862], [axis - .02, .826], [axis - .006, .8], [axis + .006, .79], [axis + .02, .797], [axis + .05, .832], [axis + .09, .877], [axis + .13, .922], [axis + .15, .945], [axis + .164, .962], [axis + .172, .972], [axis + .19, 1]],
    te: [[axis - .085, .942], [axis - .065, .937], [axis - .04, .918], [axis - .02, .895], [axis + .004, .872], [axis + .03, .887], [axis + .065, .912], [axis + .1, .938], [axis + .13, .959], [axis + .15, .975], [axis + .157, .98], [axis + .164, .971], [axis + .172, .98], [axis + .19, 1]],
    thickness: (y) => .004 + .02 * Math.max(0, 1 - Math.abs(y - axis) / .12) ** 1.2,
    upperPivot: .05, lowerPivot: .04, stations: 22,
    color: (_p, v, u) => dusky(mix(BACK, FLANK, .15 + .25 * u), Math.max(v, 1 - v * 4), u, .85),
  });
  ctx.eyes({ s: .078, theta: 1.2, radius: .0078, color: EYE, sink: .3 });
  ctx.gills({ from: .158, to: .212, count: 5, top: 1.3, bottom: 2, halfWidth: .0016, slant: .007, color: GILL });
  // A gentle arc of a mouth under the snout.
  ctx.ribbon(Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, theta = Math.PI + (t - .5) * 1.9;
    return [.088 + .022 * (2 * t - 1) ** 2, theta] as const;
  }), (t) => .0017 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH);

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
