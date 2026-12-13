/**
 * Silvertip shark (Carcharhinus albimarginatus): a big, powerful requiem shark of offshore reefs and drop-offs, built
 * like the grey reef shark but bolder: a moderately long, broadly rounded snout; a large, broadly triangular first
 * dorsal over the pectorals' free rear tips and a ridge along the back to the small second dorsal; long, narrow,
 * sickle-shaped pectorals; a heterocercal tail with a long upper lobe. Dark bronze-grey above, white below, with a
 * faint pale band along the flank. The mark that gives it away is the brilliant white tip and rear margin on every
 * fin: the first dorsal, the pectorals, the pelvics and both lobes of the tail.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, noise, smoothstep, type RGB } from './kit';
import { crisp, eyeball, markedFins, nostrilsAndFurrows, outline, precaudalPits } from './reef-sharks';
import { sharkContext, type SharkDesign } from './shark';

// Body: dark bronze-grey on the back, paler down the flanks, a white belly.
const BACK = hex('#6b7176'), FLANK = hex('#8d9496'), BELLY = hex('#f0f0eb');
// Fins: grey a little darker than the back; pale grey where light falls on a standing fin; the white marks.
const FIN = hex('#62696f'), FIN_PALE = hex('#80888d'), FIN_UNDER = hex('#e9eceb'), WHITE = hex('#fbfbf8');
const GILL = hex('#464a4d'), MOUTH = hex('#54575a'), EYE = hex('#06080a'), IRIS = hex('#5a4524'), LID = hex('#7b725e');

const rig = SWIM_RIGS['silvertip-shark'] as SharkRig;

/** Where the slate back meets the white belly: fairly high over the jaw, a little wavy along the flank. */
const boundary = (s: number) => 1.6 + .13 * smoothstep(.06, .26, s) + .03 * noise(s * 14, 3);

/** Slate above, paler down the flank, then the white belly. */
const skinColor = (s: number, theta: number): RGB => {
  const upper = mix(BACK, FLANK, smoothstep(.2, 1.5, theta));
  return mix(upper, BELLY, smoothstep(boundary(s) - .03, boundary(s) + .03, theta));
};

export const SILVERTIP_SHARK: SharkDesign = {
  rig, nose: .4, bodyEnd: .8,
  // A broadly rounded, moderately long snout and a powerful but streamlined body, slimmer than the grey reef shark's.
  width: [[0, 0], [.006, .0168], [.015, .0299], [.03, .0408], [.05, .0475], [.08, .0572], [.12, .0642], [.16, .0686], [.22, .073], [.29, .073], [.36, .0686], [.44, .0616], [.52, .0519], [.6, .0405], [.66, .0325], [.72, .0254], [.77, .018], [.8, .011]],
  top: [[0, 0], [.006, .0177], [.015, .0299], [.03, .0399], [.05, .0458], [.08, .0546], [.12, .0625], [.16, .0695], [.22, .0766], [.29, .0801], [.36, .0783], [.44, .0713], [.52, .0607], [.6, .0475], [.66, .039], [.72, .0293], [.77, .021], [.8, .015]],
  bottom: [[0, 0], [.006, .0128], [.015, .0231], [.03, .0306], [.05, .037], [.08, .0449], [.12, .0519], [.16, .059], [.22, .0634], [.29, .0651], [.36, .0634], [.44, .0572], [.52, .0475], [.6, .0378], [.66, .0306], [.72, .0244], [.77, .019], [.8, .014]],
  center: [[0, -.007], [.04, -.003], [.1, 0], [.2, 0], [.4, .002], [.6, .004], [.8, .006]],
  squareTop: [[0, 2], [.1, 2.05], [.3, 2.1], [.6, 2.05], [.8, 2]],
  squareBottom: [[0, 2.1], [.1, 2.25], [.3, 2.35], [.6, 2.2], [.8, 2]],
  rings: 44, columnsAbove: 7, columnsBelow: 5,
  boundary, boundaryGap: .03,
  paint: (s, theta) => skinColor(s, theta),
};

export function buildSilvertipShark() {
  const ctx = sharkContext(SILVERTIP_SHARK);
  const { mesh, bones } = ctx;
  const fins = markedFins(ctx);
  ctx.body();

  /** Plain grey, a shade paler toward the front edge; standing fins are paler still (they are lit from the side). */
  const grey = (u: number) => mix(FIN, FIN_PALE, .25 + .3 * (1 - u));
  /** The white marks: the tip above a crisp edge and the rear margin. */
  const white = (base: RGB, t: number, tip: number, info: { rear: number }) => mix(base, WHITE, Math.max(crisp(tip, t), info.rear));
  // The first dorsal: large and broadly triangular, a straight raked front edge, a concave rear edge ending in a free
  // tip, a narrowly rounded apex. White at the tip and along the rear margin.
  const dorsal = fins.midline({
    ...outline(.118, (t) => [.3 + .094 * t ** 1.1, .405 + .036 * (1 - t) ** 2 + .022 * Math.sqrt(1 - t) * t ** 8]),
    height: .118, thickness: .018, bone: 'Dorsal', stations: 9, edges: [.76], rear: .009,
    color: (_p, t, u, _face, info) => white(grey(u), t, .76, info),
  });
  // Small second dorsal and a slightly larger anal fin, each with a long slender rear tip, dusky at the tip.
  fins.midline({
    ...outline(.03, (t) => [.648 + .036 * t ** 1.1, .684 + .02 * (1 - t) ** 2 + .01 * Math.sqrt(1 - t) * t ** 6], .008),
    height: .03, thickness: .007, stations: 3,
    color: (_p, _t, u) => grey(u),
  });
  fins.midline({
    ...outline(.034, (t) => [.656 + .04 * t ** 1.1, .692 + .022 * (1 - t) ** 2 + .01 * Math.sqrt(1 - t) * t ** 6], .008),
    height: .034, thickness: .007, stations: 3, ventral: true, edges: [.6],
    color: (_p, t, u) => mix(mix(FIN_UNDER, FIN_PALE, .25 * (1 - u)), WHITE, crisp(.6, t)),
  });
  // Long, narrow, sickle-shaped pectorals: a convex front edge sweeping back to a narrow tip and a concave rear edge.
  // Grey above, white below; white at the tip and along the rear margin.
  const pectorals = fins.paired({
    rootS: .205, theta: 2, span: .172, droop: .32, sweep: .1, thickness: .016, stations: 9, edges: [.74], rear: .005,
    ...outline(.172, (t) => {
      const b = t * .172;
      const front = .45 * b + 11 * b ** 3;
      return [front, front + .082 * (1 - t) ** 1.2 + .012 * Math.exp(-(((t - .12) / .1) ** 2)) + .028 * Math.sqrt(1 - t) * t ** 3];
    }, 0),
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: (_p, v, u, _left, face, info) => white(face > 0 ? grey(u) : mix(FIN_UNDER, FIN_PALE, .15 * v), v, .74, info),
  });
  // Small pelvic fins with a short, blunt tip, dusky below.
  fins.paired({
    rootS: .5, theta: 2.4, span: .056, droop: .8, sweep: .15, thickness: .009, stations: 5, edges: [.7], rear: .004,
    ...outline(.056, (t) => {
      const front = .03 * (.4 * t + .6 * t ** 2);
      return [front, front + .054 * (1 - t) ** .6];
    }, 0),
    color: (_p, v, u, _left, face, info) => white(face > 0 ? grey(u) : mix(FIN_UNDER, FIN_PALE, .2 * v), v, .7, info),
  });
  const axis = ctx.center(rig.joints[4]);
  // A heterocercal tail: the upper lobe long, slim and notched near its tip, the lower lobe well developed.
  // Both lobe tips and the whole rear edge are brilliant white.
  const tail = fins.caudal({
    low: axis - .105, high: axis + .19, rear: .02,
    le: [[axis - .105, .945], [axis - .08, .908], [axis - .05, .862], [axis - .025, .824], [axis - .008, .8], [axis + .006, .79], [axis + .02, .797], [axis + .05, .832], [axis + .09, .877], [axis + .13, .922], [axis + .15, .945], [axis + .164, .962], [axis + .172, .972], [axis + .19, 1]],
    te: [[axis - .105, .945], [axis - .08, .938], [axis - .05, .918], [axis - .025, .893], [axis + .004, .872], [axis + .03, .887], [axis + .065, .912], [axis + .1, .938], [axis + .13, .959], [axis + .15, .975], [axis + .157, .98], [axis + .164, .971], [axis + .172, .98], [axis + .19, 1]],
    thickness: (y) => .004 + .02 * Math.max(0, 1 - Math.abs(y - axis) / .12) ** 1.2,
    upperPivot: .05, lowerPivot: .04, stations: 20,
    color: (p, y, u, _face, info) => mix(mix(FIN, FIN_PALE, .25 + .2 * (1 - u) - (p.y < axis ? .1 : 0)), WHITE, Math.max(info.rear, crisp(axis + .13, y, .004), 1 - crisp(axis - .07, y, .004))),
  });
  // Large, round, dark eyes in a ring of dusky lid, set a little above the mouth corners.
  for (const side of [1, -1]) eyeball(ctx, .076, side * 1.3, .0105, { pupil: EYE, iris: IRIS, lid: LID });
  ctx.gills({ from: .158, to: .212, count: 5, top: 1.3, bottom: 2, halfWidth: .0016, slant: .007, color: GILL });
  // A gentle arc of a mouth under the snout.
  ctx.ribbon(Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, theta = Math.PI + (t - .5) * 1.9;
    return [.09 + .022 * (2 * t - 1) ** 2, theta] as const;
  }), (t) => .0017 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH);

  nostrilsAndFurrows(ctx, { nostril: .03, corner: .112, spread: .95, color: MOUTH });
  precaudalPits(ctx, mix(BACK, FIN, .5), mix(BELLY, FIN, .35));
  // A ridge runs along the back between the dorsal fins.
  ctx.ribbon(Array.from({ length: 8 }, (_, i) => [.46 + (.648 - .46) * i / 7, 0] as const), () => .0018, mix(BACK, FIN, .5));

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
