/**
 * Broadclub cuttlefish (Sepia latimanus): the reef's big cuttlefish, known by its arms, broad as straps, that hang from the head in one great drooping club.
 * A deep oval mantle, buff, crossed from side to side by ragged dark brown bars like a zebra's and flecked with white; the head and the arms a warm brown,
 * each arm lined with white along its edge; a yellow ring round the eye, whose pupil is a W. The fin is a narrow, clear frill with a row of violet-white
 * dashes along its root; the belly is pale green-blue. Shaped and coloured from photographs of it hovering over the coral.
 */
import { Vector3 } from 'three';
import { CUTTLEFISH_FINS, cuttlefishHalfWidth } from '../../../src/lib/marine-rigs';
import { curve, hex, MeshBuilder, mix, smoothstep, type RGB, type RGBA } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { flap } from './cephalopod-kit';
import { cuttleBones, drawBigEyes, drawCuttleArms, drawFins, drawTube, type CuttleArm } from './cuttle-kit';

const BUFF = hex('#e2c294'), PALE = hex('#f6e6c6'), BAR = hex('#54281a'), RUST = hex('#93502c'), BROWN = hex('#6b3520'), DOT = hex('#fffaf0'), VIOLET = hex('#d9d2ff');
const BELLY = hex('#cfe3d6'), FIN = hex('#cdb7a4'), CLEAR = hex('#eee6dc'), YELLOW = hex('#f0c22e'), IRIS = hex('#d8e6ea');

/** White flecks, about `size` apart, on a skin at x and y (units). */
const flecks = (c: RGB, x: number, y: number, size: number, seed: number): RGB => { const { near, own } = scattered(x / size, y / size, seed, .9); return lay(c, DOT, .02 + .13 * own * own - near, .08, .9); };
/** The head's and arms' brown, clouded and flecked. */
const brown = (x: number, y: number, seed: number): RGB => flecks(mix(mix(RUST, BROWN, .8 * smoothstep(-.2, .4, mottle(x * 20, y * 20, seed))), BUFF, .35 * smoothstep(.2, .55, mottle(x * 24, y * 24, seed + 5))), x, y, .021, seed + 8);

export function buildBroadclubCuttlefish() {
  const mesh = new MeshBuilder(), FRONT = .16;
  const bones = cuttleBones({ root: new Vector3(0, 0, -.08), mantle: new Vector3(0, 0, -.1), head: new Vector3(0, .01, FRONT) });

  // --- The mantle: deep and oval, its front edge pushed forward over the head ---
  const wide = (z: number) => (z > .1 ? cuttlefishHalfWidth(.1) * (1 - .1 * smoothstep(.1, .22, z)) : cuttlefishHalfWidth(z));
  const over = (z: number) => .012 + .86 * wide(z) * (1 - .1 * smoothstep(.05, .2, z)), under = (z: number) => .008 + .64 * wide(z);
  const back = drawTube(mesh, {
    front: (a) => .142 + .06 * Math.max(0, Math.cos(a)) ** 1.6, end: -.5, wide, over, under, skin: () => ({ Mantle: 1 }), cols: 24, rows: 20, texels: [140, 300],
    paint: ({ a, z, p, v }) => {
      const x = a * .13;
      let c = mix(BUFF, PALE, .8 * smoothstep(-.2, .4, mottle(x * 16, z * 16, 3)));
      // The bars: right across the back, ragged, forking and thinning out down the flanks.
      const run = z * 13.5 + .55 * lumps(x * 16, z * 16, 5) + .25 * lumps(x * 45, z * 45, 6), beat = Math.abs(run - Math.floor(run) - .5) * 2;
      const bar = .5 + .16 * lumps(x * 14, z * 5, 7) - .5 * smoothstep(.95, 1.5, a) - beat;
      c = lay(c, BAR, bar, .1, .96);
      c = lay(c, RUST, .1 - Math.abs(bar), .1, .5);
      c = flecks(c, x, z, .024, 11);
      // Violet-white dashes over the fin's root, then the pale belly.
      c = lay(c, VIOLET, .03 - Math.abs(a - 1.42) - .06 * smoothstep(-.1, -.5, Math.sin(z * 130)), .02, .95);
      c = mix(c, mix(BELLY, PALE, .3 * (1 + mottle(p.x * 24, z * 24, 6))), smoothstep(1.56, 1.76, a));
      return mix(c, PALE, .6 * smoothstep(.025, .006, v) * (1 - smoothstep(1.4, 1.9, a)));
    },
  });
  // A few small horns of skin on its back.
  for (const [a, v] of [[.35, .3], [-.35, .3], [.55, .52], [-.55, .52], [.2, .66], [-.2, .66], [.75, .16], [-.75, .16]] as const) {
    const p = back(a, v), out = new Vector3(Math.sin(a), Math.cos(a), -.3).normalize();
    flap(mesh, { base: p.clone().addScaledVector(out, -.004), tip: p.clone().addScaledVector(out, .014), across: new Vector3(0, 0, 1), thick: .009, blunt: .55, foot: BUFF, end: PALE, skin: { Mantle: 1 } });
  }

  // --- The head, as deep as the mantle's mouth, sloping down into the arms ---
  const headY = curve([[.08, .008], [.2, .012], [.27, 0], [.34, -.05]]);
  drawTube(mesh, {
    front: () => .34, end: .08, wide: curve([[.08, .07], [.14, .098], [.19, .108], [.24, .102], [.29, .092], [.34, .072]]), over: curve([[.08, .06], [.14, .082], [.2, .088], [.26, .076], [.34, .05]]), under: curve([[.08, .05], [.14, .072], [.2, .088], [.26, .096], [.34, .07]]),
    y: headY, skin: () => ({ Head: 1 }), crowd: 1, tuck: 0, cols: 20, rows: 8, texels: [110, 80],
    paint: ({ a, z }) => mix(brown(a * .1, z, 21), mix(BELLY, BUFF, .5), .8 * smoothstep(2, 2.6, a)),
  });
  drawBigEyes(mesh, {
    at: new Vector3(.09, .046, .2), out: new Vector3(1, .3, .24), radius: .0285, proud: .0225, pupil: 'w',
    lid: { size: [.034, .037, .042], paint: (u, v) => mix(brown(u * .2, v * .1, 31), YELLOW, .35 * smoothstep(.55, .15, v)) },
    paint: (_x, y, r) => lay(lay(lay(BROWN, YELLOW, .98 - r, .04), IRIS, .76 - r, .05), mix(YELLOW, RUST, .3), Math.min(.78 - r, y - .28), .08),
  });

  // --- The arms: four pairs of straps in one drooping club, the outer ones broadest ---
  const strap = (w: number) => curve([[0, w * .8], [.2, w], [.5, w * 1.05], [.76, w * .9], [.92, w * .5], [1, .004]]);
  const arm = (group: 'U' | 'D', roll: number, w: number, flat: number, line: CuttleArm['line'], seed: number, long: number): CuttleArm => ({
    group, roll, width: strap(w), flat, line, texels: [48, 120], rows: 10,
    paint: ({ a, v, w: half }) => {
      const x = (a / Math.PI) * half * 1.7;
      let c = brown(x, v * long, seed);
      // Its white edge, and faint pale cross bars.
      c = mix(c, BUFF, .3 * smoothstep(.55, .95, Math.sin(v * long * 190 + 3 * x / .04)) * smoothstep(.2, .5, v));
      c = lay(c, DOT, .1 - Math.abs(a - 1.42), .06, .92 * smoothstep(.06, .2, v));
      return mix(c, mix(BUFF, BELLY, .4), .85 * smoothstep(1.7, 2, a));
    },
  });
  drawCuttleArms(mesh, bones, [
    arm('U', .22, .028, .55, [[.019, .038, .285], [.025, .024, .36], [.024, -.035, .428], [.02, -.115, .465], [.015, -.175, .47]], 41, .24),
    arm('U', .8, .038, .5, [[.05, .012, .28], [.063, -.012, .35], [.061, -.075, .412], [.05, -.155, .44], [.037, -.215, .44]], 42, .26),
    arm('D', 1.35, .05, .4, [[.07, -.022, .265], [.087, -.055, .33], [.084, -.125, .375], [.068, -.2, .388], [.05, -.252, .38]], 43, .26),
    arm('D', 1.9, .054, .34, [[.056, -.05, .245], [.076, -.095, .295], [.075, -.16, .325], [.058, -.222, .327], [.044, -.268, .317]], 44, .25),
  ], { U: [[.035, .02, .3], [.04, -.06, .41]], D: [[.065, -.04, .27], [.072, -.14, .36]] });

  // --- The fins: narrow and clear, rippled, meeting behind ---
  const breadth = (t: number) => .004 + .066 * smoothstep(-.03, .24, t) * (1 - .15 * smoothstep(.7, 1, t));
  drawFins(mesh, bones, {
    from: .13, to: -.4985, at: CUTTLEFISH_FINS.map((f) => f.z - .02), root: (z) => ({ x: Math.max(.003, wide(z) - .008), y: -.004 }), breadth,
    rise: (t, v) => (.017 * Math.sin(t * 24 + 1) + .007 * Math.sin(t * 41)) * v ** 1.6 - .016 * v * v,
    paint: ({ t, v }) => [...lay(mix(mix(FIN, CLEAR, smoothstep(.1, .8, v)), BROWN, .28 * smoothstep(.1, .5, lumps(t * 34, v * 3, 19)) * (1 - v)), VIOLET, v - .92, .04, .9), .95 - .4 * smoothstep(0, .6, v) + .35 * smoothstep(.88, .96, v)] as RGBA,
  });
  return { mesh, bones };
}
