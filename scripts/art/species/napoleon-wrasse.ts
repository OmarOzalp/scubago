/**
 * Napoleon wrasse (Cheilinus undulatus): the giant wrasse, deep and thick, with a hump on its forehead that grows with age, big soft lips and
 * a small, turning eye with two dark lines running back from it. The blue-green face is covered in a maze of fine orange lines, the
 * sea-green flank in upright dark strokes, one to a scale; the dorsal and anal fins end in long points beside a broad, rounded,
 * yellow-edged tail. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, lumps, rays, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const SEA = hex('#5fb59c'), LEAF = hex('#8cc79a'), MINT = hex('#c3e6d2'), FACE = hex('#2f93b8'), AZURE = hex('#4fb4d6'), MAZE = hex('#f0a45c'), OCHRE = hex('#b9a548'), INK = hex('#17383c'), LIPS = hex('#8fcfd8'), YELLOW = hex('#f3dc4e');

const at = traced({ snout: [.2505, .315], end: .966, tilt: -8, level: [.55, .325] });
const dorsal: XY[] = [[.44, .188], [.47, .172], [.52, .166], [.58, .176], [.64, .193], [.7, .212], [.76, .233], [.81, .255], [.85, .278], [.888, .303], [.86, .316], [.83, .333], [.8, .347]];
const anal: XY[] = [[.59, .458], [.63, .482], [.68, .505], [.74, .521], [.8, .53], [.872, .538], [.845, .513], [.82, .488], [.79, .458]];
const mouth = stroke(at([.247, .338], [.262, .342], [.28, .35], [.299, .362], [.306, .372]), .0045), lips = area(at([.235, .335], [.248, .308], [.262, .306], [.28, .318], [.295, .335], [.304, .355], [.31, .375], [.29, .381], [.26, .37], [.24, .355]));
const face = area(at([.23, .33], [.27, .28], [.33, .25], [.345, .2], [.4, .17], [.45, .2], [.455, .27], [.465, .33], [.445, .38], [.41, .42], [.35, .43], [.26, .39]));
const hump = area(at([.335, .24], [.345, .205], [.38, .175], [.44, .17], [.5, .17], [.51, .2], [.47, .235], [.42, .24], [.385, .23]));
const lines = any(stroke(at([.374, .279], [.4, .29], [.425, .291], [.447, .287]), (t) => .0052 * (1 - .5 * t)), stroke(at([.376, .27], [.402, .278], [.43, .277], [.452, .271]), (t) => .0042 * (1 - .5 * t)), stroke(at([.355, .283], [.34, .298], [.322, .312]), (t) => .0032 * (1 - .5 * t)));
const gill = stroke(at([.455, .3], [.469, .33], [.46, .362], [.437, .392], [.41, .415]), (t) => .005 * Math.sin(Math.PI * t));

/** A maze of fine lines: the edge between hill and hollow of two crossing ripples. */
const maze = (x: number, y: number) => Math.abs(Math.sin(x * 190 + 6 * lumps(x * 42, y * 42, 5)) + Math.sin(y * 210 + 6 * lumps(x * 42, y * 42, 8)));
/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  let c = mix(mix(SEA, LEAF, smoothstep(-.05, .15, y)), MINT, .6 * smoothstep(-.02, -.17, y));
  // A dark upright stroke or two on every scale, a little bent, row by row.
  const row = Math.round(y / .036), u = x / .026 + (row & 1) * .5 + .3 * lumps(x * 30, y * 40, 2), a = Math.abs(u - Math.floor(u) - .5), b = Math.abs(y / .036 - row);
  c = mix(c, INK, .62 * smoothstep(.2, .1, a) * smoothstep(.5, .38, b) * smoothstep(.3, .4, x) * (1 - .5 * smoothstep(.1, .19, y)));
  return c;
};

export function buildNapoleonWrasse() {
  const fish = fishContext({
    rig: SWIM_RIGS['napoleon-wrasse'] as SharkRig, nose: .4, texels: [512, 208], rings: 46, round: 26,
    back: at([.2505, .316], [.253, .309], [.26, .304], [.271, .3035], [.282, .296], [.296, .283], [.312, .27], [.33, .259], [.341, .24], [.349, .22], [.365, .203], [.39, .193], [.43, .187], [.48, .185], [.53, .19], [.58, .202], [.63, .222], [.68, .254], [.73, .295], [.78, .334], [.82, .352], [.85, .358], [.88, .37], [.9, .395]),
    belly: at([.2502, .319], [.249, .331], [.2485, .346], [.253, .361], [.264, .371], [.28, .3775], [.295, .383], [.315, .397], [.35, .411], [.39, .424], [.43, .438], [.48, .45], [.53, .457], [.58, .46], [.64, .459], [.7, .454], [.75, .449], [.79, .453], [.82, .46], [.85, .458], [.88, .442], [.9, .42]),
    thick: [[0, .034], [.02, .05], [.05, .058], [.09, .064], [.16, .084], [.28, .102], [.42, .1], [.55, .085], [.68, .06], [.8, .034], [.87, .016], [.915, .001]],
    above: [[0, 2.2], [1, 1.75]], below: [[0, 2.3], [1, 1.8]],
    paint: (x, y) => {
      const on = face(x, y);
      let c = lay(flank(x, y), mix(FACE, AZURE, smoothstep(0, -.12, y)), on, .03);
      c = lay(c, OCHRE, hump(x, y), .03, .55);
      c = mix(c, MAZE, .6 * smoothstep(.34, .16, maze(x, y)) * smoothstep(-.01, .03, on) * smoothstep(-.17, -.1, y) * smoothstep(.34, .22, x));
      const dots = scattered(x * 40, y * 40, 7, .7);
      c = lay(c, MINT, Math.min((.17 - dots.near) / 40, hump(x, y)), .002, .85);
      c = lay(c, INK, lines(x, y), .002); c = lay(c, INK, gill(x, y), .003, .6);
      c = lay(c, mix(LIPS, MAZE, .35 * smoothstep(.3, .1, maze(x, y))), lips(x, y), .004, .95);
      return lay(c, INK, mouth(x, y), .003);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.3, 1], belly: [.45, 1] });
  // Its fins are ruled with fine wavy lines along them.
  const fin = (count: number) => (t: number, v: number, x: number, y: number): RGB => mix(mix(mix(SEA, LEAF, .5), INK, .55 * smoothstep(-.2, .5, Math.sin(v * 48 + 3 * lumps(x * 30, y * 30, 4))) * smoothstep(.05, .2, v)), AZURE, .35 * rays(t, count) + .6 * smoothstep(.93, 1, v));
  fish.ridge({ from: at.one([.44, .187])[0], to: at.one([.795, .34])[0], bone: 'Dorsal', cols: 32, rows: 5, edge: at(...dorsal), paint: fin(24) });
  fish.ridge({ under: true, from: at.one([.59, .46])[0], to: at.one([.79, .453])[0], cols: 26, rows: 5, edge: at(...anal), paint: fin(16) });
  const tail = fish.tail({
    at: at.one([.838, .407])[0], half: .063, cols: 26, edge: at([.866, .535], [.898, .541], [.926, .524], [.945, .49], [.957, .45], [.96, .41], [.952, .377], [.932, .352], [.9, .343], [.87, .344]),
    paint: (t, v, x, y) => {
      const net = scattered(x * 52, y * 52, 9, .7);
      const c = lay(mix(flank(x, y), LEAF, smoothstep(.05, .3, v)), INK, Math.min(.012, (.34 - net.near) / 52) + .01 * smoothstep(.12, .3, v) - .01, .002, .7);
      return lay(lay(mix(c, INK, .3 * rays(t, 14) * smoothstep(.2, .5, v)), INK, v - .88, .04, .7), YELLOW, v - .945, .012);
    },
  });
  const pectorals = fish.pair({
    root: at.one([.468, .378]), base: [[0, -.032], [0, .034]], edge: [[.045, -.08], [.1, -.095], [.15, -.07], [.178, -.015], [.172, .045], [.125, .078], [.06, .068]], out: .6, roll: .15,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => lay(mix(mix(MINT, SEA, .4), INK, .3 * rays(t, 14) * smoothstep(.1, .4, v)), YELLOW, .16 - v, .08, .8),
  });
  fish.pair({ root: at.one([.485, .446]), base: [[-.025, 0], [.035, 0]], edge: [[.08, -.06], [.14, -.095], [.21, -.105], [.15, -.035], [.09, .002]], out: .18, roll: -.2, cols: 8, rows: 4, paint: (t) => mix(MINT, AZURE, .7 * rays(t, 6)) });
  fish.eye({ at: at.one([.365, .274]), radius: .0195, rings: [[1, FACE], [.86, hex('#e8a24a')], [.55, hex('#06080a')]] });
  return fish.rigBones({ tail, pectorals });
}
