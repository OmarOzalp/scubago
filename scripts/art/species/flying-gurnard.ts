/**
 * Flying gurnard (Dactyloptena orientalis): a bony, box-headed bottom fish with huge, wing-like pectoral fins. A deep,
 * square armoured head with a spine on the cheek and a long spike on the nape, a body tapering quickly to a slim tail
 * stock, a small tail, long pelvic fins it walks on, and the great pectorals fanned out behind it like wings: pale
 * sand, spotted brown, the outer wing rimmed in electric blue. Sandy tan above, white below.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';
import { leafFin, tube } from './bottom-kit';

const SAND = hex('#c9b08a'), SPOT = hex('#6c4a2a'), HEAD = hex('#cc9c68'), BELLY = hex('#eee4cc'), PALE = hex('#e6d6b2');
const MOUTH = hex('#3a2418'), SPINE = hex('#e8dcc0');
const FIN = hex('#cdb68c'), FIN_DARK = hex('#5e4026'), FIN_EDGE = hex('#eadcb8');
const WING = hex('#d6c096'), WING_BLUE = hex('#2a6fd0'), WING_TEAL = hex('#3aa8c8'), WING_SPOT = hex('#74502c');
const IRIS = hex('#d88a28'), IRIS_RIM = hex('#a8501c'), PUPIL = hex('#05070a');

const rig = SWIM_RIGS['flying-gurnard'] as SharkRig;
const SQUARE = 3;

// Body sections: [s, back y, belly y, half width]. A deep, square, armoured head, tapering to a slender stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .03, -.04, .02],
  [.02, .08, -.07, .06],
  [.05, .11, -.09, .085],
  [.1, .125, -.1, .1],
  [.16, .125, -.1, .1],
  [.24, .105, -.088, .088],
  [.34, .08, -.07, .07],
  [.46, .058, -.054, .05],
  [.58, .042, -.042, .034],
  [.68, .034, -.034, .026],
  [.72, .03, -.03, .022],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Sandy tan, the head warmer, scattered with brown spots; white below.
  const spots = smoothstep(.28, .4, noise(p.z * 52 + p.x * 20, 3) * noise(p.y * 60 + p.x * 40, 8));
  let c = mix(SAND, HEAD, 1 - smoothstep(.1, .26, s));
  c = mix(c, PALE, .6 * smoothstep(.3, .6, noise(p.z * 17, 5)));
  c = mix(c, SPOT, .8 * spots);
  return mix(c, BELLY, smoothstep(1.9, 2.6, theta));
};

export const FLYING_GURNARD: SharkDesign = {
  rig, nose: .36, bodyEnd: .72, frontDome: .012,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.1, SQUARE], [.72, SQUARE]],
  squareBottom: [[0, 2], [.1, SQUARE], [.72, SQUARE]],
  ridges: [{ angle: .55, height: [[0, 0], [.04, .006], [.14, .01], [.28, 0]] }],
  rings: 52, columnsAbove: 8, columnsBelow: 7,
  boundary: () => 2.0, boundaryGap: .3,
  paint: skin,
};

export function buildFlyingGurnard() {
  const ctx = sharkContext(FLYING_GURNARD);
  const { mesh, bones } = ctx;
  ctx.body();

  /** The angle round the body at axial position s of the flank point at height y. */
  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos((up ? 1 : -1) * f ** (SQUARE / 2));
  };

  // A small mouth under the blunt snout.
  for (const side of [1, -1]) {
    const gape = [[.006, 2.25], [.03, 2.15], [.06, 2.2]] as const;
    ctx.ribbon(gape.map(([s, t]) => [s, side * t] as const), (t) => .004 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0013);
  }

  // A long, stout spine on each cheek, swept back along the flank, and a long spike on the nape.
  for (const side of [1, -1]) {
    const from = ctx.surface(.1, side * 1.9, 0);
    tube(ctx, [from, from.clone().add(new Vector3(side * .012, -.004, -.1)), from.clone().add(new Vector3(side * .02, -.008, -.2))],
      (t) => .011 * (1 - t) ** .9 + .001, (t) => mix(PALE, SPINE, t), { sides: 5, stations: 6 });
  }
  const nape = new Vector3(0, ctx.yTop(.15) - .008, ctx.z(.15));
  tube(ctx, [nape, nape.clone().add(new Vector3(0, .09, -.07)), nape.clone().add(new Vector3(0, .17, -.18))],
    (t) => .008 * (1 - t) ** .9 + .0008, (t) => mix(SAND, SPINE, t), { sides: 5, stations: 6 });

  // A low second dorsal fin and a matching anal fin on the slender stock, spotted.
  const finColor = (v: number, u: number, seed: number) => mix(mix(FIN, FIN_DARK, .8 * smoothstep(.45, .55, noise(v * 9 + u * 14, seed))), FIN_EDGE, .4 * smoothstep(.8, 1, v));
  const dorsal = ctx.midlineFin({
    le: [[-.012, .38], [0, .385], [.02, .4], [.04, .44], [.044, .5]],
    te: [[-.012, .66], [0, .655], [.02, .64], [.04, .6], [.044, .56]],
    height: .044, thickness: .005, stations: 8, chordPoints: 6, bone: 'Dorsal',
    color: (_p, v, u) => finColor(v, u, 2),
  });
  ctx.midlineFin({
    le: [[-.012, .4], [0, .405], [.014, .42], [.028, .46], [.03, .52]],
    te: [[-.012, .66], [0, .655], [.014, .64], [.028, .6], [.03, .56]],
    height: .03, thickness: .005, stations: 7, chordPoints: 6, ventral: true,
    color: (_p, v, u) => finColor(v, u, 4),
  });

  // The wings: huge pectoral fins fanned out and back from behind the gill cover, the front rays short and the outer
  // ones long, pale and spotted, the rim and the end of the wing electric blue.
  const pectorals: Vector3[] = [];
  const edge = (t: number, u: number) => Math.max(smoothstep(.72, .95, t), smoothstep(.8, 1, Math.abs(2 * u - 1)));
  for (const side of [1, -1]) {
    const s = .17, theta = side * angle(s, -.012);
    const root = ctx.surface(s, theta, 0);
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * .5, .02, -.86).normalize(), up: new Vector3(side * .86, .05, .5).normalize(), facing: new Vector3(0, 1, 0),
      length: .6, half: (t) => .01 + .18 * Math.sin(Math.min(1, t * 1.15) * Math.PI * .5) ** .8 * Math.sqrt(Math.max(0, 1 - ((t - .1) / .9) ** 3)),
      thickness: .006, stations: 16, chordPoints: 12, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t, u) => {
        let c = mix(WING, WING_SPOT, .85 * smoothstep(.1, .2, noise(t * 46 + 3, 4) * noise(u * 52, 9)));
        c = mix(c, FIN_EDGE, .35 * smoothstep(.55, .75, Math.sin(u * 70) * .5 + .5));
        return mix(c, mix(WING_TEAL, WING_BLUE, smoothstep(.85, 1, t)), .9 * edge(t, u));
      },
    });
    pectorals.push(root);
  }
  // Long pelvic fins it walks on, forward and down.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.12, side * 2.5);
    leafFin(ctx, {
      root: ctx.surface(.12, side * 2.5, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .3, -.4, -.86).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .15, half: (t) => .024 * Math.min(1, (t + .2) / .4) * (1 - .5 * t),
      thickness: .006, stations: 6, chordPoints: 5, side, color: (t) => mix(FIN, WING_BLUE, .5 * smoothstep(.6, 1, t)),
    });
  }

  // A small tail, orange-red with dark bars.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .075, high: axis + .075,
    le: [[axis - .075, .86], [axis - .06, .8], [axis - .04, .76], [axis - .02, .73], [axis, .71], [axis + .02, .73], [axis + .04, .76], [axis + .06, .8], [axis + .075, .86]],
    te: [[axis - .075, .86], [axis - .06, .9], [axis - .04, .93], [axis - .02, .945], [axis, .95], [axis + .02, .945], [axis + .04, .93], [axis + .06, .9], [axis + .075, .86]],
    thickness: (y) => .004 + .007 * Math.max(0, 1 - Math.abs(y - axis) / .08) ** 1.2,
    upperPivot: .03, lowerPivot: .03, stations: 14,
    color: (_p, v, u) => mix(mix(hex('#cf7f52'), FIN_DARK, .75 * smoothstep(.6, .66, Math.sin(u * 15 + v * 2) * .5 + .5)), FIN_EDGE, .45 * smoothstep(.85, 1, u)),
  });

  // A big eye on the side of the head, an orange iris in a dark ring.
  const eyeS = .075, eyeTheta = 1.1;
  ctx.eyes({ s: eyeS, theta: eyeTheta, radius: .03, color: IRIS_RIM, sink: .3, glint: false });
  ctx.eyes({ s: eyeS, theta: eyeTheta, radius: .024, color: IRIS, sink: .15, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: eyeTheta, radius: .012, color: PUPIL, sink: -.3 });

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
