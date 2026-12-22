/**
 * Bowmouth guitarfish, the shark ray (Rhina ancylostoma): a ray's front on a shark's back half. A broad head rounded like a shovel, deeply notched off
 * from the wide, angular wings of its pectorals; a high, humped nape, and along it, over each eye and on the shoulders, heavy ridges set
 * with pale thorns; two tall, swept-back dorsals, the first the bigger, and a great crescent of a tail. Bronze grey, the back, the fins
 * and the tail sprinkled with white spots, black marks on the shoulders; white beneath.
 * Traced from a photograph of its side, the head and wings from others taken from above.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, curve, hex, mix, smoothstep, type RGB } from './kit';
import { any, lay, mottle, scattered, stroke, traced } from './draw';
import type { FishContext } from './fish';
import { drawnShark, eyeRings, girth } from './shark-kit';

const BACK = hex('#6a5c4e'), HEAD = hex('#a08064'), FLANK = hex('#94806a'), BELLY = hex('#f7f1e6'), SPOT = hex('#f8f0dd'), INK = hex('#1a1512'), THORN = hex('#f3ead4'), EDGE = hex('#d9cbb2');
const at = traced({ snout: [.062, .335], end: .96, level: [.5, .335] });

/** Half the width of head and wings together, seen from above. */
const outline = curve([[0, 0], [.002, .021], [.008, .042], [.02, .062], [.04, .08], [.065, .093], [.1, .101], [.14, .1045], [.17, .107], [.2, .121], [.235, .154], [.27, .185], [.3, .205], [.33, .165], [.37, .1], [.42, .08], [.6, .06], [1, .05]]);

/** Black marks on the shoulders and between the eyes: [along, out]. */
const marks = any(
  stroke([[.2, .087], [.215, .08], [.232, .082], [.25, .076]], (t) => .0034 * Math.sin(Math.PI * (.1 + .8 * t))), stroke([[.236, .093], [.248, .089], [.257, .091]], (t) => .0028 * Math.sin(Math.PI * (.15 + .7 * t))), stroke([[.252, .064], [.268, .06], [.284, .063]], .0022),
  stroke([[.262, .044], [.278, .047], [.292, .044]], .0021), stroke([[.118, .01], [.121, .03]], .0026), stroke([[.146, .006], [.149, .022]], .0022),
);
const spots = (c: RGB, a: number, b: number, size: number, seed: number, strength = 1) => {
  const { near, own } = scattered(a / size, b / size, seed, .6);
  return lay(c, SPOT, (.15 + .09 * own - near) * size, .0014, .95 * strength);
};
/** From above: bronze over the head, greyer behind, spotted from the shoulders back and out over the wings. */
const above = (x: number, out: number, round = out): RGB => {
  let c = mix(HEAD, BACK, smoothstep(.12, .34, x + .25 * out + .02 * mottle(x * 16, out * 16, 3)));
  c = mix(c, FLANK, .35 * clamp(.5 + mottle(x * 20, round * 24, 6)) + .25 * smoothstep(.05, .1, round));
  c = spots(c, x, round, .0195, 4, Math.max(smoothstep(.27, .37, x), smoothstep(.1, .13, out) * smoothstep(.2, .25, x)));
  c = lay(c, INK, marks(x, out), .0022, .9);
  return lay(c, EDGE, .005 - (outline(x) - out), .004, .7 * (1 - smoothstep(.33, .36, x)));
};

/** Thorns in rows along the ridges: each a small pale cone standing on the skin at [along, round from the back's middle], `high`. */
function thorns(fish: FishContext, rows: readonly { from: readonly [number, number]; to: readonly [number, number]; count: number; high: number; bow?: number }[]) {
  fish.mesh.begin();
  const middles: Vector3[] = [];
  for (const { from, to, count, high, bow = 0 } of rows) for (const side of from[1] || to[1] ? [1, -1] : [1]) for (let i = 0; i < count; i++) {
    const t = i / (count - 1), s = from[0] + (to[0] - from[0]) * t, theta = side * (from[1] + (to[1] - from[1]) * t + bow * Math.sin(Math.PI * t));
    const h = high * (.72 + .28 * Math.sin(i * 2.4 + 1)) * (.6 + .4 * Math.sin(Math.PI * (.12 + .76 * t))), foot = fish.surface(s, theta, -.002), up = fish.surface(s, theta, h).sub(foot).normalize(), w = h * .8, skin = fish.skin(s);
    const along = new Vector3(0, 0, 1).addScaledVector(up, -up.z).normalize(), across = along.clone().cross(up);
    const tip = fish.mesh.vertex(foot.clone().addScaledVector(up, h + .002).addScaledVector(along, -.35 * h), THORN, skin);
    const ring = [0, 1, 2, 3].map((k) => fish.mesh.vertex(foot.clone().addScaledVector(along, Math.cos(k * Math.PI / 2) * w).addScaledVector(across, Math.sin(k * Math.PI / 2) * w), mix(EDGE, HEAD, .45), skin));
    for (let k = 0; k < 4; k++) fish.mesh.tri(tip, ring[k], ring[(k + 1) % 4]);
    for (let k = 0; k < 5; k++) middles.push(foot);
  }
  fish.mesh.end({ closed: false, outward: (i) => fish.mesh.point(i).sub(middles[i] ?? middles[0]) });
}

const back = [[0, 0], [.003, .008], [.01, .0135], [.025, .0205], [.045, .0275], [.07, .0375], [.1, .0495], [.14, .065], [.18, .082], [.22, .0955], [.26, .102], [.3, .1], [.35, .0905], [.4, .0815], [.45, .0715], [.5, .0595], [.55, .0475], [.6, .0385], [.66, .0285], [.735, .0175], [.8, .0115], [.86, .008]] as const;
const belly = [[0, 0], [.003, -.007], [.01, -.012], [.03, -.0205], [.06, -.029], [.1, -.037], [.15, -.0425], [.22, -.0455], [.3, -.046], [.38, -.0445], [.44, -.0405], [.5, -.033], [.56, -.025], [.62, -.021], [.7, -.0185], [.78, -.016], [.86, -.013]] as const;
const thick = [[0, 0], [.002, .02], [.008, .0405], [.02, .06], [.04, .078], [.065, .091], [.1, .0985], [.14, .1], [.18, .0965], [.23, .0895], [.3, .0815], [.38, .072], [.45, .0615], [.52, .0505], [.6, .039], [.7, .0275], [.8, .0165], [.86, .0115]] as const;
const waist = [[0, .45], [.05, .36], [.12, .26], [.25, .22], [.4, .3], [.55, .42], [.86, .5]] as const;
const round = girth({ back, belly, thick, waist });

export function buildBowmouthGuitarfish() {
  return drawnShark({
    rig: SWIM_RIGS['bowmouth-guitarfish'] as SharkRig, nose: .4, texels: [512, 176], rings: 38, round: 28,
    back, belly, thick, waist, above: [[0, 2], [.04, 1.75], [.14, 1.6], [.3, 1.7], [.5, 1.9], [.86, 2]], below: [[0, 2.2], [.1, 2.6], [.4, 2.5], [.86, 2]],
    // The ridges the thorns stand on: down the nape and over each eye.
    bumps: (s, theta) => .07 * Math.exp(-((theta / .13) ** 2)) * smoothstep(.15, .2, s) * smoothstep(.42, .34, s) + .1 * Math.exp(-(((Math.abs(theta) - .6) / .14) ** 2)) * smoothstep(.05, .085, s) * smoothstep(.2, .15, s),
    paint: (x, _y, up, p) => {
      const out = Math.abs(p.x), c = above(x, out, round(x, p).around);
      return lay(c, BELLY, .3 - up - .12 * smoothstep(.4, .6, x), .06);
    },
    dorsal: { front: at([.42, .285], [.445, .262], [.47, .235], [.495, .21], [.52, .1905], [.54, .1795], [.557, .1755]), trail: at([.553, .312], [.5625, .293], [.5545, .274], [.5475, .25], [.5465, .222], [.5505, .195], [.557, .1755]), thickness: .018 },
    dorsal2: { front: at([.62, .318], [.65, .292], [.675, .2645], [.697, .24], [.713, .2235], [.7225, .2165]), trail: at([.719, .335], [.729, .3205], [.7215, .3], [.7165, .275], [.7165, .247], [.72, .2265], [.7225, .2165]), thickness: .013 },
    tail: {
      front: at([.928, .4245], [.9, .4115], [.865, .386], [.835, .362], [.812, .342], [.812, .326], [.838, .312], [.865, .285], [.9, .245], [.935, .2025], [.96, .178]),
      trail: at([.928, .4245], [.922, .402], [.9135, .38], [.908, .36], [.9055, .3445], [.905, .33], [.907, .314], [.912, .29], [.923, .256], [.94, .216], [.96, .178]),
      upperPivot: .045, lowerPivot: .035, thickness: .017, stations: 28,
    },
    pectoral: {
      front: [[.1, .055], [.14, .09], [.165, .1045], [.185, .112], [.205, .1245], [.235, .154], [.27, .1855], [.3, .2055]], trail: [[.405, .03], [.408, .058], [.396, .076], [.375, .1], [.355, .13], [.338, .162], [.322, .19], [.3, .2055]],
      height: (out) => -.0165 - .6 * Math.max(0, out - .075) ** 1.15, thickness: .024, stations: 16, chordPoints: 9,
    },
    pelvic: { front: [[.468, .03], [.482, .062], [.5, .09], [.522, .108]], trail: [[.572, .022], [.574, .046], [.562, .072], [.544, .098], [.522, .108]], height: (out) => -.02 - .3 * Math.max(0, out - .03), thickness: .012, stations: 7 },
    fin: (part, u, v, x, y, under) => {
      if (under) return lay(BELLY, EDGE, u - .93, .05, .6);
      if (part === 'pectoral') return lay(above(x, y), EDGE, u - .955, .03, .7);
      if (part === 'pelvic') return lay(spots(mix(BACK, FLANK, .4), x, y, .0225, 9), EDGE, Math.max(u - .93, v - .95), .04, .7);
      return lay(spots(mix(BACK, FLANK, .2 + .3 * u), x, y, part === 'tail' ? .025 : .0225, 5, part === 'tail' ? smoothstep(.85, .6, u) : 1), EDGE, Math.max(u - .95, v - 1.1), .04, .5);
    },
    extra: (fish) => {
      thorns(fish, [
        { from: [.17, 0], to: [.41, 0], count: 17, high: .0135 },
        { from: [.055, .5], to: [.19, .62], count: 11, high: .0105, bow: -.02 },
        { from: [.225, .74], to: [.325, .62], count: 7, high: .009 },
      ]);
      fish.eyeball({ s: .1, theta: .88, radius: .0135, rings: eyeRings('#4a3c30', '#d9ceb4', .42), dome: .7, pupil: (x, y) => Math.hypot(x * 1.5, y * 1.8) });
      // The breathing hole behind each eye, and the wavy bow of the mouth beneath.
      fish.ribbon([[.1235, .82], [.133, .9], [.141, .88]], (t) => .0068 * Math.sin(Math.PI * (.15 + .7 * t)), INK, .003);
      fish.ribbon(Array.from({ length: 25 }, (_, i) => { const t = i / 12 - 1; return [.082 + .012 * t * t - .007 * Math.cos(t * 7), Math.PI + 1.05 * t] as const; }), (t) => .0026 * Math.sin(Math.PI * (.12 + .76 * t)), hex('#7d6554'), .002);
      for (const side of [1, -1]) for (let i = 0; i < 5; i++) fish.ribbon([[.2 + .016 * i, Math.PI - side * .62], [.204 + .016 * i, Math.PI - side * .86]], () => .0014, hex('#b9a58e'), .002);
    },
  });
}
