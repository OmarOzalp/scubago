/**
 * Angelshark (Squatina squatina): a shark flattened like a ray, which lies buried in the sand with only its eyes
 * showing and snaps up passing fish. A broad, flat, rounded head with the mouth right across its front, small eyes
 * on top and a large spiracle behind each; great triangular pectoral fins with a rounded outer corner, separate from
 * the head (a notch over the gill slits) and spread flat like wings; broad triangular pelvic fins right behind them;
 * a slender, flattened tail carrying two small dorsal fins and a caudal whose lower lobe is the larger. Sandy grey-
 * brown, mottled, with small pale and dark spots; white underneath.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, noise, smoothstep, type RGB } from './kit';
import { eyeball, markedFins, outline } from './reef-sharks';
import { finSurface, finTile, roundFin, slit } from './carpet-sharks';
import { sharkContext, type SharkDesign } from './shark';

const SAND = hex('#9c8c6c'), SAND_DEEP = hex('#857558'), MOTTLE = hex('#6f6148'), BELLY = hex('#ece6d8'), FIN_UNDER = hex('#e2dccb');
const PALE = hex('#ddd3bc'), DARK = hex('#4f4433'), EDGE = hex('#b4a686');
const GILL = hex('#4a3e2c'), MOUTH = hex('#2c2318'), EYE = hex('#0a0806'), IRIS = hex('#9a8a54'), LID = hex('#6a5b40'), SPIRACLE = hex('#3a3022');

const rig = SWIM_RIGS.angelshark as SharkRig;

/** Where the sandy back ends, round the flat body's edge. */
const boundary = (s: number) => 1.62 + .04 * noise(s * 9, 3);

/** The sandy ground, mottled darker in soft blotches. */
function sandAt(s: number, x: number): RGB {
  const ground = mix(SAND, SAND_DEEP, .5 + .5 * noise(s * 14 + x * 11, 9));
  return mix(ground, MOTTLE, .55 * smoothstep(.2, .85, .5 + .5 * noise(s * 8 + x * 6, 17)));
}

const skinColor = (s: number, theta: number, p: { x: number }): RGB =>
  mix(sandAt(s, p.x), BELLY, smoothstep(boundary(s) - .04, boundary(s) + .06, theta));

export const ANGELSHARK: SharkDesign = {
  rig, nose: .4, bodyEnd: .86,
  // A broad, flat, rounded head, a flat trunk narrowing behind it, and a slender, flattened tail.
  width: [[0, 0], [.004, .05], [.012, .072], [.03, .088], [.06, .097], [.1, .098], [.16, .094], [.24, .086], [.32, .075], [.4, .062], [.48, .049], [.55, .038], [.62, .03], [.7, .024], [.78, .019], [.86, .014]],
  top: [[0, 0], [.004, .008], [.012, .013], [.03, .018], [.06, .022], [.1, .026], [.16, .03], [.22, .033], [.3, .034], [.4, .031], [.5, .026], [.58, .022], [.66, .019], [.74, .016], [.8, .014], [.86, .011]],
  bottom: [[0, 0], [.004, .005], [.012, .008], [.03, .011], [.06, .013], [.1, .015], [.16, .018], [.22, .02], [.3, .021], [.4, .02], [.5, .017], [.58, .015], [.66, .013], [.74, .012], [.8, .011], [.86, .01]],
  center: [[0, -.004], [.04, -.002], [.1, 0], [.3, 0], [.6, .002], [.86, .005]],
  squareTop: [[0, 2.4], [.1, 2.6], [.25, 2.6], [.6, 2.3], [.86, 2]],
  squareBottom: [[0, 3], [.1, 3.2], [.3, 3.2], [.6, 2.8], [.86, 2.2]],
  rings: 44, columnsAbove: 9, columnsBelow: 2,
  boundary, boundaryGap: .03,
  paint: (s, theta, p) => skinColor(s, theta, p),
};

/** A broad triangular fin with a rounded outer corner: chord `base` at the root centred on `centre`, its tip at `tip`. */
const wing = (centre: number, tip: number, base: number) => (t: number): [number, number] => {
  const c = centre + (tip - centre) * t, half = base / 2 * (.62 * (1 - t) + .38 * Math.sqrt(Math.max(0, 1 - t ** 3)));
  return [c - half, c + half];
};

export function buildAngelshark() {
  const ctx = sharkContext(ANGELSHARK);
  const { mesh, bones } = ctx;
  const fins = markedFins(ctx);
  ctx.body();

  /** A fin's colour: sandy and mottled on top with a paler rim, plain white underneath. */
  const finCoat = (p: Vector3, face: number, rim: number): RGB => (face > 0
    ? mix(sandAt(.4 - p.z, p.x * .7), EDGE, .4 * smoothstep(.75, 1, rim))
    : FIN_UNDER);

  // Two small dorsal fins far back on the tail, alike, each with a short free rear tip.
  const dorsal = fins.midline({
    ...outline(.04, roundFin(.62, .018, .06, 1.8, .008)),
    height: .04, thickness: .012, bone: 'Dorsal', stations: 5,
    color: (p, t) => finCoat(p, 1, t),
  });
  fins.midline({
    ...outline(.034, roundFin(.72, .015, .05, 1.8, .007), .007),
    height: .034, thickness: .011, stations: 5,
    color: (p, t) => finCoat(p, 1, t),
  });
  // The great pectoral wings: a straight front edge raked back from just behind the head to a rounded outer
  // corner, then a long rear edge running in to a rounded inner corner, spread flat.
  const pectoralPlan = {
    rootS: .16, theta: 1.95, span: .22, droop: .04, sweep: 0, thickness: .016,
    ...outline(.22, wing(.0875, .085, .295), 0),
    bone: (left: boolean) => (left ? 'PectoralL' : 'PectoralR'),
  };
  const pectorals = fins.paired({
    ...pectoralPlan, stations: 10,
    color: (p, v, _u, _left, face) => finCoat(p, face, v),
  });
  // Broad, triangular pelvic fins right behind the wings, their rear corners rounded.
  const pelvicPlan = {
    rootS: .4, theta: 2, span: .13, droop: .06, sweep: 0, thickness: .012,
    ...outline(.13, wing(.0775, .085, .175), 0),
  };
  fins.paired({
    ...pelvicPlan, stations: 6,
    color: (p, v, _u, _left, face) => finCoat(p, face, v),
  });
  const axis = ctx.center(rig.joints[4]);
  // A small tail whose lower lobe is the larger.
  const tail = fins.caudal({
    low: axis - .058, high: axis + .046,
    le: [[axis - .058, .975], [axis - .045, .93], [axis - .028, .89], [axis - .01, .866], [axis + .01, .866], [axis + .028, .892], [axis + .046, .955]],
    te: [[axis - .058, .975], [axis - .04, .97], [axis - .02, .962], [axis, .945], [axis + .02, .958], [axis + .036, .962], [axis + .046, .955]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .06) ** 1.2,
    upperPivot: .025, lowerPivot: .03, stations: 12,
    color: (p, y) => mix(sandAt(.4 - p.z, p.y * 2), EDGE, .35 * smoothstep(.04, .06, Math.abs(y - axis))),
  });

  // Small pale and dark spots scattered over the back and the wings.
  const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 90; i++) {
    const s = .05 + .6 * rnd(i, 1), theta = (2 * rnd(i, 2) - 1) * 1.4 * (1 - .3 * smoothstep(.4, .65, s));
    if (s < .14 && Math.abs(Math.abs(theta) - .45) < .25) continue;
    ctx.spot(s, theta, .002 + .0022 * rnd(i, 3), rnd(i, 4) < .25 ? PALE : DARK, 1.1, .001);
  }
  for (const [plan, left] of [[pectoralPlan, true], [pectoralPlan, false], [pelvicPlan, true], [pelvicPlan, false]] as const) {
    const fin = finSurface(ctx, plan, left);
    for (let k = 0; k < (plan === pectoralPlan ? 34 : 12); k++) {
      const n = k + (left ? 0 : 97) + (plan === pectoralPlan ? 0 : 300);
      finTile(ctx, fin, .1 + .8 * rnd(n, 5), .12 + .76 * rnd(n, 6), .002 + .002 * rnd(n, 7), rnd(n, 8) < .25 ? PALE : DARK, 7, .15, n);
    }
  }

  // Small eyes on top of the head, a large spiracle behind each, then the gill slits on the side under the wing's front.
  for (const side of [1, -1]) {
    eyeball(ctx, .07, side * .45, .008, { pupil: EYE, iris: IRIS, lid: LID }, { squash: .8, height: .5 });
    slit(ctx, .1, side * .52, .018, .0045, SPIRACLE);
  }
  ctx.gills({ from: .14, to: .17, count: 5, top: 1.5, bottom: 2, halfWidth: .0012, slant: .004, color: GILL });
  // The wide mouth right across the front of the head, with a few short barbels under the snout.
  ctx.ribbon(Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, theta = Math.PI + (t - .5) * 2.3;
    return [.012 + .02 * (2 * t - 1) ** 2, theta] as const;
  }), (t) => .0024 * (.4 + .6 * Math.sin(Math.PI * t)), MOUTH);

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
