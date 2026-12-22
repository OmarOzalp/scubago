/**
 * Stoplight parrotfish (Sparisoma viride), a grown male: a smooth, blunt, blue-green fish, each of its big scales edged in rose. Salmon bands
 * run back over the face from the mouth and the eye; a bright yellow spot sits at the top corner of the gill cover, whose edge is rose-red; there are
 * yellow scales at the root of the tail and an orange-yellow crescent across it. The dorsal is rosy, the anal violet and blue, and
 * the tail's lobes draw out into points. Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges, ovals, tiles } from './reef-disc-kit';

const GREEN = hex('#1aae90'), TEAL = hex('#1b93a8'), AQUA = hex('#4fc6b4'), ROSE = hex('#e0709a'), SALMON = hex('#f2937e'), MAUVE = hex('#8f7f86'), CORAL = hex('#ff5a4e'), YELLOW = hex('#ffdf14'), ORANGE = hex('#ffa012');
const BLUE = hex('#1f86ea'), SKY = hex('#52c4ff'), VIOLET = hex('#9a4fc0'), INK = hex('#10303a'), WHITE = hex('#f6f7f2');

const at = traced({ snout: [.131, .397], end: 1.02, tilt: 16, level: [.5, .3] });
const dorsal: XY[] = [[.3, .198], [.318, .165], [.35, .14], [.4, .12], [.46, .107], [.52, .102], [.58, .103], [.635, .11], [.68, .12], [.712, .132], [.722, .15]];
const anal: XY[] = [[.565, .386], [.6, .384], [.64, .367], [.68, .334], [.715, .293], [.742, .252], [.746, .234]];
// The tail, drawn level behind its stock (which the photographs show swung to a side): back from there, and up and down.
const [tx, ty] = at.one([.735, .192]), behind = (points: readonly XY[]) => [...points.map(([x, y]) => [tx + x, ty - y] as const), ...[...points].reverse().filter(([, y]) => y > 0).map(([x, y]) => [tx + x, ty + y] as const)];
const front = behind([[.27, .147], [.2, .127], [.14, .101], [.08, .072], [.03, .053], [0, .045], [-.02, .03]]), trail = behind([[.27, .149], [.212, .119], [.168, .086], [.145, .05], [.137, 0]]);
const upperBand = area(at([.135, .37], [.15, .338], [.18, .3], [.205, .275], [.212, .285], [.206, .3], [.18, .335], [.16, .365])), browBand = area(at([.232, .307], [.24, .29], [.27, .273], [.3, .265], [.298, .275], [.27, .29], [.245, .304]));
const cheek = area(at([.163, .388], [.18, .374], [.21, .366], [.235, .354], [.27, .35], [.27, .362], [.245, .372], [.215, .385], [.18, .394])), nape = area(at([.225, .27], [.25, .245], [.3, .21], [.33, .205], [.31, .23], [.275, .25], [.24, .272]));
const gill = stroke(at([.313, .325], [.312, .355], [.304, .388], [.295, .418], [.286, .45]), (t) => .0095 * Math.sin(Math.PI * Math.min(1, .12 + t * .85)));
const spot = disc(...at.one([.318, .302]), .0135), roots = ovals(([[74.7, 15.8, 1.1, 1], [73.8, 18, 1, .9], [75.8, 18, .9, .8], [75, 20, 1, .9], [76.9, 20, 1.1, .8], [76.4, 16.2, .8, .7]] as const).map(([x, y, a, b]) => [...at.one([x / 100, y / 100]), a / 88, b / 88, .3] as const));
const crescent = stroke(behind([[.172, .1], [.135, .074], [.113, .04], [.107, 0]]), (t) => .015 * Math.sin(Math.PI * Math.min(1, .08 + t * .86))), inner = stroke(behind([[.21, .124], [.16, .09], [.137, .05], [.13, 0]]), .008);
const mouth = stroke(at([.13, .39], [.148, .3925], [.168, .388]), .0032), teeth = area(at([.126, .383], [.142, .386], [.143, .396], [.13, .398])), throat = area(at([.13, .4], [.16, .4], [.21, .41], [.28, .43], [.3, .47], [.2, .47], [.13, .43]));

/** The flank, the fins' roots and the tail stock. */
const flank = (x: number, y: number): RGB => {
  let c = mix(mix(GREEN, TEAL, smoothstep(.02, .14, y)), AQUA, .75 * smoothstep(-.02, -.18, y));
  c = mix(c, SALMON, .35 * smoothstep(-.06, -.2, y) * smoothstep(.2, .35, x));
  const scale = tiles(x, y, .058), on = smoothstep(.19, .26, x) * (1 - smoothstep(.76, .84, x));
  c = mix(c, scale.own > .5 ? AQUA : TEAL, .22 * on * scale.own);
  c = mix(c, ROSE, .85 * (1 - smoothstep(.0025, .0075, scale.inside)) * on);
  return lay(c, YELLOW, roots(x, y), .004);
};

export function buildStoplightParrotfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['stoplight-parrotfish'] as SharkRig, nose: .4, texels: [512, 184], rings: 38,
    back: at([.131, .395], [.13, .384], [.132, .37], [.14, .353], [.16, .328], [.185, .3], [.21, .272], [.24, .246], [.28, .216], [.32, .19], [.36, .169], [.41, .152], [.47, .143], [.53, .14], [.58, .143], [.64, .151], [.69, .156], [.73, .15], [.76, .152], [.785, .172]),
    belly: at([.131, .399], [.137, .409], [.147, .418], [.165, .428], [.2, .439], [.25, .449], [.3, .456], [.36, .46], [.41, .456], [.46, .443], [.51, .419], [.56, .389], [.61, .353], [.65, .319], [.69, .277], [.72, .246], [.75, .229], [.775, .21], [.79, .18]),
    thick: [[0, .02], [.03, .042], [.08, .06], [.16, .077], [.28, .088], [.42, .084], [.55, .069], [.68, .046], [.75, .03], [.8, .015], [.84, .001]],
    above: [[0, 2], [1, 1.75]], below: [[0, 2], [1, 1.8]],
    paint: (x, y) => {
      const head = smoothstep(.27, .22, x);
      let c = mix(flank(x, y), mix(GREEN, TEAL, .5), .8 * head);
      c = lay(c, MAUVE, Math.max(upperBand(x, y), nape(x, y)), .012, .7); c = lay(c, SALMON, any(browBand, cheek)(x, y), .005, .95);
      c = lay(c, AQUA, throat(x, y), .014, .8);
      c = lay(c, CORAL, gill(x, y), .003); c = lay(c, YELLOW, spot(x, y), .003);
      c = lay(c, BLUE, .02 - Math.hypot(x - .008, y - at.one([.138, .39])[1]), .012, .7); c = lay(c, WHITE, teeth(x, y), .002);
      return lay(c, hex('#8a2f3a'), mouth(x, y), .002);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.74, 1], belly: [.74, 1] });
  const crown = stroke(at(...dorsal), .006), keel = stroke(at(...anal), .013);
  fish.ridge({ from: at.one([.3, .2])[0], to: at.one([.715, .152])[0], bone: 'Dorsal', cols: 30, edge: at(...dorsal), paint: (t, v, x, y) => lay(mix(mix(SALMON, ROSE, .5), MAUVE, .45 * rays(t, 20) * smoothstep(.05, .3, v)), BLUE, crown(x, y), .003, .9) });
  fish.ridge({ under: true, from: at.one([.565, .385])[0], to: at.one([.735, .235])[0], cols: 20, edge: at(...anal), paint: (t, v, x, y) => lay(mix(ROSE, VIOLET, .4 + .4 * rays(t, 11)), SKY, keel(x, y), .003) });
  const low = stroke(front.slice(0, 5), .0085), high = stroke(front.slice(-5), .0085);
  const tail = fish.forked({
    front, trail, thickness: .008, stations: 32, upperPivot: .055, lowerPivot: .055,
    paint: (_u, x, y) => {
      let c = mix(mix(GREEN, AQUA, .4), INK, .3 * rays(.5 + Math.atan2(y - ty, x - tx) / 2.4, 24, .2));
      c = lay(c, BLUE, inner(x, y), .004); c = lay(c, ORANGE, crescent(x, y), .003); c = lay(c, YELLOW, crescent(x, y) - .006, .005, .5); c = lay(c, YELLOW, roots(x, y), .004);
      return lay(c, BLUE, Math.max(low(x, y), high(x, y)), .003);
    },
  });
  const pectorals = fish.pair({
    root: at.one([.315, .335]), base: [[0, -.026], [0, .028]], edge: [[.05, -.055], [.11, -.055], [.155, -.02], [.165, .025], [.14, .062], [.07, .055]], out: .55, roll: .1,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => lay(mix(mix(SALMON, TEAL, smoothstep(.05, .5, v)), INK, .4 * rays(t, 13) * smoothstep(.2, .5, v)), SKY, t - .93, .03),
  });
  fish.pair({ root: at.one([.375, .455]), base: [[-.02, 0], [.03, 0]], edge: [[.08, -.045], [.14, -.065], [.195, -.06], [.13, -.018], [.08, .005]], out: .15, roll: -.15, cols: 8, rows: 4, paint: (t) => lay(mix(SALMON, ROSE, .5 * rays(t, 5)), SKY, .22 - t, .05) });
  fish.eye({ at: at.one([.218, .313]), radius: .0245, rings: [[1, hex('#1a7fa0')], [.86, SALMON], [.5, hex('#06080a')]] });
  return fish.rigBones({ tail, pectorals });
}
