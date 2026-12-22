/**
 * Spot-fin porcupinefish (Diodon hystrix), at ease and not blown up: a long, broad-headed, slightly flattened fish with a blunt face, huge dark
 * eyes and a white beak of fused teeth in a wide mouth. Sandy above and white below, sprinkled all over, fins too, with small round
 * black spots; its long spines lie flat along the body, pointing back. The dorsal, the anal and the fan of the tail are rounded and
 * yellowish. Traced from photographs of its side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, rays, scattered, stroke, traced } from './draw';
import { fishContext, type FishContext } from './fish';
import { flushEdges, round } from './reef-disc-kit';

const SAND = hex('#d9c78c'), CREAM = hex('#ece3c2'), WHITE = hex('#f8f6ee'), BLACK = hex('#17130f'), YELLOW = hex('#e3cf6a'), SPINE = hex('#fbf3da'), BROWN = hex('#7d6a3e'), PINK = hex('#e4bfae');

const at = traced({ snout: [.068, .372], end: .92, tilt: -9, level: [.42, .395] });
const mouth = stroke(at([.0665, .384], [.082, .3885], [.103, .3885]), .0055), beak = area(at([.05, .372], [.08, .3745], [.086, .386], [.08, .398], [.05, .398])), lips = stroke(at([.06, .385], [.085, .388], [.105, .389]), .02);

const spots = (x: number, y: number, step: number, big: number) => { const mark = scattered(x / step, y / step, 8, .55); return (big * (.85 + .3 * mark.own) - mark.near) * step; };
/** The spines painted lying back, each a pale streak out of a dark spot. */
function streaks(x: number, y: number) {
  const high = .021, long = .062, row = Math.round(y / high), u = x / long + (row & 1) * .5 + .13 * Math.sin(row * 7.3), a = u - Math.floor(u), b = Math.abs(y / high - row);
  return (.2 * (1 - a) - b) * high * smoothstep(.02, .1, a) * smoothstep(.92, .75, a) + (a > .92 || a < .02 ? -.01 : 0);
}
/** The body, `arc` round it from the middle of the flank. */
const skin = (x: number, arc: number, up: number): RGB => {
  let c = mix(mix(WHITE, CREAM, smoothstep(.12, .4, up)), SAND, smoothstep(.45, .85, up));
  c = mix(c, BROWN, .28 * smoothstep(.82, 1, up));
  const body = smoothstep(.17, .26, x) * smoothstep(.76, .66, x);
  c = lay(c, SPINE, streaks(x, arc) - .02 * (1 - body), .0016, .9);
  return lay(c, BLACK, spots(x, arc, .031, .235) - .02 * smoothstep(.16, .06, up), .0018);
};

/** Its spines, lying back along the skin a little proud of it: slim, three-sided, `long` each. */
function layDown(fish: FishContext) {
  const { mesh } = fish;
  for (let row = 0; row < 9; row++) for (let k = 0; k < 7; k++) {
    const s = .2 + row * .058 + (k % 2) * .029, long = .06 * (1 - .35 * smoothstep(.45, .7, s));
    for (const side of k ? [1, -1] : [1]) {
      const theta = side * k * .3, root = fish.surface(s, theta, -.002), ahead = fish.surface(s + long, theta, .013), weights = fish.skin(s), n = fish.normal(s, theta);
      const along = ahead.clone().sub(root), across = new Vector3().crossVectors(along, n).normalize().multiplyScalar(.0042);
      mesh.begin();
      const a = mesh.vertex(root.clone().add(across), SAND, weights), b = mesh.vertex(root.clone().sub(across), SAND, weights), c = mesh.vertex(root.clone().addScaledVector(n, .0075), SPINE, weights), tip = mesh.vertex(ahead, SPINE, weights);
      mesh.tri(a, c, tip); mesh.tri(c, b, tip); mesh.tri(b, a, tip); mesh.tri(a, b, c);
      mesh.end();
    }
  }
}

export function buildPorcupinefish() {
  const fish: FishContext = fishContext({
    rig: SWIM_RIGS['porcupinefish'] as SharkRig, nose: .4, texels: [512, 230], rings: 38, round: 26,
    back: at([.068, .373], [.0735, .3625], [.079, .348], [.09, .327], [.108, .305], [.135, .287], [.175, .275], [.22, .268], [.28, .266], [.34, .271], [.4, .283], [.46, .3], [.52, .325], [.57, .354], [.62, .389], [.67, .425], [.71, .45], [.745, .467], [.775, .48], [.8, .505]),
    belly: at([.0675, .377], [.066, .395], [.071, .413], [.085, .433], [.11, .452], [.145, .466], [.19, .474], [.25, .479], [.32, .484], [.4, .492], [.47, .501], [.54, .511], [.6, .522], [.65, .533], [.7, .541], [.735, .545], [.765, .541], [.79, .525]),
    thick: [[0, .05], [.02, .08], [.06, .112], [.13, .142], [.22, .15], [.34, .142], [.48, .118], [.6, .088], [.7, .058], [.78, .036], [.84, .02], [.89, .003]],
    above: [[0, 2.2], [.2, 2.3], [1, 2]], below: [[0, 2.2], [.3, 2.5], [1, 2]], waist: [[0, .5], [.2, .46], [1, .5]],
    paint: (x, y, up, p) => {
      let c = skin(x, round(fish, x, p), up);
      c = lay(c, PINK, lips(x, y), .012, .5); c = lay(c, WHITE, beak(x, y), .003);
      return lay(c, BLACK, mouth(x, y), .003);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.86, 1], belly: [.86, 1] });
  layDown(fish);
  const fin = (count: number) => (t: number, v: number, x: number, y: number): RGB => lay(mix(mix(CREAM, YELLOW, smoothstep(.1, .6, v)), BROWN, .35 * rays(t, count) * smoothstep(.1, .4, v)), BLACK, spots(x, y, .0275, .22), .0018);
  fish.ridge({ from: at.one([.553, .345])[0], to: at.one([.625, .393])[0], ripple: true, cols: 14, edge: at([.553, .338], [.572, .3], [.602, .272], [.64, .272], [.668, .298], [.672, .338], [.652, .375], [.628, .394]), paint: fin(13), bow: .006 });
  fish.ridge({ under: true, ripple: true, from: at.one([.572, .516])[0], to: at.one([.645, .53])[0], cols: 14, edge: at([.572, .52], [.582, .56], [.605, .594], [.64, .612], [.674, .6], [.69, .57], [.676, .543], [.65, .532]), paint: fin(12), bow: .006 });
  const tail = fish.tail({
    at: at.one([.752, .508])[0], half: .052, cols: 22, edge: at([.79, .595], [.818, .626], [.85, .635], [.88, .613], [.897, .572], [.903, .525], [.898, .478], [.88, .449], [.85, .438], [.818, .444], [.786, .46]),
    paint: (t, v, x, y) => lay(mix(mix(CREAM, YELLOW, smoothstep(.2, .7, v)), BROWN, .35 * rays(t, 10) * smoothstep(.1, .4, v)), BLACK, spots(x, y, .03, .23), .0018),
  });
  const pectorals = fish.pair({
    root: at.one([.292, .408]), base: [[0, -.04], [0, .04]], edge: [[.04, -.088], [.09, -.1], [.135, -.068], [.15, -.005], [.137, .055], [.09, .082], [.04, .072]], out: .65, roll: .1,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v, x, y) => lay(mix(mix(CREAM, YELLOW, smoothstep(.1, .6, v)), BROWN, .35 * rays(t, 15)), BLACK, spots(x + .3, y, .03, .2), .0018),
  });
  fish.eye({ at: at.one([.122, .346]), radius: .042, rings: [[1, SAND], [.92, hex('#efe6c8')], [.84, hex('#24303f')], [.6, hex('#04060a')]], dome: .6 });
  return fish.rigBones({ tail, pectorals });
}
