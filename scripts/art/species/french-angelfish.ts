/**
 * French angelfish (Pomacanthus paru), grown up: a tall, flat, near-black disc whose flank scales are each tipped with a short yellow dash; a
 * smoky blue-green face with a white mouth and chin, a yellow ring round the eye, yellow along the lower edge of the gill cover and an
 * orange-yellow bar at the pectoral's root. The dorsal's soft lobe is rounded and trails one long yellow thread past the dark, rounded
 * tail. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const NIGHT = hex('#14161c'), COAL = hex('#1f242b'), RAY = hex('#3a4048'), FACE = hex('#2f6672'), SMOKE = hex('#4c8a8e'), WHITE = hex('#f3f7f8'), YELLOW = hex('#ffe21e'), ORANGE = hex('#ffa51a'), BLACK = hex('#05060a');

const at = traced({ snout: [.1, .365], end: .88, level: [.5, .3995] });
const dorsal: XY[] = [[.29, .158], [.33, .136], [.37, .119], [.42, .106], [.5, .098], [.6, .098], [.67, .107], [.715, .122], [.75, .148], [.768, .185], [.773, .23], [.765, .275], [.745, .311], [.715, .339]];
const anal: XY[] = [[.43, .582], [.5, .607], [.56, .628], [.62, .643], [.68, .651], [.735, .654], [.782, .648], [.776, .605], [.765, .56], [.75, .51], [.733, .47], [.71, .432]];
const scaled = area(at([.3, .2], [.32, .16], [.37, .137], [.45, .124], [.54, .122], [.61, .155], [.665, .215], [.7, .29], [.73, .335], [.785, .35], [.8, .385], [.785, .425], [.73, .425], [.69, .48], [.63, .55], [.56, .6], [.48, .598], [.455, .54], [.41, .48], [.365, .435], [.335, .37], [.313, .28]));
const face = area(at([.09, .33], [.15, .29], [.2, .21], [.235, .195], [.262, .25], [.28, .3], [.285, .355], [.272, .395], [.24, .425], [.2, .438], [.155, .436], [.1, .41]));
const chin = area(at([.08, .33], [.128, .322], [.143, .335], [.148, .357], [.146, .395], [.156, .434], [.13, .44], [.08, .4])), mouth = stroke(at([.099, .365], [.115, .371], [.13, .371]), .0045);
const gill = stroke(at([.282, .3], [.284, .335], [.281, .365], [.268, .392], [.243, .419], [.215, .437], [.196, .442]), (t) => .0015 + .0075 * smoothstep(.35, .75, t) * (1 - smoothstep(.85, 1, t))), spine = area(at([.2, .432], [.214, .42], [.236, .43], [.22, .441]));
const freckle = stroke(at([.157, .312], [.18, .31]), .0065);

/** The yellow dashes on the scales, in rows; 1 on one. */
function dashes(x: number, y: number) {
  const wide = .0205, high = .024, row = Math.round(y / high), u = x / wide - (row & 1) * .5, a = u - Math.floor(u) - .5, b = y / high - row, wobble = .1 * Math.sin(row * 5.1 + Math.floor(u) * 3.7);
  return smoothstep(.15, .06, Math.abs(a + .8 * b * b - .1 + wobble)) * smoothstep(.45, .35, Math.abs(b));
}
/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  const c = mix(COAL, NIGHT, smoothstep(-.02, -.25, y)), inside = scaled(x, y), mark = dashes(x, y);
  return mix(c, YELLOW, mark * Math.max(smoothstep(-.008, .008, inside), .3 * smoothstep(-.1, -.02, inside) * smoothstep(.4, .55, x)));
};

export function buildFrenchAngelfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['french-angelfish'] as SharkRig, nose: .4, texels: [512, 184],
    back: at([.1, .362], [.104, .347], [.114, .338], [.13, .331], [.15, .303], [.17, .273], [.2, .235], [.24, .192], [.29, .158], [.35, .133], [.42, .12], [.5, .12], [.57, .142], [.64, .2], [.69, .272], [.73, .33], [.755, .345], [.775, .359], [.787, .376]),
    belly: at([.1, .366], [.104, .382], [.12, .402], [.14, .423], [.165, .446], [.2, .486], [.25, .527], [.3, .55], [.36, .569], [.43, .582], [.5, .58], [.57, .56], [.64, .515], [.69, .462], [.73, .425], [.755, .42], [.775, .407], [.787, .39]),
    thick: [[0, .016], [.03, .038], [.08, .054], [.16, .067], [.28, .074], [.42, .069], [.55, .057], [.68, .042], [.79, .026], [.84, .014], [.885, .0008]],
    above: [[0, 2], [.12, 1.9], [.3, 1.4], [1, 1.25]], below: [[0, 2], [.3, 1.9], [.5, 1.4], [1, 1.25]],
    paint: (x, y) => {
      let c = lay(flank(x, y), mix(FACE, SMOKE, smoothstep(.02, .14, y)), face(x, y), .016);
      c = lay(c, WHITE, chin(x, y), .005);
      c = lay(c, YELLOW, any(gill, spine)(x, y), .002); c = lay(c, hex('#e8efe0'), freckle(x, y), .003);
      c = lay(c, YELLOW, disc(...at.one([.207, .303]), .033)(x, y), .0025);
      return lay(c, hex('#2a3338'), mouth(x, y), .002);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.24, .95], belly: [.42, .95] });
  const fin = (count: number) => (t: number, v: number, x: number, y: number): RGB => mix(flank(x, y), RAY, .45 * rays(t, count) * smoothstep(.35, .75, v));
  fish.ridge({ from: at.one([.29, .158])[0], to: at.one([.735, .33])[0], bone: 'Dorsal', cols: 28, sink: .02, edge: at(...dorsal), paint: fin(38) });
  // The thread its soft rays trail.
  fish.ridge({ from: 0, to: 0, bone: 'Dorsal', cols: 10, rows: 1, base: at([.66, .118], [.72, .135], [.79, .16], [.858, .188]), edge: at([.66, .105], [.72, .119], [.79, .147], [.86, .184]), paint: (t) => mix(COAL, ORANGE, smoothstep(.3, .6, t)) });
  fish.ridge({ under: true, from: at.one([.43, .57])[0], to: at.one([.735, .42])[0], cols: 26, sink: .02, edge: at(...anal), paint: fin(32) });
  const tail = fish.tail({
    at: at.one([.755, .383])[0], half: .044, edge: at([.822, .512], [.848, .497], [.868, .462], [.878, .42], [.88, .375], [.876, .33], [.862, .298], [.838, .286]),
    paint: (t, v, x, y) => mix(flank(x, y), RAY, .5 * rays(t, 18) * smoothstep(.1, .4, v)),
  });
  const pectorals = fish.pair({
    root: at.one([.29, .42]), base: [[0, -.032], [-.004, .034]], edge: [[.05, -.08], [.1, -.075], [.14, -.03], [.15, .025], [.135, .075], [.08, .08]], out: .42, roll: .1, rows: 5,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    paint: (t, v) => lay(mix(NIGHT, RAY, .7 * rays(t, 14) * smoothstep(.3, .6, v)), ORANGE, .28 - v, .05),
  });
  fish.pair({ root: at.one([.29, .545]), base: [[-.02, 0], [.03, 0]], edge: [[.1, -.07], [.17, -.1], [.23, -.105], [.16, -.045], [.09, 0]], out: .12, roll: -.15, cols: 8, rows: 4, paint: (t) => mix(NIGHT, RAY, .7 * rays(t, 6)) });
  fish.eye({ at: at.one([.207, .303]), radius: .0245, rings: [[1, YELLOW], [.74, hex('#8a6a12')], [.6, BLACK]] });
  return fish.rigBones({ tail, pectorals });
}
