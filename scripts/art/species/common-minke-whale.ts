/**
 * Common minke whale (Balaenoptera acutorostrata): the smallest rorqual, sleek and spindle-shaped. A sharply
 * pointed, flat-topped head (a narrow V from above) with one ridge down the rostrum and twin blowholes behind
 * a splash guard; a near-straight mouth line; short pleats under the throat ending behind the flippers; short,
 * slim, pointed flippers crossed by a bright white band; a tall, hooked dorsal fin two thirds of the way back;
 * a deep, narrow tail stock; broad flukes with pointed tips and a notch at the middle. Dark slate above and white
 * below, with pale grey swaths sweeping up the flanks ahead of and behind a dark patch over the flippers.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { blendSkins, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';

const BACK = hex('#2b3036'), FLANK = hex('#454c53'), CHEVRON = hex('#a7aeb3'), BELLY = hex('#eceeed'), PLEAT = hex('#b9bfc2');
const EYE = hex('#060708'), BLOWHOLE = hex('#15181c'), MOUTH = hex('#1a1d21'), BAND = hex('#f3f4f2'), FLUKE_UNDER = hex('#c9ced0');

const rig = SWIM_RIGS['common-minke-whale'] as CetaceanRig;

const bump = (s: number, at: number, width: number) => Math.exp(-(((s - at) / width) ** 2));
/**
 * Angle from the dorsal midline where the pale belly begins: a white lower jaw, a pale swath rising up behind the head, a dark
 * patch over the flippers reaching low, a second, higher pale swath behind it, and only the underside white along the tail stock.
 */
const bellyEdge = (s: number) => 1.62 - .35 * bump(s, .2, .035) + .43 * bump(s, .32, .055) - .5 * bump(s, .5, .07) + .4 * smoothstep(.62, .85, s);

function skinColor(s: number, theta: number, p: Vector3): RGB {
  const edge = bellyEdge(s) + .05 * noise(p.z * 11 + p.y * 4, 4);
  const back = mix(BACK, FLANK, smoothstep(.45, 1.5, theta));
  // The swaths are pale grey where they reach up the flank, white underneath.
  const pale = mix(CHEVRON, BELLY, smoothstep(edge + .1, edge + .55, theta));
  return mix(back, pale, smoothstep(edge - .05, edge + .05, theta));
}

export const COMMON_MINKE_WHALE: SharkDesign = {
  rig, nose: .43, bodyEnd: .9,
  // A sharply pointed rostrum, a narrow V from above; the body fullest two fifths of the way back; a narrow tail stock.
  width: [[0, 0], [.008, .007], [.02, .014], [.04, .024], [.07, .035], [.1, .044], [.15, .055], [.2, .064], [.27, .071], [.34, .075], [.42, .075], [.5, .07], [.58, .061], [.65, .05], [.71, .039], [.77, .029], [.82, .022], [.86, .017], [.9, .013]],
  // The head's top flat and low to the blowholes, the back swelling behind them; the tail stock deep (it is narrow from above).
  top: [[0, 0], [.008, .005], [.03, .011], [.06, .017], [.1, .025], [.14, .034], [.18, .044], [.22, .054], [.28, .065], [.36, .072], [.45, .074], [.54, .071], [.6, .067], [.66, .062], [.72, .056], [.78, .05], [.83, .043], [.87, .036], [.9, .028]],
  bottom: [[0, 0], [.008, .006], [.03, .014], [.06, .023], [.1, .034], [.15, .047], [.2, .058], [.26, .066], [.33, .071], [.4, .072], [.48, .068], [.56, .061], [.63, .054], [.7, .048], [.76, .043], [.82, .037], [.86, .031], [.9, .024]],
  center: [[0, -.006], [.1, -.005], [.25, -.002], [.4, 0], [.7, .004], [.9, .006]],
  squareTop: [[0, 2], [.2, 2], [.6, 2], [.75, 1.85], [.9, 1.65]],
  squareBottom: [[0, 2], [.15, 2.1], [.45, 2.05], [.7, 1.85], [.9, 1.65]],
  // The single ridge down the middle of the rostrum, from the tip of the snout to the blowholes.
  ridges: [{ angle: 0, height: [[0, 0], [.015, .0025], [.06, .0035], [.11, .003], [.14, .0015], [.16, 0]] }],
  rings: 36, columnsAbove: 7, columnsBelow: 6,
  boundary: bellyEdge, boundaryGap: .08,
  paint: skinColor,
};

/** Half the fluke span, and how far back its tips reach (body lengths). */
const FLUKE = .125, FLUKE_TIP = .006;
/** The flipper's length and its chord at the root (body lengths). */
const FLIPPER_SPAN = .14, FLIPPER_CHORD = .05;

export function buildCommonMinkeWhale() {
  const ctx = sharkContext(COMMON_MINKE_WHALE);
  const { mesh, bones, z } = ctx;
  ctx.body();

  // The tall, hooked dorsal fin two thirds of the way back, its tip curving back past its trailing root.
  ctx.midlineFin({
    le: [[-.01, .616], [0, .62], [.013, .632], [.026, .647], [.036, .662], [.042, .675], [.046, .687]],
    te: [[-.01, .694], [0, .692], [.011, .688], [.022, .685], [.033, .683], [.04, .682], [.046, .687]],
    height: .046, thickness: .011, color: (_p, v) => mix(BACK, FLANK, .15 * (1 - v)),
  });

  // Short, slim, pointed flippers: dark, crossed on their outer face by the minke's bright white band; pale beneath.
  const spans = Array.from({ length: 13 }, (_, i) => -.008 + (FLIPPER_SPAN + .008) * i / 12);
  const sweep = (b: number) => .55 * Math.max(0, b) + .9 * Math.max(0, b) ** 2;
  const chord = (b: number) => FLIPPER_CHORD * Math.max(0, 1 - (Math.max(0, b) / (FLIPPER_SPAN + .001)) ** 1.6) ** .8;
  const flippers = ctx.pairedFin({
    rootS: .27, theta: 2.15, span: FLIPPER_SPAN, droop: .7, sweep: .35, thickness: .011, stations: 13,
    le: spans.map((b) => [b, sweep(b)] as const),
    te: spans.map((b) => [b, sweep(b) + chord(b)] as const),
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: (_p, v, _u, _left, face) => {
      // Dark at the root and the tip, the white band across its middle (on both faces, paler beneath).
      const band = smoothstep(.26, .32, v) * (1 - smoothstep(.6, .66, v));
      return mix(face < 0 ? mix(FLANK, CHEVRON, .35) : mix(FLANK, BACK, .3 * v), BAND, band);
    },
  });

  // Broad flukes, one blade from tip to tip: the leading edge sweeps back to pointed tips, the trailing edge is smooth,
  // a little concave toward the tips, with a notch at the middle.
  const tipS = .978;
  const lead = (a: number) => .872 + .072 * (a / FLUKE) ** 1.6;
  const trail = (a: number) => {
    const t = a / FLUKE;
    return .944 - .004 * Math.sin(Math.PI * t) + .018 * t ** 2.4 - .012 * Math.exp(-((a / .009) ** 2));
  };
  const margins = (a: number) => {
    const inner = FLUKE - FLUKE_TIP;
    const round = a <= inner ? 1 : Math.sqrt(Math.max(0, 1 - ((a - inner) / FLUKE_TIP) ** 2));
    return { le: tipS - (tipS - lead(a)) * round, te: tipS + (trail(a) - tipS) * round };
  };
  const across = (v: number) => FLUKE * (1 - 2 * v);
  const flukeY = ctx.center(.9);
  fin(mesh, {
    stations: 36, rootPoint: true, chordPoints: 5,
    le: (v) => { const x = across(v), a = Math.abs(x); return new Vector3(x, flukeY, z(margins(a).le)); },
    te: (v) => { const x = across(v), a = Math.abs(x); return new Vector3(x, flukeY, z(margins(a).te)); },
    thickness: (v) => .005 + .016 * Math.max(0, 1 - Math.abs(across(v)) / FLUKE) ** 1.3,
    side: new Vector3(0, 1, 0),
    color: (p, _v, u, face) => {
      if (face > 0) return mix(BACK, FLANK, .15 + .1 * u);
      // Underneath: pale grey, darkening toward the trailing edge and the tips.
      const margin = smoothstep(.75, .95, u) + smoothstep(.8, .97, Math.abs(p.x) / FLUKE);
      return mix(FLUKE_UNDER, FLANK, Math.min(1, .8 * margin));
    },
    skin: (p) => blendSkins({ Tail: 1 }, { [p.x >= 0 ? 'FlukeL' : 'FlukeR']: 1 }, smoothstep(.03, .09, Math.abs(p.x))),
  });

  // The throat pleats: many short furrows from the chin, ending behind the flippers.
  for (const side of [1, -1]) {
    for (let i = 0; i < 7; i++) {
      const base = Math.PI - (i + .5) * .14;
      const from = .03 + .01 * i, to = .41 - .02 * i;
      const line = Array.from({ length: 8 }, (_, j) => {
        const t = j / 7;
        return [from + (to - from) * t, side * (base - .08 * (1 - t) * (i / 7))] as const;
      });
      ctx.ribbon(line, (t) => .0011 * (.5 + .5 * Math.sin(Math.PI * t)), PLEAT);
    }
  }

  // The mouth line, almost straight from the tip of the snout to its corner below the eye.
  for (const side of [1, -1]) {
    ctx.ribbon([[.004, 1.56], [.04, 1.53], [.09, 1.52], [.14, 1.54], [.18, 1.58], [.2, 1.63], [.212, 1.68]].map(([s, theta]) => [s, side * theta] as const),
      (t) => .0014 * (.6 + .4 * Math.sin(Math.PI * t)), MOUTH);
  }
  ctx.eyes({ s: .205, theta: 1.52, radius: .0048, color: EYE, sink: .35 });
  // Twin blowholes, just behind the end of the rostral ridge.
  for (const side of [1, -1]) ctx.spot(.158, side * .06, .0045, BLOWHOLE, .4);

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
