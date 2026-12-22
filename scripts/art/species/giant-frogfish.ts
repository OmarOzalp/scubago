/**
 * Giant frogfish (Antennarius commerson): a round, baggy, warty lump of an angler that passes for a sponge. A deep body with the back humped into lobes, a
 * wide mouth turned up at the very front, small eyes high on the head with dark spokes, a thin rod on the brow ending in a scrap of bait, a thick
 * stump of a second spine behind it, a long soft dorsal, a rounded tail held high, and jointed, hand-like pectorals it stands on, their ends split into
 * fingers. Coral orange, crusted with pale patches and dark spots. Traced from a photograph of its side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, rays, scattered, stroke, traced } from './draw';
import { fishContext } from './fish';

const CORAL = hex('#f0703c'), DEEP = hex('#c23f22'), PEACH = hex('#ffb07a'), CRUST = hex('#f6dcc0'), SPOT = hex('#5a1d12'), MOUTH = hex('#3b120c'), GOLD = hex('#f1c35c'), PUPIL = hex('#0a0605');

const at = traced({ snout: [.23, .382], end: .868, level: [.7, .325] });
const mouth = stroke(at([.224, .374], [.236, .392], [.255, .398], [.272, .404], [.288, .418]), (t) => .0062 * (1 - .5 * t));

/** The skin at a place in the side view: coral, mottled, crusted with pale patches, spotted. */
function hide(x: number, y: number, seed = 0): RGB {
  let c = mix(CORAL, DEEP, .75 * smoothstep(-.05, .5, mottle(x * 9, y * 9, 3 + seed)));
  c = mix(c, PEACH, .6 * smoothstep(.1, .5, mottle(x * 13, y * 13, 11 + seed)));
  const crust = mottle(x * 8 + 3, y * 8, 21 + seed) + .5 * lumps(x * 46, y * 46, 5);
  c = mix(c, CRUST, .72 * smoothstep(.34, .56, crust));
  const { near, own } = scattered(x / .062, y / .062, 7 + seed, .8);
  c = lay(c, SPOT, (own > .52 ? .11 + .2 * (own - .5) : 0) - near, .05, .72);
  return mix(c, DEEP, .18 * smoothstep(.1, .5, lumps(x * 60, y * 60, 9)));
}
const fringe = (c: RGB, t: number, v: number, count: number) => mix(mix(c, DEEP, .4 * rays(t, count) * smoothstep(.2, .6, v)), PEACH, .5 * smoothstep(.86, 1, v));

export function buildGiantFrogfish() {
  const wart = (s: number, theta: number) => { const { near, own } = scattered(s / .052, theta / .34, 5, .8); return (.05 + .06 * own) * smoothstep(.42, .05, near) + .035 * lumps(s * 11, theta * 1.6, 2); };
  const fish = fishContext({
    rig: SWIM_RIGS['giant-frogfish'] as SharkRig, nose: .42, rings: 38, round: 26, texels: [400, 128], bumps: (s, theta) => wart(s, theta) * smoothstep(.02, .1, s) * smoothstep(.82, .7, s),
    back: at([.23, .38], [.233, .35], [.242, .315], [.255, .28], [.275, .25], [.3, .215], [.34, .18], [.4, .16], [.47, .162], [.54, .18], [.61, .205], [.67, .238], [.72, .255], [.765, .262]),
    belly: at([.23, .38], [.236, .4], [.25, .428], [.27, .462], [.295, .492], [.335, .522], [.38, .545], [.43, .552], [.48, .54], [.53, .505], [.575, .46], [.62, .42], [.68, .375], [.73, .345], [.765, .33]),
    thick: [[0, .03], [.012, .062], [.04, .095], [.1, .135], [.2, .165], [.32, .165], [.45, .135], [.56, .095], [.66, .06], [.76, .035], [.84, .018]],
    waist: [[0, .5], [.3, .45], [.84, .5]], above: [[0, 2.3], [.3, 2], [.84, 1.8]], below: [[0, 2.4], [.4, 2.3], [.84, 2]],
    paint: (x, y) => {
      let c = hide(x, y);
      const lips = mouth(x, y);
      c = lay(c, PEACH, lips + .009, .005, .7);
      return lay(c, MOUTH, lips, .002);
    },
  });
  const { mesh } = fish;
  fish.body();
  const head = fish.skin(.1);
  // The hump of the third spine, wrapped in skin, and the long soft dorsal behind it.
  fish.blade({ front: at([.31, .25], [.303, .2], [.31, .15], [.335, .108], [.372, .09]), trail: at([.45, .2], [.43, .155], [.416, .13], [.407, .105], [.372, .09]), thickness: .1, bone: 'Dorsal', stations: 8, paint: (_u, _v, x, y) => hide(x, y, 1) });
  fish.ridge({ from: at.one([.445, 0])[0], to: at.one([.7, 0])[0], bone: 'Dorsal', sink: .03, cols: 22, rows: 4, bow: .012, paint: (t, v, x, y) => fringe(hide(x, y, 2), t, v, 13), edge: at([.45, .142], [.475, .122], [.51, .104], [.545, .106], [.575, .122], [.6, .152], [.635, .152], [.675, .14], [.71, .137], [.708, .17], [.7, .215]) });
  fish.ridge({ under: true, from: at.one([.6, 0])[0], to: at.one([.745, 0])[0], sink: .03, cols: 14, paint: (t, v, x, y) => fringe(hide(x, y, 3), t, v, 8), edge: at([.61, .435], [.65, .447], [.7, .447], [.75, .425], [.79, .395], [.81, .365], [.795, .35]) });
  const tail = fish.tail({ at: at.one([.752, 0])[0], half: .05, cols: 18, edge: at([.775, .345], [.81, .325], [.85, .29], [.868, .245], [.863, .195], [.84, .16], [.8, .149], [.768, .152], [.758, .185]), paint: (t, v, x, y) => fringe(hide(x, y, 4), t, v, 9) });

  // The rod on its brow with its bait, and the thick stump of the next spine.
  const brow = new Vector3(0, at.one([.262, .275])[1], fish.z(at.one([.262, .275])[0]));
  const up = (dy: number, dz: number) => brow.clone().add(new Vector3(0, dy, dz));
  fish.stalk({ points: [up(-.01, 0), up(.05, .012), up(.1, .035), up(.135, .07)], radius: (t) => .0042 * (1 - .5 * t), paint: () => DEEP, skin: head, sides: 5, stations: 6, texels: [4, 4] });
  fish.stalk({ points: [up(.128, .062), up(.142, .078), up(.146, .1)], radius: (t) => .003 + .013 * Math.sin(Math.PI * Math.min(1, t + .12)), paint: (t) => mix(CRUST, PEACH, t), skin: head, sides: 6, stations: 5, texels: [4, 12] });
  fish.stalk({ points: at([.268, .285], [.262, .245], [.254, .205], [.252, .18]).map(([x, y]) => new Vector3(0, y, fish.z(x))), radius: (t) => .028 * (1 - .35 * t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .8) / .2) ** 2)) + .001, paint: (t, a) => hide(t * .16, a * .08, 5), skin: head, sides: 9, stations: 8, texels: [30, 50] });

  // The arms: a thick upper arm out of the flank, bent down, ending in a hand of fingers; the small feet under the throat.
  const pectorals: Vector3[] = [];
  let arm: ReturnType<typeof fish.stalk> | undefined, hand: ReturnType<typeof fish.sheet> | undefined;
  const [ax, ay] = at.one([.51, .435]);
  for (const side of [1, -1]) {
    const root = fish.surface(ax, side * fish.angle(ax, ay), -.03), bone = side > 0 ? 'PectoralL' : 'PectoralR', own = fish.skin(ax);
    const elbow = root.clone().add(new Vector3(side * .07, -.05, -.02)), wrist = root.clone().add(new Vector3(side * .085, -.13, .03));
    arm = fish.stalk({ points: [root, elbow, wrist], radius: (t) => (.058 - .014 * t) * (t > .85 ? Math.sqrt(Math.max(.02, 1 - ((t - .85) / .15) ** 2)) : 1), paint: (t, a) => hide(t * .2 + .3, a * .15, 6), skin: (_p, t) => blendSkins(own, { [bone]: 1 }, smoothstep(.1, .6, t)), sides: 10, stations: 6, texels: arm ?? [50, 60] });
    const reach = (t: number, r: number) => { const a = (t - .5) * 2.1; return wrist.clone().add(new Vector3(side * .3 * r, .03 - Math.cos(a) * r, Math.sin(a) * r * 1.05 + .004)); };
    hand = fish.sheet({
      base: (t) => reach(t, .02), edge: (t) => reach(t, .125 + .02 * Math.abs(Math.sin(t * Math.PI * 7))), cols: 21, rows: 3, facing: new Vector3(side, .3, 0), cell: hand,
      paint: (t, v) => fringe(hide(t * .2, v * .12 + .4, 7), t, v, 7), skin: () => ({ [bone]: 1 }),
    });
    pectorals.push(root);
  }
  fish.pair({ root: at.one([.36, .535]), base: [[-.03, .01], [.035, .01]], edge: [[-.05, -.06], [-.03, -.095], [.01, -.105], [.045, -.09], [.055, -.05]], out: .5, roll: -.5, cols: 12, rows: 3, paint: (t, v) => fringe(hide(t * .1, v * .1 + .7, 8), t, v, 5) });

  // Small golden eyes crossed by dark spokes, high on the head.
  const [ex, ey] = at.one([.302, .298]);
  fish.eye({ at: [ex, ey], radius: .026, dome: .6, sink: -.6, rings: [[1, PEACH], [.84, GOLD], [.3, PUPIL]], pupil: (x, y) => Math.hypot(x, y) - .1 * Math.max(0, Math.cos(8 * Math.atan2(y, x)) - .5) });
  // Tags of skin along the jaw and the brow.
  for (const side of [1, -1]) for (let i = 0; i < 9; i++) {
    const x = .04 + .034 * i, theta = side * (2.35 + .25 * Math.sin(i * 2.4)), base = fish.surface(x, theta, -.004), n = fish.normal(x, theta), weights = fish.skin(x), long = .014 + .012 * clamp(Math.abs(Math.sin(i * 5.1)));
    mesh.begin();
    const tip = mesh.vertex(base.clone().addScaledVector(n, long).add(new Vector3(0, -.008, -.004)), CRUST, weights), foot = [-1, 1].map((k) => mesh.vertex(base.clone().add(new Vector3(0, 0, k * .009)), CORAL, weights));
    mesh.tri(tip, foot[0], foot[1]);
    mesh.end({ closed: false, outward: () => n });
  }
  return fish.rigBones({ tail, pectorals, dorsal: new Vector3(0, at.one([.42, .165])[1], fish.z(at.one([.42, .165])[0])) });
}
