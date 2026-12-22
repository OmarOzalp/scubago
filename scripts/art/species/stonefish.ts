/**
 * Reef stonefish (Synanceia verrucosa): the fish that passes for a rock. A huge, lumpy, warty head and shoulders, the mouth a deep, upturned gash at the front, tiny eyes on
 * bumps at the top of the head with a hollow between and below them, a body dwindling fast to a small tail, a low back fin of thick, buried spines,
 * and enormous fleshy pectorals fanned round it, scalloped at the edge. Crusted like the reef it lies on: brown and moss-green under patches
 * of pink, cream, orange and red. Shaped and coloured from photographs of it on the reef.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, rays, scattered, stroke } from './draw';
import { fishContext } from './fish';

const BROWN = hex('#6d5239'), MAUVE = hex('#7a5f58'), PINK = hex('#c9688f'), ROSE = hex('#dfa3b4'), CREAM = hex('#f3e9cf'), ORANGE = hex('#e08a2e'), RED = hex('#b9402c'), DARK = hex('#3a2622'), OCHRE = hex('#b08a4a'), MOSS = hex('#6b6a3c'), PALE = hex('#ecd9a2'), PUPIL = hex('#070505');

/** The crust: brown and moss, grown over in patches. */
function hide(x: number, y: number, seed = 0): RGB {
  const fine = .3 * lumps(x * 42, y * 42, 3 + seed), at = (k: number, f: number) => mottle(x * f + k * 3.7, y * f + k * 1.9, 5 * k + seed) + fine;
  let c = mix(BROWN, MAUVE, smoothstep(-.2, .3, at(1, 8)));
  c = mix(c, MOSS, .75 * smoothstep(.02, .22, at(8, 8)));
  c = mix(c, PINK, .7 * smoothstep(.22, .34, at(2, 9)));
  c = mix(c, ROSE, .5 * smoothstep(.28, .46, at(3, 14)));
  c = mix(c, OCHRE, .7 * smoothstep(.08, .25, at(7, 9)));
  c = mix(c, CREAM, .85 * smoothstep(.27, .38, at(4, 11)));
  c = mix(c, ORANGE, .85 * smoothstep(.33, .41, at(5, 12)));
  c = mix(c, RED, .8 * smoothstep(.4, .48, at(6, 13)));
  return mix(c, DARK, .7 * smoothstep(.1, .5, lumps(x * 70, y * 70, 8 + seed)) * smoothstep(-.1, .3, lumps(x * 11, y * 11, 12)));
}
const mouth = stroke([[-.01, .088], [.012, .066], [.034, .034], [.052, -.004], [.062, -.036]], (t) => .008 * (1 - .4 * t));

export function buildStonefish() {
  const wart = (s: number, theta: number) => { const { near, own } = scattered(s / .06, theta / .36, 9, .85); return (.05 + .08 * own) * smoothstep(.45, .05, near) + .05 * lumps(s * 10, theta * 1.5, 4); };
  const fish = fishContext({
    rig: SWIM_RIGS.stonefish as SharkRig, nose: .42, rings: 38, round: 28, texels: [420, 128], bumps: (s, theta) => wart(s, theta) * smoothstep(0, .05, s) * smoothstep(.8, .62, s),
    back: [[0, .07], [.012, .11], [.045, .152], [.085, .182], [.125, .196], [.17, .184], [.225, .188], [.3, .194], [.4, .176], [.52, .136], [.64, .094], [.74, .066], [.81, .056]],
    belly: [[0, .062], [.012, .006], [.045, -.055], [.1, -.1], [.2, -.124], [.34, -.12], [.5, -.096], [.65, -.066], [.81, -.042]],
    thick: [[0, .05], [.012, .098], [.045, .148], [.1, .188], [.19, .202], [.3, .186], [.43, .142], [.58, .088], [.72, .048], [.81, .031]],
    waist: [[0, .5], [.25, .38], [.81, .5]], above: [[0, 2.5], [.3, 2.2], [.81, 2]], below: [[0, 2.6], [.3, 2.8], [.81, 2.2]],
    paint: (x, y, up, p) => {
      // (laid round the body, so that a patch is as round on its back as on its flank)
      const round = Math.atan2(Math.abs(p.x), p.y - .02) * .17;
      let c = hide(x, round);
      c = mix(c, BROWN, .6 * smoothstep(.28, .05, up));
      // The hollow before the eyes, and the gash of the mouth in its fleshy lips.
      c = mix(c, DARK, .4 * smoothstep(.05, .015, Math.hypot(x - .075, (y - .125) * .8)));
      const lips = mouth(x, y);
      c = lay(c, ROSE, lips + .012, .006, .6);
      return lay(c, DARK, lips, .003);
    },
  });
  fish.body();
  const fin = (count: number, seed: number) => (t: number, v: number, x: number, y: number): RGB => mix(mix(hide(x, y, seed), OCHRE, .4), PALE, .45 * rays(t, count) * smoothstep(.2, .6, v) + .4 * smoothstep(.88, .98, v));
  // The buried spines: a low, ragged crest.
  const crest = Array.from({ length: 27 }, (_, i) => { const s = .2 + .5 * i / 26; return [s + .012, fish.back(s) + (i & 1 ? .02 : .052) * (1 - .3 * Math.max(0, i - 14) / 12)] as const; });
  fish.ridge({ from: .185, to: .69, bone: 'Dorsal', sink: .025, cols: 52, rows: 2, edge: crest, paint: fin(26, 2) });
  fish.ridge({ under: true, from: .5, to: .7, sink: .02, cols: 12, rows: 3, edge: [[.53, -.145], [.58, -.158], [.64, -.148], [.7, -.12], [.73, -.085]], paint: fin(7, 5) });
  const tail = fish.tail({ at: .785, half: .044, cols: 16, edge: [[.87, -.07], [.93, -.078], [.975, -.058], [1, -.015], [1, .03], [.978, .072], [.935, .092], [.87, .088]], paint: fin(9, 7) });
  // The pectorals: great ochre fans, ribbed and ruled with pale waves, scalloped round the edge.
  const RAYS = 17, rim = Array.from({ length: RAYS * 2 + 1 }, (_, i) => { const a = -2.05 + 2.75 * i / (RAYS * 2), r = (.235 + .03 * Math.sin(a * 1.4)) * (i & 1 ? 1 : .945); return [.05 + Math.cos(a) * r * .92, Math.sin(a) * r] as const; });
  const pectorals = fish.pair({
    root: [.27, -.035], base: [[-.03, -.05], [.03, .05]], edge: rim, out: .62, roll: -.42, cols: RAYS * 2, rows: 6, cup: .07, bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    paint: (t, v, x, y) => {
      let c = mix(mix(OCHRE, BROWN, .85 * smoothstep(-.3, .25, mottle(x * 14, y * 14, 6))), PINK, .4 * smoothstep(.2, .45, mottle(x * 9, y * 9, 15)));
      c = lay(c, PALE, .17 - Math.abs(((v * 9 + .5 * Math.abs(((t * RAYS) % 1) - .5)) % 1) - .5), .1, .4);
      c = mix(c, DARK, .5 * rays(t, RAYS, .14) * (1 - v));
      return mix(c, ORANGE, .6 * smoothstep(.86, .97, v));
    },
  });
  fish.eye({ at: [.118, .172], radius: .021, dome: .8, sink: -1.2, rings: [[1, MAUVE], [.72, OCHRE], [.46, PUPIL]] });
  return fish.rigBones({ tail, pectorals });
}
