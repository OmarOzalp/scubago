/**
 * Spinner dolphin (Stenella longirostris): a small, very slender dolphin with the longest, thinnest beak of all, dark
 * above and tipped black, set off by a crease from a low melon; a small, erect, almost triangular dorsal fin at
 * mid-back; slim, pointed dark flippers; horizontal flukes. Three-toned: a dark grey cape over the back, dipping a
 * little under the fin, a band of paler grey along the flanks and a white belly; a dark stripe from the eye to the
 * flipper and another from the eye to the beak.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { blendSkins, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';

const CAPE = hex('#3a4048'), DUSK = hex('#4e555e'), BAND = hex('#8a929a'), GREY = hex('#a3a9ae'), BELLY = hex('#eceeec'), TIP = hex('#15171a');
const MOUTH = hex('#1f2228'), EYE = hex('#060708'), BLOWHOLE = hex('#1d2026');

const rig = SWIM_RIGS['spinner-dolphin'] as CetaceanRig;

const bump = (x: number, at: number, width: number) => Math.exp(-(((x - at) / width) ** 2));

/** The cape's lower edge (angle from the dorsal midline): high along the back, dipping a little under the fin, rising again behind. */
const capeEdge = (s: number) => 1.15 - .1 * smoothstep(.12, .3, s) + .2 * bump(s, .47, .08) - .15 * smoothstep(.6, .8, s);
/** Where the white belly begins, narrowing behind the navel to nothing on the tail stock. */
const bellyEdge = (s: number) => 2.0 - .1 * smoothstep(.1, .3, s) + .7 * smoothstep(.56, .8, s);

function skinColor(s: number, theta: number, p: Vector3): RGB {
  const edge = capeEdge(s) + .03 * noise(p.z * 22, 3);
  // Three tones: the dark cape, a paler band along the flanks, a white belly.
  let color = mix(CAPE, BAND, smoothstep(edge - .13, edge + .13, theta));
  color = mix(color, BELLY, smoothstep(bellyEdge(s) - .12, bellyEdge(s) + .12, theta) * smoothstep(.07, .12, s));
  // The head: dark over the melon and the beak, grey below the beak and on the throat.
  if (s < .15) {
    const head = smoothstep(.15, .11, s);
    color = mix(color, mix(CAPE, mix(GREY, BELLY, smoothstep(2.2, 2.8, theta)), smoothstep(1.55, 1.85, theta)), head);
    // The beak's black tip.
    color = mix(color, TIP, smoothstep(.03, .012, s));
  }
  // The flipper stripe: from the angle of the jaw down and back to the flipper.
  const stripeAt = 1.6 + .67 * smoothstep(.125, .215, s);
  color = mix(color, DUSK, .85 * smoothstep(.12, .135, s) * smoothstep(.225, .2, s) * bump(theta, stripeAt, .07));
  // The eye stripe: from the eye forward to the base of the beak, and a dark patch round the eye.
  const eyeAt = 1.48 + 1.2 * (.125 - s);
  color = mix(color, CAPE, smoothstep(.08, .095, s) * smoothstep(.135, .125, s) * bump(theta, eyeAt, .06));
  return mix(color, CAPE, .9 * bump(s, .125, .009) * bump(theta, 1.48, .1));
}

export const SPINNER_DOLPHIN: SharkDesign = {
  rig, nose: .44, bodyEnd: .9, frontDome: .005,
  // The longest, thinnest beak, to s = .1, a low melon rising behind it; very slender, deepest just ahead of the dorsal fin.
  width: [[0, 0], [.01, .007], [.03, .011], [.05, .013], [.07, .015], [.09, .017], [.1, .02], [.115, .028], [.135, .038], [.165, .048], [.21, .057], [.28, .065], [.36, .068], [.44, .066], [.52, .058], [.6, .047], [.67, .035], [.73, .025], [.79, .017], [.84, .013], [.88, .011], [.9, .01]],
  top: [[0, 0], [.01, .006], [.03, .009], [.05, .011], [.07, .013], [.09, .015], [.1, .018], [.11, .026], [.125, .037], [.145, .048], [.175, .058], [.21, .065], [.28, .074], [.36, .079], [.44, .078], [.52, .071], [.6, .061], [.67, .051], [.73, .043], [.79, .035], [.84, .028], [.88, .021], [.9, .015]],
  bottom: [[0, 0], [.01, .005], [.03, .008], [.05, .011], [.07, .013], [.09, .016], [.105, .02], [.13, .029], [.17, .042], [.21, .052], [.28, .063], [.36, .068], [.44, .066], [.52, .06], [.6, .051], [.67, .042], [.73, .034], [.79, .027], [.84, .022], [.88, .017], [.9, .013]],
  center: [[0, -.01], [.06, -.009], [.1, -.005], [.15, -.002], [.3, 0], [.6, .004], [.85, .006], [.9, .006]],
  squareTop: [[0, 2], [.1, 2], [.3, 2.05], [.6, 2], [.75, 1.8], [.9, 1.65]],
  squareBottom: [[0, 2], [.1, 2.1], [.3, 2.1], [.6, 2], [.75, 1.8], [.9, 1.65]],
  rings: 44, columnsAbove: 7, columnsBelow: 6,
  boundary: () => 1.62, boundaryGap: .16,
  paint: skinColor,
};

/** Half the fluke span, and the rounding at each tip (body lengths). */
const FLUKE = .108, FLUKE_TIP = .008;

export function buildSpinnerDolphin() {
  const ctx = sharkContext(SPINNER_DOLPHIN);
  const { mesh, bones, z } = ctx;
  ctx.body();

  // A small, erect, almost triangular dorsal fin, its tip only a little behind the back of its base.
  ctx.midlineFin({
    le: [[-.01, .4], [0, .404], [.02, .418], [.04, .434], [.055, .45], [.068, .468], [.076, .488]],
    te: [[-.01, .52], [0, .516], [.015, .503], [.035, .49], [.05, .484], [.065, .485], [.076, .488]],
    height: .076, thickness: .013, color: (_p, v, u) => mix(CAPE, DUSK, .25 * (1 - Math.abs(2 * u - 1)) * v),
  });
  // Slim, pointed flippers low on the flanks, swept back.
  const flippers = ctx.pairedFin({
    rootS: .215, theta: 2.27, span: .11, droop: .5, sweep: .45, thickness: .012,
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

  ctx.eyes({ s: .125, theta: 1.48, radius: .0058, color: EYE, sink: .35 });
  // The mouth's long line down each side of the beak, turning up a little at its corner.
  for (const side of [1, -1]) {
    ctx.ribbon([[.008, 1.8], [.03, 1.78], [.055, 1.76], [.078, 1.74], [.092, 1.7], [.102, 1.62], [.108, 1.54]].map(([s, theta]) => [s, side * theta] as const),
      (t) => .0012 * (.6 + .4 * Math.sin(Math.PI * t)), MOUTH);
  }
  ctx.spot(.16, 0, .0048, BLOWHOLE, .45);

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
