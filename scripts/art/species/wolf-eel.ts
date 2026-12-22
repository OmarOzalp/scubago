/**
 * Wolf eel (Anarrhichthys ocellatus): the old man of the crevice. A huge, craggy, domed head with thick, pale, down-turned lips, strong peg teeth
 * and a small dark eye set high; two great round fans of pectorals under it; behind it a body tapering away for ever to a point, with one tall fin all the way
 * down the back. Slate grey, the head paler under a fine net, and along the back and the fin dark eyespots, big and small, each in a pale ring.
 * Traced from photographs of its side in and out of its den, and of a whole one swimming.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type MorayRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { eelBody, eelEyes, eelFold, eelMouth } from './eel-kit';
import { patch } from './patch';
import type { Cell } from './sheet';

const SLATE = hex('#6d7690'), DEEP = hex('#474f68'), PALE = hex('#d6d9de'), GREY = hex('#a4a9b6'), LIP = hex('#dcd8d6'), NET = hex('#eceef0'), SPOT = hex('#191c28'), INK = hex('#0d0e14'), MOUTH = hex('#7c4a4c'), TOOTH = hex('#f3ead6');

const CORNER = .064;
const gape = [[0, -.0135], [.01, -.0125], [.024, -.0135], [.042, -.0185], [CORNER, -.0265]] as const;
const lips = (x: number) => { const i = gape.findIndex(([a]) => a >= x), [b, d] = gape[Math.max(1, i)], [a, c] = gape[Math.max(1, i) - 1]; return c + (d - c) * clamp((x - a) / (b - a)); };

/** Eyespots about `size` apart: how far inside the dark of the nearest a point is, over `size`. */
const ocelli = (x: number, q: number, size: number, seed: number, big: number) => { const { near, own } = scattered(x / size, q / size, seed, .62); return big * (.55 + .45 * own) - near; };
function skin(x: number, q: number, y: number): RGB {
  const head = smoothstep(.165, .1, x + .2 * (.03 - q)), low = smoothstep(.07, .15, q);
  let c = mix(mix(DEEP, SLATE, smoothstep(-.02, .05, q)), GREY, .75 * low);
  c = mix(c, mix(GREY, PALE, .45 + .4 * smoothstep(.09, .02, x)), .85 * head);
  c = mix(c, DEEP, .16 * mottle(x * 22, q * 22, 3) + .06);
  // The fine net over everything, closest on the head.
  const { near, next } = scattered(x * 170, q * 170, 9, .95);
  c = lay(c, NET, .17 - (next - near), .15, .22 + .33 * head);
  c = lay(c, DEEP, .24 - near, .1, .32 * (1 - .4 * low));
  // Rows of eyespots: the biggest along the back, smaller down the flank; a few plain dark ones on the crown and cheek.
  const inside = ocelli(x, q + .5, .043, 11, .39 - .2 * smoothstep(.02, .1, q) - .4 * smoothstep(.1, .13, q) - .45 * smoothstep(.175, .14, x) - .12 * smoothstep(.6, 1, x));
  c = lay(c, NET, (inside + .062) * .043, .0018, .62); c = lay(c, SPOT, inside * .043, .0018, .95);
  c = lay(c, SPOT, ocelli(x, q, .0145, 31, .25) * .0145, .0014, .8 * head * smoothstep(.03, .055, x) * (1 - smoothstep(.05, .068, q)));
  if (x < CORNER + .016) {
    const off = y - lips(Math.min(x, CORNER)), end = smoothstep(CORNER + .016, CORNER - .002, x);
    c = lay(c, mix(LIP, GREY, .25 * (.5 + .5 * lumps(x * 160, y * 160, 2))), .0105 - Math.abs(off - .0004), .003, .9 * end);
    c = lay(c, DEEP, .001 - Math.abs(Math.abs(off) - .0118), .0012, .5 * end);
    c = lay(c, INK, .0019 * end - Math.abs(off), .0014, .95 * end);
  }
  // The gill's edge.
  return lay(c, INK, .0022 - Math.abs(x - .147 - .012 * Math.sin(q * 26)), .0024, .5 * smoothstep(.04, .06, q) * smoothstep(.15, .125, q));
}

export function buildWolfEel() {
  const eel = eelBody({
    rig: SWIM_RIGS['wolf-eel'] as MorayRig, corner: CORNER, gape, skin, texels: [512, 136], share: .42,
    back: [[0, .003], [.004, .015], [.012, .0265], [.024, .0385], [.038, .0495], [.055, .0595], [.076, .0665], [.1, .069], [.125, .0665], [.15, .0615], [.18, .058], [.25, .0555], [.36, .0515], [.48, .0455], [.6, .0385], [.72, .03], [.83, .021], [.92, .0125], [1, .003]],
    belly: [[0, -.0275], [.004, -.037], [.012, -.0435], [.026, -.0485], [.045, -.0535], [.07, -.0585], [.095, -.0605], [.12, -.0585], [.145, -.0535], [.18, -.0505], [.27, -.05], [.4, -.0465], [.52, -.04], [.64, -.0325], [.76, -.024], [.88, -.014], [1, -.003]],
    thick: [[0, .0165], [.004, .0265], [.012, .035], [.025, .0425], [.045, .0505], [.07, .0565], [.098, .058], [.125, .053], [.155, .0455], [.2, .0415], [.3, .0385], [.45, .032], [.6, .0245], [.75, .016], [.9, .007], [1, .002]],
    // Heavy lips, and a crease behind each.
    lips: (x, off) => (.0062 * Math.exp(-(((Math.abs(off) - .0055) / .0052) ** 2)) - .0026 * Math.exp(-(((Math.abs(off) - .0135) / .003) ** 2))) * smoothstep(CORNER * 1.3, CORNER * .85, x),
    head: [.0012, .005, .011, .019, .028, .038, .048, .057, CORNER, .074, .085, .097, .11, .123, .136, .15, .167, .185, .205],
  });
  eelMouth(eel, { lining: MOUTH, tooth: TOOTH, roof: .012, inset: .74, teeth: [[.003, .0085, false, .0026], [.008, .0075, false, .0026], [.016, .0055, false, .003], [.027, .0045, false, .003], [.0045, .0085, true, .0026], [.01, .007, true, .0026], [.019, .005, true, .003]] });
  eelEyes(eel, {
    x: .0465, y: .0335, radius: .0088, height: .5, out: [1, .42, .3],
    paint: (x, y, r) => lay(lay(lay(lay(GREY, DEEP, .97 - r, .05), hex('#5e6a86'), .82 - r, .08), INK, .55 - r, .07), [1, 1, 1], .13 - Math.hypot(x - .22, y - .3), .05),
  });

  // The fin down the back, tall from the nape, its blots the back's own; the lower one from the middle, dusky.
  eelFold(eel, {
    from: .128, count: 38, texels: [400, 30], wave: .002, height: (x) => .004 + .036 * smoothstep(.12, .18, x) ** .8 * (1 - .55 * smoothstep(.4, .97, x)) * smoothstep(1.004, .95, x),
    paint: (x, v, q) => {
      const ray = Math.abs(((x * 105 + v * .5) % 1) - .5) * 2, size = .045, inside = ocelli(x, q, size, 41, .4);
      let c = mix(mix(SLATE, GREY, .2), DEEP, .22 + .3 * v + .16 * ray);
      const mesh = scattered(x * 120, q * 120, 9, .95); c = lay(c, NET, .16 - (mesh.next - mesh.near), .15, .22);
      c = lay(c, NET, (inside + .06) * size, .0018, .6 * smoothstep(1, .9, v)); c = lay(c, SPOT, inside * size, .0018, .95);
      return lay(c, PALE, v - .93, .05, .5);
    },
  });
  eelFold(eel, {
    under: true, from: .42, count: 24, height: (x) => .002 + .019 * smoothstep(.42, .52, x) * (1 - .4 * smoothstep(.6, .97, x)) * smoothstep(1.004, .95, x),
    paint: (x, v) => { const ray = Math.abs(((x * 105 + v * .5) % 1) - .5) * 2, blot = scattered(x / .032, .5, 3, .5); return lay(mix(mix(GREY, SLATE, .5 + .4 * v), DEEP, .3 * ray), SPOT, .34 - blot.near, .08, .55 * smoothstep(.15, .5, v)); },
  });

  // Its pectorals: broad round fans on a short stalk, ribbed and netted, laid out on the rock like hands.
  let fan: Cell | undefined;
  for (const side of [1, -1]) {
    const x = .158, a = 1.95, root = eel.point(x, side * a).add(new Vector3(-side * .006, 0, 0)), weights = eel.weight(x);
    // (spread out on the rock beside it, its lower edge the forward one)
    const facing = new Vector3(side * .62, .78, .12).normalize(), out = new Vector3(side * .6, -.3, -.72).addScaledVector(facing, -new Vector3(side * .6, -.3, -.72).dot(facing)).normalize(), wide = out.clone().cross(facing).multiplyScalar(side).normalize(), LONG = .098;
    fan = patch(eel.mesh, {
      cols: 12, rows: 4, texels: fan ?? [72, 64], skin: () => weights, outward: () => facing,
      at: (u, v) => {
        const t = (u - .5) * 2, spread = t * 1.22, reach = LONG * (.18 + .82 * v) * (1 - .1 * t * t), stem = .018 * (1 - v);
        return root.clone().addScaledVector(out, reach * Math.cos(spread) * (v * .9 + .1)).addScaledVector(wide, v * reach * Math.sin(spread) + stem * t).addScaledVector(facing, .012 * Math.sin(v * 2.4) + .0022 * v * Math.cos(u * Math.PI * 12));
      },
      paint: (u, v) => {
        const ray = Math.abs(((u * 13) % 1) - .5) * 2, fleck = scattered(u * 26, v * 11, 6, .9);
        let c = mix(mix(GREY, SLATE, smoothstep(0, .35, v)), DEEP, .35 * smoothstep(.3, .9, v) + .3 * ray);
        c = lay(c, NET, .3 - fleck.near, .12, .45 * smoothstep(.1, .4, v));
        return lay(c, mix(PALE, SLATE, .35), v - .95, .04, .7);
      },
    });
  }
  return { mesh: eel.mesh, bones: eel.bones };
}
