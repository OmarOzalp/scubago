/**
 * Crocodilefish (Cymbacephalus beauforti): a long, flat ambusher with the head of a crocodile: broad, flat and a third of its length, drawn out into a wide, rounded
 * snout, the lower jaw jutting, the lips barred; bony ridges and thorns behind two raised eyes whose pupils show through a lace of golden
 * filaments, a tag of skin over each. A tapering body, a dark first dorsal like a small sail, broad round pectorals spotted in rows. Sandy olive,
 * netted with cream and blotched dark brown. Proportioned and coloured from photographs of it lying on the sand.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, rays, scattered } from './draw';
import { fishContext } from './fish';

const OLIVE = hex('#a3976c'), SAND = hex('#cdbd92'), CREAM = hex('#f0e6c8'), BROWN = hex('#53402a'), DARK = hex('#2a1f15'), RUST = hex('#9a6636'), GOLD = hex('#d9b25a'), INK = hex('#0c0d16'), BELLY = hex('#e8dfca');

/** The skin seen from above: along it (x) and across it (q). */
function hide(x: number, q: number, seed = 0): RGB {
  let c = mix(OLIVE, SAND, smoothstep(-.35, .3, mottle(x * 16, q * 16, 3 + seed)));
  c = mix(c, RUST, .5 * smoothstep(.12, .45, mottle(x * 21, q * 21, 14 + seed)));
  c = mix(c, BROWN, .88 * smoothstep(.12, .3, mottle(x * 9 + 2, q * 13, 8 + seed) + .22 * lumps(x * 50, q * 50, 4)));
  const { near, next } = scattered(x / .024, q / .024, 5 + seed, .95);
  return mix(c, CREAM, .6 * smoothstep(.16, .02, next - near) * smoothstep(-.3, .2, lumps(x * 12, q * 12, 9 + seed)));
}
const gape = curve([[0, -.003], [.02, -.008], [.08, -.011], [.14, -.015], [.18, -.022]]);

export function buildCrocodilefish() {
  const thorns = [[.245, .07], [.275, .082], [.305, .093], [.335, .098], [.26, .032], [.3, .036], [.34, .036], [.165, .058], [.14, .05]] as const;
  const fish = fishContext({
    rig: SWIM_RIGS.crocodilefish as SharkRig, nose: .48, rings: 40, round: 26, texels: [512, 128],
    back: [[0, .003], [.008, .016], [.03, .024], [.08, .031], [.14, .043], [.19, .06], [.24, .067], [.3, .07], [.38, .071], [.5, .06], [.64, .043], [.78, .03], [.87, .025]],
    belly: [[0, -.002], [.008, -.013], [.03, -.021], [.1, -.03], [.2, -.037], [.32, -.041], [.5, -.038], [.7, -.027], [.87, -.021]],
    thick: [[0, .018], [.008, .042], [.025, .058], [.07, .068], [.13, .077], [.2, .1], [.27, .121], [.32, .121], [.37, .099], [.46, .08], [.6, .056], [.75, .035], [.87, .019]],
    waist: [[0, .5], [.25, .42], [.87, .5]], above: [[0, 2.4], [.25, 2.7], [.45, 2.3], [.87, 2]], below: [[0, 2.8], [.4, 3], [.87, 2.2]],
    bumps: (s, theta) => .05 * lumps(s * 24, theta * 4, 3) * smoothstep(.02, .1, s) * smoothstep(.5, .3, s),
    paint: (x, y, up, p) => {
      const across = Math.abs(p.x) + .4 * Math.abs(p.y);
      let c = hide(x, across);
      // Dark saddles over the back behind the head.
      c = mix(c, DARK, .6 * smoothstep(.45, .8, Math.sin(x * 33 + 1.1) + .4 * lumps(x * 20, across * 20, 6)) * smoothstep(.36, .46, x));
      // The jaws: barred lips either side of the dark line of the mouth.
      const off = y - gape(x), lip = smoothstep(.019, .012, Math.abs(off)) * smoothstep(.2, .17, x);
      c = mix(c, mix(CREAM, BROWN, smoothstep(-.1, .15, Math.sin(x * 210 + 2 * lumps(x * 30, 0, 2)))), .85 * lip);
      c = lay(c, DARK, .0028 * smoothstep(.185, .16, x) - Math.abs(off), .0016);
      return mix(c, BELLY, smoothstep(.3, .1, up) * smoothstep(.012, .03, Math.abs(off) + .02 * smoothstep(.15, .2, x)));
    },
  });
  const { mesh } = fish;
  fish.body();
  const fin = (count: number, rows: number, seed: number) => (t: number, v: number): RGB => {
    const row = Math.floor(v * rows), col = t * count * .5 + .5 * (row & 1), d = Math.hypot(col - Math.floor(col) - .5, v * rows - row - .5);
    let c = mix(mix(CREAM, SAND, .5 + .5 * rays(t, count)), OLIVE, .45 * smoothstep(.0, .4, lumps(t * 6, v * 5, seed)));
    c = lay(c, BROWN, .3 - d, .09, .95 * smoothstep(.02, .15, v));
    return mix(c, CREAM, .8 * smoothstep(.93, .99, v));
  };
  fish.ridge({ from: .355, to: .47, bone: 'Dorsal', cols: 14, rows: 4, bow: .008, edge: [[.375, .165], [.4, .188], [.43, .19], [.465, .172], [.495, .14], [.515, .105]], paint: (t, v) => mix(mix(mix(BROWN, DARK, .6 * lumps(t * 6, v * 5, 2) + .3), SAND, .55 * rays(t, 8) * (1 - .6 * v)), CREAM, .7 * smoothstep(.9, .98, v)) });
  fish.ridge({ from: .54, to: .8, cols: 18, rows: 3, edge: [[.555, .098], [.6, .112], [.66, .106], [.73, .09], [.8, .076], [.84, .06]], paint: fin(16, 4, 4) });
  fish.ridge({ under: true, from: .54, to: .8, cols: 16, rows: 3, edge: [[.555, -.074], [.62, -.084], [.7, -.074], [.78, -.062], [.83, -.048]], paint: fin(14, 3, 7) });
  const tail = fish.tail({ at: .855, half: .021, cols: 16, edge: [[.91, -.062], [.955, -.064], [.988, -.046], [1, -.012], [1, .022], [.986, .054], [.95, .068], [.908, .066]], paint: fin(13, 5, 10) });
  // Broad round pectorals spread low on the sand, and long pelvics behind and under them.
  const pectorals = fish.pair({
    root: [.35, -.012], base: [[-.02, -.012], [.045, .012]], edge: [[-.03, -.105], [.01, -.14], [.07, -.155], [.125, -.14], [.16, -.1], [.175, -.045], [.155, .0], [.11, .02]], out: .35, roll: -1.12, cols: 24, rows: 5, cup: .05,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: fin(20, 7, 13),
  });
  fish.pair({ root: [.43, -.028], base: [[-.02, -.004], [.03, .006]], edge: [[.03, -.12], [.08, -.135], [.13, -.12], [.15, -.08], [.12, -.03]], out: .1, roll: -1.25, cols: 12, rows: 4, paint: fin(8, 7, 16) });
  // The eyes, up on the head, their pupils behind a lace of gold; a tag of skin over each.
  fish.eye({ at: [.195, .052], radius: .029, dome: .72, sink: -.5, rings: [[1, BROWN], [.93, SAND], [.8, GOLD], [.52, INK]], pupil: (x, y) => Math.hypot(x, y * 1.45) + .3 * Math.max(0, Math.sin(Math.atan2(y, x) * 11 + 2 * Math.hypot(x, y))) * smoothstep(-.35, .3, y + .3) });
  for (const side of [1, -1]) {
    const put = (s: number, reach: number, long: number, wide: number, back: number, c: RGB, d: RGB) => {
      const theta = side * Math.asin(Math.min(.98, reach / fish.width(s))), root = fish.surface(s, theta, -.004), n = fish.normal(s, theta), weights = fish.skin(s);
      mesh.begin();
      const foot = Array.from({ length: 4 }, (_, k) => { const a = Math.PI / 2 * k, u = new Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), w = n.clone().cross(u); return mesh.vertex(root.clone().addScaledVector(u, Math.cos(a) * wide).addScaledVector(w, Math.sin(a) * wide * .7), c, weights); });
      const tip = mesh.vertex(root.clone().addScaledVector(n, long).add(new Vector3(0, 0, -back)), d, weights);
      foot.forEach((id, k) => mesh.tri(tip, id, foot[(k + 1) % 4]));
      mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(root).addScaledVector(n, -.004) });
    };
    for (const [s, reach] of thorns) put(s, reach, .017, .011, .012, OLIVE, CREAM);
    put(.19, .048, .042, .009, .016, BROWN, CREAM); put(.2, .055, .034, .008, .026, OLIVE, CREAM);
  }
  return fish.rigBones({ tail, pectorals });
}
