/**
 * Short-finned pilot whale (Globicephala macrorhynchus): a big, robust oceanic dolphin with no beak. A bulbous,
 * rounded melon overhanging a short, upturned mouth; a low, very broad-based, hooked dorsal fin with a thick
 * leading edge set well forward, a third of the way back; long, slender, sickle-shaped flippers; a long, deep tail
 * stock keeled above and below; small flukes with pointed tips. Glossy black, with a grey saddle behind the dorsal
 * fin, a faint pale blaze rising behind the eye and a pale grey anchor-shaped patch on the chest.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { blendSkins, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';

const BLACK = hex('#1d2023'), SOOT = hex('#2a2e32'), SADDLE = hex('#6a7176'), ANCHOR = hex('#a5abaf');
const EYE = hex('#050607'), BLOWHOLE = hex('#0e1012'), MOUTH = hex('#0c0d0f');

const rig = SWIM_RIGS['short-finned-pilot-whale'] as CetaceanRig;

const bump = (x: number, at: number, width: number) => Math.exp(-(((x - at) / width) ** 2));

function skinColor(s: number, theta: number, p: Vector3): RGB {
  const a = Math.abs(theta);
  let color = mix(BLACK, SOOT, smoothstep(.4, 1.6, a) * .6);
  // The grey saddle behind the dorsal fin, fading out down the flanks and along the back.
  const saddle = bump(s, .45, .055) * (1 - smoothstep(.55, 1.05, a)) * (.85 + .15 * noise(p.z * 20 + p.x * 8, 3));
  color = mix(color, SADDLE, .9 * saddle);
  // A faint pale blaze rising up and back from behind the eye.
  const blaze = bump(s, .12 + .06 * (1.55 - a), .014) * smoothstep(.9, 1.15, a) * (1 - smoothstep(1.45, 1.6, a));
  color = mix(color, SADDLE, .45 * blaze);
  // The chest's anchor: a pale patch spreading between the flippers, a thin line running back along the belly.
  const width = .3 * bump(s, .21, .045) + .09 * smoothstep(.12, .16, s) * (1 - smoothstep(.5, .6, s));
  const anchor = smoothstep(Math.PI - width - .04, Math.PI - width + .04, a);
  return mix(color, ANCHOR, .85 * anchor);
}

export const SHORT_FINNED_PILOT_WHALE: SharkDesign = {
  rig, nose: .42, bodyEnd: .88, frontDome: .014,
  // A blunt, bulbous front, the body fullest under the dorsal fin, a long tail stock narrow from above.
  width: [[0, 0], [.005, .028], [.015, .046], [.03, .06], [.06, .074], [.1, .085], [.16, .095], [.22, .102], [.3, .104], [.38, .1], [.46, .09], [.54, .076], [.62, .056], [.7, .04], [.76, .029], [.82, .021], [.86, .017], [.88, .015]],
  // The rounded melon rises steeply from the mouth; the tail stock stays deep, keeled above and below.
  top: [[0, 0], [.005, .024], [.015, .042], [.03, .058], [.06, .076], [.1, .091], [.16, .104], [.22, .114], [.3, .118], [.38, .113], [.46, .102], [.54, .089], [.62, .072], [.7, .057], [.76, .046], [.82, .037], [.86, .031], [.88, .027]],
  bottom: [[0, 0], [.005, .012], [.015, .024], [.03, .036], [.06, .052], [.1, .068], [.16, .088], [.22, .102], [.3, .11], [.38, .108], [.46, .098], [.54, .085], [.62, .066], [.7, .051], [.76, .041], [.82, .033], [.86, .028], [.88, .025]],
  center: [[0, .03], [.03, .026], [.06, .02], [.1, .013], [.16, .006], [.25, .002], [.35, 0], [.6, .002], [.88, .004]],
  squareTop: [[0, 2], [.3, 2.05], [.55, 2], [.7, 1.7], [.8, 1.45], [.88, 1.4]],
  squareBottom: [[0, 2], [.3, 2.05], [.55, 2], [.7, 1.7], [.8, 1.45], [.88, 1.4]],
  rings: 36, columnsAbove: 7, columnsBelow: 6,
  boundary: () => Math.PI - .2, boundaryGap: .05,
  paint: skinColor,
};

/** Half the fluke span, and how far back its tips reach (body lengths). */
const FLUKE = .112, FLUKE_TIP = .005;
/** The flipper's length and its chord at the root (body lengths). */
const FLIPPER_SPAN = .17, FLIPPER_CHORD = .055;

export function buildShortFinnedPilotWhale() {
  const ctx = sharkContext(SHORT_FINNED_PILOT_WHALE);
  const { mesh, bones, z } = ctx;
  ctx.body();

  // The dorsal fin: low and very broad at its base, its thick leading edge rounding over into a tip hooked well back.
  ctx.midlineFin({
    le: [[-.012, .25], [0, .256], [.015, .266], [.03, .28], [.045, .298], [.057, .318], [.066, .34], [.071, .36], [.073, .376], [.072, .389], [.068, .399]],
    te: [[-.012, .42], [0, .414], [.012, .405], [.024, .398], [.036, .394], [.048, .393], [.06, .394], [.068, .399]],
    height: .072, thickness: .018, stations: 11, color: (_p, v) => mix(BLACK, SOOT, .25 * v),
  });

  // Long, slender flippers swept back into a sickle and pointed.
  const spans = Array.from({ length: 15 }, (_, i) => -.008 + (FLIPPER_SPAN + .008) * i / 14);
  const sweep = (b: number) => .12 * Math.max(0, b) + 2.6 * Math.max(0, b) ** 2;
  const chord = (b: number) => FLIPPER_CHORD * Math.max(0, 1 - (Math.max(0, b) / (FLIPPER_SPAN + .001)) ** 1.5) ** .75;
  const flippers = ctx.pairedFin({
    rootS: .17, theta: 2.2, span: FLIPPER_SPAN, droop: .4, sweep: .4, thickness: .012, stations: 15,
    le: spans.map((b) => [b, sweep(b)] as const),
    te: spans.map((b) => [b, sweep(b) + chord(b)] as const),
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: (_p, v, _u, _left, face) => mix(BLACK, SOOT, face < 0 ? .5 : .2 * v),
  });

  // Small flukes: pointed tips, the trailing edge a little concave toward them, a notch at the middle.
  const tipS = .965;
  const lead = (a: number) => .86 + .07 * (a / FLUKE) ** 1.4;
  const trail = (a: number) => {
    const t = a / FLUKE;
    return .93 - .004 * Math.sin(Math.PI * t) + .022 * t ** 2.2 - .01 * Math.exp(-((a / .008) ** 2));
  };
  const margins = (a: number) => {
    const inner = FLUKE - FLUKE_TIP;
    const round = a <= inner ? 1 : Math.sqrt(Math.max(0, 1 - ((a - inner) / FLUKE_TIP) ** 2));
    return { le: tipS - (tipS - lead(a)) * round, te: tipS + (trail(a) - tipS) * round };
  };
  const across = (v: number) => FLUKE * (1 - 2 * v);
  const flukeY = ctx.center(.88);
  fin(mesh, {
    stations: 30, rootPoint: true, chordPoints: 5,
    le: (v) => { const x = across(v), a = Math.abs(x); return new Vector3(x, flukeY, z(margins(a).le)); },
    te: (v) => { const x = across(v), a = Math.abs(x); return new Vector3(x, flukeY, z(margins(a).te)); },
    thickness: (v) => .005 + .015 * Math.max(0, 1 - Math.abs(across(v)) / FLUKE) ** 1.3,
    side: new Vector3(0, 1, 0),
    color: (_p, _v, u, face) => mix(BLACK, SOOT, face > 0 ? .15 * u : .45),
    skin: (p) => blendSkins({ Tail: 1 }, { [p.x >= 0 ? 'FlukeL' : 'FlukeR']: 1 }, smoothstep(.025, .07, Math.abs(p.x))),
  });

  // The short mouth under the overhanging melon, curving up at its corner.
  for (const side of [1, -1]) {
    ctx.ribbon([[.008, 2.2], [.02, 2.05], [.035, 1.94], [.05, 1.86], [.062, 1.8], [.07, 1.74]].map(([s, theta]) => [s, side * theta] as const),
      (t) => .0016 * (.6 + .4 * Math.sin(Math.PI * t)), MOUTH);
  }
  ctx.eyes({ s: .082, theta: 1.66, radius: .0052, color: EYE, sink: .35 });
  // The single crescent blowhole on top of the head, behind the melon.
  ctx.spot(.1, 0, .0065, BLOWHOLE, .4);

  ctx.spineBones();
  const flukeTip = (side: number) => new Vector3(side * .04, flukeY, z(.92));
  bones.push(
    { name: 'FlukeL', parent: 'Tail', position: flukeTip(1) },
    { name: 'FlukeR', parent: 'Tail', position: flukeTip(-1) },
    { name: 'PectoralL', parent: 'Root', position: flippers[0] },
    { name: 'PectoralR', parent: 'Root', position: flippers[1] },
  );
  return { mesh, bones };
}
