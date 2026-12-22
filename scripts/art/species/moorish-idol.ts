/**
 * Moorish idol (Zanclus cornutus): a tall, thin disc with a small tube of a snout, and a white banner, the drawn-out front of its dorsal fin,
 * that sweeps up and back over the tail. Two broad black bands with a white one between them that clears to yellow, white before the
 * first and a yellow tail stock behind the second; a black snout with an orange, black-edged saddle; a black tail with a white rim.
 * The anal fin drops to a point below, black and white-edged like the long pelvics. Traced from a photograph of its side (the banner,
 * which streams as the water takes it, raised a little higher than there).
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, hex, mix, path, smoothstep, type RGB } from './kit';
import { any, area, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const BLACK = hex('#0b0c11'), WHITE = hex('#fbfcfb'), YELLOW = hex('#ffe01a'), LEMON = hex('#fff07a'), ORANGE = hex('#ff8f12'), EDGE = hex('#dbe8ff'), GREY = hex('#c3cdd6');

const at = traced({ snout: [.2165, .343], end: .625, level: [.45, .37] });
const front = area(at([.28, .385], [.287, .368], [.288, .345], [.293, .318], [.29, .3], [.283, .285], [.3, .235], [.34, .19], [.371, .172], [.364, .2], [.36, .24], [.36, .28], [.365, .32], [.374, .36], [.38, .4], [.388, .428], [.402, .447], [.37, .47], [.3, .44]));
const rear = area(at([.449, .152], [.43, .172], [.412, .198], [.42, .222], [.427, .26], [.435, .3], [.445, .35], [.45, .39], [.455, .43], [.457, .456], [.475, .478], [.512, .492], [.54, .492], [.526, .455], [.513, .42], [.507, .38], [.499, .35], [.489, .32], [.482, .3], [.46, .273], [.441, .247], [.432, .22], [.433, .192]));
const snout = area(at([.2, .345], [.215, .318], [.25, .308], [.272, .3], [.283, .285], [.287, .27], [.295, .27], [.281, .303], [.273, .325], [.269, .352], [.266, .37], [.24, .37], [.21, .365]));
const saddle = area(at([.249, .325], [.258, .318], [.27, .314], [.267, .333], [.26, .343], [.255, .335])), jaw = stroke(at([.222, .3365], [.234, .3365], [.245, .3415], [.256, .352]), .004), mouth = stroke(at([.214, .343], [.226, .345], [.237, .349]), .0035);
const brow = any(stroke(at([.297, .283], [.302, .267], [.315, .241]), .0034), stroke(at([.287, .3], [.291, .314], [.301, .317]), .003)), gill = stroke(at([.31, .358], [.304, .375], [.307, .396], [.319, .417]), (t) => .005 * Math.sin(Math.PI * t));
const sun = area(at([.396, .222], [.42, .2], [.44, .23], [.46, .3], [.475, .38], [.455, .405], [.42, .395], [.4, .36], [.391, .29]));
const stock = area(at([.436, .2], [.56, .2], [.56, .4], [.522, .4], [.51, .418], [.5, .36], [.48, .3], [.45, .26]), true);
const anal: XY[] = [[.4, .447], [.425, .458], [.45, .474], [.48, .487], [.512, .495], [.53, .496], [.538, .487], [.534, .47], [.526, .44], [.521, .41], [.522, .385], [.524, .366]], rimAnal = stroke(at(...anal), .0075);
const rearDorsal: XY[] = [[.435, .204], [.446, .224], [.463, .246], [.483, .272], [.503, .3], [.522, .327]];

/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  // White before and below, yellow behind: the middle band clears from one to the other.
  let c = lay(WHITE, YELLOW, sun(x, y), .045);
  c = lay(c, YELLOW, stock(x, y), .004);
  c = lay(c, WHITE, rear(x, y) + .009, .002); c = lay(c, BLACK, rear(x, y), .0022);
  return lay(c, BLACK, front(x, y), .0022);
};

export function buildMoorishIdol() {
  const fish = fishContext({
    rig: SWIM_RIGS['moorish-idol'] as SharkRig, nose: .4, texels: [512, 200], rings: 46,
    back: at([.2165, .341], [.219, .333], [.23, .329], [.245, .324], [.262, .316], [.272, .305], [.282, .287], [.295, .266], [.31, .245], [.33, .218], [.35, .199], [.37, .188], [.39, .186], [.41, .195], [.43, .217], [.46, .257], [.49, .298], [.515, .326], [.528, .331], [.54, .336], [.546, .343]),
    belly: at([.2165, .345], [.219, .352], [.23, .355], [.245, .356], [.262, .357], [.272, .361], [.282, .376], [.295, .394], [.31, .411], [.33, .427], [.35, .435], [.37, .44], [.39, .444], [.42, .447], [.45, .441], [.48, .422], [.5, .397], [.515, .372], [.528, .362], [.54, .356], [.546, .349]),
    thick: [[0, .012], [.03, .02], [.08, .026], [.14, .042], [.2, .058], [.3, .072], [.42, .072], [.55, .054], [.66, .034], [.74, .02], [.78, .012], [.81, .0008]],
    above: [[0, 2], [.12, 1.9], [.3, 1.5], [1, 1.3]], below: [[0, 2], [.3, 1.8], [.5, 1.4], [1, 1.3]],
    paint: (x, y) => {
      let c = lay(flank(x, y), BLACK, snout(x, y), .0025);
      c = lay(c, YELLOW, saddle(x, y) + .003, .002); c = lay(c, ORANGE, saddle(x, y), .003);
      c = lay(c, EDGE, any(jaw, brow, gill)(x, y), .002);
      return lay(c, hex('#3a3f49'), mouth(x, y), .002);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.36, .85], belly: [.42, .85] });

  // The banner: the dorsal's first rays, white, narrowing from the shoulders to a thread over the tail.
  const run = (...points: XY[]) => path(at(...points).map(([x, y]) => [0, y, fish.z(x)] as const));
  const base = run([.374, .205], [.392, .2], [.415, .21], [.434, .217], [.443, .195], [.452, .165], [.467, .134], [.49, .107], [.52, .086], [.56, .07], [.605, .063], [.655, .068], [.703, .087], [.744, .114]);
  const edge = run([.37, .188], [.374, .172], [.383, .151], [.397, .13], [.42, .107], [.45, .086], [.485, .069], [.52, .058], [.56, .05], [.61, .048], [.66, .058], [.706, .08], [.747, .111]);
  fish.sheet({
    base, edge, cols: 40, rows: 4, facing: new Vector3(1, 0, 0), bend: (p, t, v) => { p.x += .006 * Math.sin(7 * t) * t * (1 - v); },
    paint: (t, v, p) => {
      const x = fish.sOf(p.z), high = smoothstep(at.one([0, .2])[1], at.one([0, .165])[1], p.y);
      const banner = mix(mix(WHITE, LEMON, .75 * smoothstep(.45, 0, v) * smoothstep(.62, .3, t)), GREY, .2 * rays(v, 5) * smoothstep(.95, .5, t));
      return lay(lay(mix(flank(x, p.y), banner, high), WHITE, rear(x, p.y) + .008, .002), BLACK, rear(x, p.y), .0022);
    },
    skin: (p) => blendSkins(fish.skin(Math.min(fish.sOf(p.z), .6)), { Dorsal: 1 }, smoothstep(.02, .3, p.y - .42)),
  });
  fish.ridge({ from: at.one([.42, .2])[0], to: at.one([.522, .33])[0], cols: 12, rows: 2, sink: .02, edge: at(...rearDorsal), paint: (_t, v, x, y) => lay(mix(flank(x, y), YELLOW, smoothstep(.45, .5, v)), BLACK, v - .96, .03, .5) });
  fish.ridge({ under: true, from: at.one([.4, .44])[0], to: at.one([.522, .366])[0], cols: 26, rows: 5, sink: .02, edge: at(...anal), paint: (_t, _v, x, y) => lay(flank(x, y), EDGE, rimAnal(x, y), .002) });
  const tail = fish.tail({
    at: at.one([.528, .346])[0], half: .036, edge: at([.615, .424], [.609, .4], [.603, .372], [.601, .35], [.604, .33], [.613, .308], [.628, .286]),
    paint: (t, v) => lay(lay(mix(BLACK, hex('#23262f'), .5 * rays(t, 16)), WHITE, .1 - v, .03), EDGE, v - .87, .02),
  });
  const pectorals = fish.pair({
    root: at.one([.362, .325]), base: [[0, -.03], [0, .03]], edge: [[.04, -.075], [.085, -.07], [.1, -.01], [.098, .05], [.075, .085], [.035, .065]], out: .45, roll: .1, cols: 10, rows: 3,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(WHITE, LEMON, smoothstep(0, .5, v)), hex('#5d6268'), .5 * rays(t, 12)),
  });
  fish.pair({
    root: at.one([.352, .432]), base: [[-.03, .004], [.03, 0]], edge: [[.05, -.13], [.1, -.195], [.16, -.225], [.11, -.12], [.07, -.03]], out: .1, roll: -.12, cols: 10, rows: 4,
    paint: (t) => lay(BLACK, EDGE, t - .92, .03),
  });
  fish.eye({ at: at.one([.299, .3]), radius: .03, rings: [[1, BLACK], [.86, EDGE], [.78, hex('#5a3a16')], [.55, hex('#030305')]] });
  return fish.rigBones({ tail, pectorals });
}
