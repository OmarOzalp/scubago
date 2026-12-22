/**
 * Bobtail squid (Euprymna berryi): the size of a thumb and nearly as round: a plump bag of a mantle with no tail, a clear, round fin on each side of it like a
 * pair of ears, and a broad head carrying two enormous silver eyes that bulge from its top corners. Short arms hang under it in a bunch, tips curling out.
 * All over it dark maroon spots crowd together in a shimmering net, green over the back and the eyes, blue on the sides, violet below. Shaped and coloured from
 * photographs of it on the sand at night.
 */
import { Vector3 } from 'three';
import { curve, hex, MeshBuilder, mix, smoothstep, type RGB, type RGBA } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { cuttleBones, drawBigEyes, drawCuttleArms, drawFins, drawTube, type CuttleArm } from './cuttle-kit';

const GREEN = hex('#12a07c'), BLUE = hex('#2450c4'), VIOLET = hex('#5546b8'), LILAC = hex('#b5adea'), CYAN = hex('#62f0d0'), SKY = hex('#7fb2ff'), SPOT = hex('#2b0f1c'), PURPLE = hex('#3a174c');
const SILVER = hex('#e4f0ea'), STEEL = hex('#7f98a0'), MIST = hex('#e6e4f4');

/** The skin at x and y (units): `low` 0 along its back, 1 on its belly; spots about `size` apart in a bright net. */
function shimmer(x: number, y: number, low: number, seed: number, size = .026): RGB {
  const glow = low + .22 * mottle(x * 7, y * 7, seed + 1), { near, next, own } = scattered(x / size, y / (size * 1.25), seed, .8);
  let c = mix(mix(mix(GREEN, BLUE, smoothstep(.06, .34, glow)), VIOLET, smoothstep(.38, .66, glow)), LILAC, smoothstep(.72, 1, glow));
  // The net's threads catch the light.
  c = mix(c, mix(CYAN, SKY, smoothstep(.2, .55, glow)), .75 * smoothstep(.3, .06, next - near) * smoothstep(1, .55, low));
  const spot = (.4 + .13 * own) * (1 - .5 * smoothstep(.62, 1, low)) - near;
  return lay(c, mix(SPOT, PURPLE, smoothstep(.5, 1, low)), spot, .07, .96);
}

export function buildBobtailSquid() {
  const mesh = new MeshBuilder(), FRONT = .07;
  const bones = cuttleBones({ root: new Vector3(0, 0, -.12), mantle: new Vector3(0, 0, -.14), head: new Vector3(0, .01, FRONT) });

  // --- The mantle: a round bag, joined to the back of the head ---
  const wide = curve([[-.5, .001], [-.494, .055], [-.47, .12], [-.42, .176], [-.33, .216], [-.21, .23], [-.08, .216], [.03, .184], [.12, .152]]);
  const over = curve([[-.5, .001], [-.494, .046], [-.47, .099], [-.42, .145], [-.33, .18], [-.21, .192], [-.08, .178], [.03, .148], [.12, .118]]);
  const under = curve([[-.5, .001], [-.494, .046], [-.47, .1], [-.42, .148], [-.33, .186], [-.21, .2], [-.08, .188], [.03, .158], [.12, .124]]);
  drawTube(mesh, {
    front: () => .1, end: -.5, wide, over, under, square: .96, crowd: 1.2, tuck: .08, skin: () => ({ Mantle: 1 }), cols: 24, rows: 18, texels: [190, 220],
    paint: ({ a, z }) => shimmer(a * .17, z, smoothstep(.2, 2.6, a), 3),
  });

  // --- The head, as broad as the mantle's mouth ---
  drawTube(mesh, {
    front: () => .345, end: .04, wide: curve([[.04, .15], [.12, .155], [.2, .145], [.27, .115], [.32, .068], [.345, .002]]), over: curve([[.04, .115], [.12, .112], [.2, .098], [.27, .068], [.32, .036], [.345, .002]]), under: curve([[.04, .115], [.12, .135], [.2, .135], [.27, .11], [.32, .06], [.345, .002]]),
    y: curve([[.04, 0], [.2, .002], [.345, -.03]]), skin: () => ({ Head: 1 }), crowd: 1, tuck: 0, square: 1, cols: 18, rows: 9, texels: [150, 120],
    paint: ({ a, z }) => shimmer(a * .13, z, .12 + .8 * smoothstep(.2, 2.6, a), 7, .024),
  });

  // --- The eyes: huge, silver, on the top corners of the head, green-lidded ---
  drawBigEyes(mesh, {
    at: new Vector3(.106, .086, .175), out: new Vector3(1, .3, .42), radius: .056, height: .42, proud: .046, pupil: 'round', size: 0, texels: 80,
    lid: { size: [.066, .077, .077], texels: [80, 60], cols: 14, rows: 7, paint: (u, v) => shimmer(u * .34, v * .15, .16 + .32 * smoothstep(-.2, -1, Math.cos(u * Math.PI * 2)), 13, .021) },
    paint: (x, y, r) => {
      // A bright, broken silver ring; a dim green pupil with a heavy lid over its top.
      let c = lay(SPOT, mix(mix(SILVER, STEEL, .85 * smoothstep(-.1, .4, lumps(Math.atan2(y, x) * 2.4, r * 5, 17))), GREEN, .5 * smoothstep(.15, .5, lumps(Math.atan2(y, x) * 1.7, r * 4, 27))), .97 - r, .05);
      c = lay(c, mix(hex('#1c4a48'), GREEN, .45 * smoothstep(.55, 0, Math.hypot(x, y + .12))), .5 - Math.hypot(x * .92, y + .04), .07);
      c = lay(c, hex('#081415'), Math.min(.46 - Math.hypot(x * .92, y + .04), y - .06 + .35 * x * x), .06);
      return lay(c, SILVER, .055 - Math.abs(Math.hypot(x, y + .05) - .55), .05, .8);
    },
  });

  // --- The arms: short, in a bunch under the head, the tips curling out ---
  const taper = (w: number) => curve([[0, w * .75], [.2, w], [.55, w * .82], [.82, w * .46], [1, .003]]);
  const arm = (group: 'U' | 'D', roll: number, w: number, line: CuttleArm['line'], seed: number): CuttleArm => ({
    group, roll, width: taper(w), flat: .72, line, texels: [44, 120], cols: 8, rows: 10,
    paint: ({ a, v }) => {
      let c = shimmer(a * .028, v * .27, .34 + .25 * smoothstep(.3, 1.6, a), 20 + seed, .019);
      // Rungs of blue-green across its back.
      c = lay(c, mix(CYAN, SKY, .5), .28 - Math.abs(((v * 13 + .3 * a) % 1) - .5) * 2, .16, .6 * smoothstep(1.3, .7, a) * smoothstep(.15, .35, v));
      return mix(c, LILAC, .8 * smoothstep(1.7, 2.1, a));
    },
  });
  drawCuttleArms(mesh, bones, [
    arm('U', .25, .034, [[.026, .01, .26], [.036, -.02, .345], [.036, -.095, .405], [.032, -.175, .425], [.036, -.225, .465]], 1),
    arm('U', .85, .036, [[.062, -.005, .24], [.086, -.045, .315], [.092, -.125, .355], [.1, -.2, .37], [.128, -.238, .4]], 2),
    arm('D', 1.4, .037, [[.082, -.035, .21], [.122, -.085, .25], [.136, -.155, .27], [.152, -.215, .28], [.196, -.243, .295]], 3),
    arm('D', 2.1, .034, [[.055, -.06, .19], [.082, -.125, .225], [.088, -.185, .235], [.1, -.23, .24], [.132, -.255, .235]], 4),
  ], { U: [[.05, 0, .27], [.066, -.1, .38]], D: [[.075, -.05, .21], [.112, -.15, .25]] });

  // --- The fins: a pair of clear round ears ---
  drawFins(mesh, bones, {
    from: -.055, to: -.375, at: [-.07, -.12, -.17, -.215, -.26, -.31, -.36], root: (z) => ({ x: wide(z) - .016, y: .04 }), crowd: 1, square: .25, cols: 18, rows: 5, texels: [120, 70], still: .25,
    breadth: (t) => .016 + .145 * Math.sin(Math.PI * Math.min(1, t * .94 + .03)) ** .62,
    rise: (t, v) => .045 * v ** 1.4 * Math.sin(Math.PI * t) + .012 * Math.sin(t * 13) * v * v,
    paint: ({ t, v }) => {
      const { near, own } = scattered(t * 13, v * 6, 31, .9);
      let c = mix(MIST, mix(BLUE, VIOLET, .5), .65 * smoothstep(.5, 0, v));
      c = lay(c, SPOT, .1 + .18 * own - .12 * v - near, .08, .9 * smoothstep(.85, .4, v));
      c = lay(c, SKY, v - .95, .03, .8);
      return [...c, .62 + .36 * smoothstep(.35, 0, v) + .25 * smoothstep(.93, .98, v) + .3 * smoothstep(.2, .05, near) * smoothstep(.85, .4, v)] as RGBA;
    },
  });
  return { mesh, bones };
}
