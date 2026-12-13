/**
 * Common dolphin (Delphinus delphis): a slender, fast oceanic dolphin with a long, thin, dark beak set off by a crease
 * from a low, gently sloping melon; a tall, falcate dorsal fin at mid-back; slim, pointed dark flippers; horizontal
 * flukes. Its hourglass: a dark slate cape that dips in a V below the dorsal fin, a tan-cream patch ahead of the V from
 * behind the eye, a pale grey patch behind it running up toward the tail stock, a white belly, a dark ring round each
 * eye with a stripe from it to the beak, and a dark stripe from the jaw to the flipper.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { blendSkins, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';

const CAPE = hex('#2b303a'), DUSK = hex('#4a505a'), TAN = hex('#d6c196'), GREY = hex('#a3a9ae'), BELLY = hex('#eceeec');
const MOUTH = hex('#1f2228'), EYE = hex('#060708'), BLOWHOLE = hex('#1d2026');

const rig = SWIM_RIGS['common-dolphin'] as CetaceanRig;

const bump = (x: number, at: number, width: number) => Math.exp(-(((x - at) / width) ** 2));

/** The cape's lower edge (angle from the dorsal midline): over the head, high along the thorax, dipping in a V under the fin, high again behind. */
const capeEdge = (s: number) => 1.3 - .05 * smoothstep(.12, .3, s) + .62 * bump(s, .465, .065) - .25 * smoothstep(.5, .66, s) + .2 * smoothstep(.75, .9, s);
/** Where the white belly begins, narrowing behind the navel to nothing on the tail stock. */
const bellyEdge = (s: number) => 2.05 - .1 * smoothstep(.1, .3, s) + .7 * smoothstep(.56, .78, s);

function skinColor(s: number, theta: number, p: Vector3): RGB {
  const edge = capeEdge(s) + .03 * noise(p.z * 22, 3);
  // The hourglass: tan ahead of the V, grey behind it.
  const patch = mix(TAN, GREY, smoothstep(.41, .52, s));
  let color = mix(CAPE, patch, smoothstep(edge - .13, edge + .13, theta));
  color = mix(color, BELLY, smoothstep(bellyEdge(s) - .12, bellyEdge(s) + .12, theta) * smoothstep(.07, .12, s));
  // The head: dark over the melon and the beak, grey below the beak and on the throat.
  if (s < .14) {
    const head = smoothstep(.14, .1, s);
    color = mix(color, mix(CAPE, mix(GREY, BELLY, smoothstep(2.2, 2.8, theta)), smoothstep(1.55, 1.85, theta)), head);
  }
  // The flipper stripe: from the angle of the jaw down and back to the flipper.
  const stripeAt = 2.05 + .22 * smoothstep(.09, .2, s);
  color = mix(color, DUSK, .85 * smoothstep(.07, .1, s) * smoothstep(.215, .19, s) * bump(theta, stripeAt, .06));
  // The eye stripe: from the eye forward to the base of the beak, and a dark patch round the eye.
  const eyeAt = 1.48 + 1.6 * (.112 - s);
  color = mix(color, CAPE, smoothstep(.065, .08, s) * smoothstep(.125, .112, s) * bump(theta, eyeAt, .06));
  return mix(color, CAPE, .9 * bump(s, .112, .009) * bump(theta, 1.48, .1));
}

export const COMMON_DOLPHIN: SharkDesign = {
  rig, nose: .44, bodyEnd: .9, frontDome: .005,
  // A long, thin beak to s = .085, a low melon rising behind it; slender, deepest just ahead of the dorsal fin.
  width: [[0, 0], [.01, .009], [.03, .013], [.05, .016], [.07, .018], [.085, .021], [.1, .03], [.12, .04], [.15, .05], [.2, .06], [.28, .069], [.36, .072], [.44, .07], [.52, .062], [.6, .05], [.67, .037], [.73, .026], [.79, .018], [.84, .014], [.88, .011], [.9, .01]],
  top: [[0, 0], [.01, .007], [.03, .011], [.05, .013], [.07, .015], [.085, .018], [.095, .026], [.11, .038], [.13, .05], [.16, .061], [.2, .07], [.28, .08], [.36, .085], [.44, .083], [.52, .076], [.6, .065], [.67, .054], [.73, .045], [.79, .037], [.84, .03], [.88, .022], [.9, .016]],
  bottom: [[0, 0], [.01, .006], [.03, .01], [.05, .013], [.07, .016], [.09, .022], [.12, .032], [.16, .046], [.2, .056], [.28, .068], [.36, .073], [.44, .071], [.52, .064], [.6, .054], [.67, .044], [.73, .036], [.79, .029], [.84, .023], [.88, .018], [.9, .014]],
  center: [[0, -.01], [.06, -.009], [.1, -.005], [.15, -.002], [.3, 0], [.6, .004], [.85, .006], [.9, .006]],
  squareTop: [[0, 2], [.1, 2], [.3, 2.05], [.6, 2], [.75, 1.8], [.9, 1.65]],
  squareBottom: [[0, 2], [.1, 2.1], [.3, 2.1], [.6, 2], [.75, 1.8], [.9, 1.65]],
  rings: 44, columnsAbove: 7, columnsBelow: 6,
  boundary: () => 1.62, boundaryGap: .16,
  paint: skinColor,
};

/** Half the fluke span, and the rounding at each tip (body lengths). */
const FLUKE = .115, FLUKE_TIP = .008;

export function buildCommonDolphin() {
  const ctx = sharkContext(COMMON_DOLPHIN);
  const { mesh, bones, z } = ctx;
  ctx.body();

  // A tall, falcate dorsal fin: the pointed tip swept back well behind the base above a deeply concave trailing edge.
  ctx.midlineFin({
    le: [[-.01, .388], [0, .392], [.025, .41], [.05, .432], [.07, .46], [.082, .488], [.09, .518]],
    te: [[-.01, .532], [0, .528], [.015, .507], [.035, .49], [.055, .485], [.075, .494], [.09, .518]],
    height: .09, thickness: .014, color: (_p, v, u) => mix(CAPE, DUSK, .25 * (1 - Math.abs(2 * u - 1)) * v),
  });
  // Slim, pointed flippers low on the flanks, swept back.
  const flippers = ctx.pairedFin({
    rootS: .2, theta: 2.27, span: .12, droop: .5, sweep: .45, thickness: .012,
    le: [[-.012, 0], [0, 0], [.03, .017], [.06, .038], [.09, .06], [.11, .077], [.12, .088]],
    te: [[-.012, .046], [0, .047], [.03, .057], [.06, .068], [.09, .078], [.11, .085], [.12, .088]],
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: (_p, v, _u, _left, face) => (face > 0 ? mix(CAPE, DUSK, .3 * v) : mix(DUSK, GREY, .3)),
  });

  // Horizontal flukes, dark above, pointed and swept back, a notch at the middle.
  const tipS = .972;
  const lead = (a: number) => .87 + .095 * (a / FLUKE) ** 1.6;
  const trail = (a: number) => .948 + .028 * (a / FLUKE) ** 2 - .012 * Math.exp(-((a / .011) ** 2));
  const margins = (a: number) => {
    const inner = FLUKE - FLUKE_TIP;
    const round = a <= inner ? 1 : Math.sqrt(Math.max(0, 1 - ((a - inner) / FLUKE_TIP) ** 2));
    return { le: tipS - (tipS - lead(a)) * round, te: tipS + (trail(a) - tipS) * round };
  };
  const across = (v: number) => FLUKE * (1 - 2 * v);
  const flukeY = ctx.center(.9);
  fin(mesh, {
    stations: 22, rootPoint: true, chordPoints: 7,
    le: (v) => { const x = across(v), a = Math.abs(x); return new Vector3(x, flukeY, z(margins(a).le)); },
    te: (v) => { const x = across(v), a = Math.abs(x); return new Vector3(x, flukeY, z(margins(a).te)); },
    thickness: (v) => .005 + .015 * Math.max(0, 1 - Math.abs(across(v)) / FLUKE) ** 1.3,
    side: new Vector3(0, 1, 0),
    color: (_p, _v, u, face) => (face > 0 ? mix(CAPE, DUSK, .15 * u) : mix(DUSK, GREY, .35)),
    skin: (p) => blendSkins({ Tail: 1 }, { [p.x >= 0 ? 'FlukeL' : 'FlukeR']: 1 }, smoothstep(.035, .1, Math.abs(p.x))),
  });

  ctx.eyes({ s: .112, theta: 1.48, radius: .0062, color: EYE, sink: .35 });
  // The mouth's long line down each side of the beak, turning up a little at its corner.
  for (const side of [1, -1]) {
    ctx.ribbon([[.008, 1.8], [.025, 1.78], [.045, 1.76], [.065, 1.74], [.078, 1.7], [.088, 1.62], [.094, 1.54]].map(([s, theta]) => [s, side * theta] as const),
      (t) => .0012 * (.6 + .4 * Math.sin(Math.PI * t)), MOUTH);
  }
  ctx.spot(.15, 0, .005, BLOWHOLE, .45);

  ctx.spineBones();
  const flukeTip = (side: number) => new Vector3(side * .05, flukeY, z(.93));
  bones.push(
    { name: 'FlukeL', parent: 'Tail', position: flukeTip(1) },
    { name: 'FlukeR', parent: 'Tail', position: flukeTip(-1) },
    { name: 'PectoralL', parent: 'Root', position: flippers[0] },
    { name: 'PectoralR', parent: 'Root', position: flippers[1] },
  );
  return { mesh, bones };
}
