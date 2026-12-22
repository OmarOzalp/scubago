/**
 * Tasselled wobbegong (Eucrossorhinus dasypogon): a living rug. A head as broad as a shovel and flat to the floor, fringed right round its front and
 * sides with a beard of branching skin tassels; little eyes on top; wide, round pectorals and pelvics spread like leaves; then a body that
 * narrows quickly to a slim tail with two upright dorsals. All of it covered in a fine net of dark lines on sandy cream, with darker
 * blotches where the lines thicken.
 * Drawn from photographs seen from above, ahead and the side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, scattered } from './draw';
import type { FishContext } from './fish';
import { drawnShark, eyeRings, girth, type Flat } from './shark-kit';

const CREAM = hex('#dccba8'), SAND = hex('#b99f74'), NET = hex('#5f482d'), DARK = hex('#443120'), BELLY = hex('#efe4cb'), TASSEL = hex('#ddcfae');

const back = [[0, 0], [.003, .012], [.012, .022], [.035, .034], [.08, .047], [.13, .055], [.19, .061], [.26, .064], [.34, .063], [.42, .058], [.5, .051], [.58, .044], [.66, .037], [.74, .031], [.8, .027], [.87, .024]] as const;
const belly = [[0, 0], [.003, -.007], [.012, -.013], [.035, -.018], [.08, -.022], [.15, -.024], [.3, -.026], [.45, -.025], [.6, -.02], [.72, -.014], [.8, -.009], [.87, -.004]] as const;
const thick = [[0, 0], [.002, .052], [.008, .083], [.02, .108], [.045, .13], [.08, .143], [.12, .147], [.165, .142], [.21, .128], [.26, .113], [.32, .102], [.4, .092], [.47, .078], [.54, .06], [.61, .044], [.69, .031], [.77, .021], [.82, .015], [.87, .01]] as const;
const waist = [[0, .4], [.1, .28], [.5, .32], [.87, .5]] as const;
const round = girth({ back, belly, thick, waist });

/** Its cover, `k` a cell's size: cream patches, a net of thin lines, faint on the pale skin and dark in ragged blotches. */
const net = (a: number, b: number, k = .0185) => {
  const x = a / k + .35 * lumps(a * 60, b * 60, 3), y = b / k + .35 * lumps(a * 60 + 7, b * 60, 3), { near, next, own } = scattered(x, y, 8, .9);
  const blotch = smoothstep(.06, .4, .75 * lumps(a * 27, b * 27, 31) + .4 * lumps(a * 11, b * 11, 12) + .25 * (own - .5)), tone = mix(CREAM, SAND, clamp(.35 + .45 * lumps(a * 20, b * 20, 5) + .5 * (own - .5) + .5 * blotch));
  return lay(tone, mix(NET, DARK, blotch), (.12 + .5 * blotch - (next - near)) * k, .0032, .45 + .45 * blotch);
};
/** The saddles across the tail. */
const saddled = (c: RGB, x: number) => mix(c, DARK, .5 * smoothstep(.45, .62, x) * smoothstep(.1, .7, Math.cos(2 * Math.PI * (x - .53) / .115)));

/** A branching tassel, flat like a cut-out leaf: from `at` toward `way`, forking twice. */
function tassel(fish: FishContext, at: Vector3, way: Vector3, long: number, seed: number) {
  const { mesh } = fish, skin = { Head: 1 }, up = new Vector3(0, 1, 0), corner = (p: Vector3, light: number) => mesh.vertex(p, mix(mix(NET, CREAM, .6), TASSEL, light), skin);
  const across = (dir: Vector3, wide: number) => dir.clone().cross(up).normalize().multiplyScalar(wide);
  mesh.begin();
  const grow = (from: Vector3, base: readonly [number, number], dir: Vector3, length: number, wide: number, level: number, k: number) => {
    const to = from.clone().addScaledVector(dir, length);
    if (level === 2) { mesh.tri(base[0], base[1], corner(to, 1)); return; }
    const w = across(dir, wide), end = [corner(to.clone().add(w), .4 + .3 * level), corner(to.clone().sub(w), .4 + .3 * level)] as const;
    mesh.quad(base[0], base[1], end[1], end[0]);
    for (const turn of [-1, 1]) grow(to, end, dir.clone().applyAxisAngle(up, turn * (.5 + .22 * Math.sin(k * 5 + turn))).add(new Vector3(0, -.14 * Math.sin(k * 3), 0)).normalize(), length * (.66 + .14 * Math.sin(k * 7 + turn * 2)), wide * .72, level + 1, k + 1.3 * turn);
  };
  const w = across(way, long * .2);
  grow(at, [corner(at.clone().add(w), 0), corner(at.clone().sub(w), 0)], way, long, long * .15, 0, seed);
  mesh.end({ closed: false, outward: () => up });
}

const leaf = (front: Flat['front'], trail: Flat['trail'], thickness: number): Flat => ({ front, trail, thickness, height: (out) => -.004 - .05 * Math.max(0, out - .1) });

export function buildTasselledWobbegong() {
  return drawnShark({
    rig: SWIM_RIGS['tasselled-wobbegong'] as SharkRig, nose: .4, texels: [512, 140], back, belly, thick, waist, above: [[0, 2.2], [.2, 2.1], [.87, 2]], below: [[0, 2.6], [.87, 2.2]],
    paint: (x, y, _up, p) => {
      const { share, around } = round(x, p);
      return lay(saddled(net(x, around), x), BELLY, share - 1.35, .12);
    },
    dorsal: { front: [[.485, .035], [.505, .064], [.527, .09], [.548, .109], [.566, .118], [.578, .1195]], trail: [[.6, .025], [.625, .049], [.611, .067], [.605, .088], [.6, .107], [.592, .117], [.578, .1195]], thickness: .016 },
    dorsal2: { front: [[.628, .024], [.648, .051], [.668, .075], [.688, .093], [.706, .1005]], trail: [[.72, .018], [.745, .037], [.7325, .054], [.728, .074], [.7225, .091], [.706, .1005]], thickness: .012 },
    anal: { front: [[.72, -.004], [.742, -.02], [.765, -.031], [.78, -.0335]], trail: [[.79, -.002], [.812, -.009], [.802, -.022], [.793, -.031], [.78, -.0335]] },
    tail: {
      front: [[.898, -.022], [.872, -.02], [.848, -.013], [.828, -.003], [.81, .008], [.826, .03], [.86, .043], [.905, .054], [.95, .061], [.98, .063], [1, .06]],
      trail: [[.898, -.022], [.912, -.018], [.924, -.012], [.935, -.004], [.945, .004], [.954, .011], [.963, .017], [.967, .025], [.982, .03], [.994, .042], [1, .06]],
      upperPivot: .03, lowerPivot: .015, thickness: .016,
    },
    pectoral: leaf([[.2, .05], [.203, .125], [.222, .168], [.253, .21], [.292, .243], [.328, .256]], [[.35, .04], [.365, .1], [.39, .135], [.402, .172], [.394, .213], [.366, .245], [.328, .256]], .016),
    pelvic: leaf([[.42, .03], [.428, .085], [.448, .115], [.475, .135], [.502, .14]], [[.53, .025], [.548, .055], [.558, .085], [.548, .115], [.528, .134], [.502, .14]], .012),
    fin: (part, u, v, x, y, under) => {
      if (under) return mix(BELLY, SAND, .2);
      if (part === 'pectoral' || part === 'pelvic') return net(x, y + .02);
      return saddled(net(part === 'tail' ? x : u * .1 + (part === 'dorsal' ? 0 : 1), part === 'tail' ? y : v * .09, .019), part === 'tail' ? x : .5 + .12 * v);
    },
    extra: (fish) => {
      fish.eyeball({ s: .098, theta: .62, radius: .0066, rings: eyeRings('#5b4629', '#b7a468', .55), dome: .7, pupil: (x, y) => Math.hypot(x, y * 2) });
      fish.ribbon([[.112, .66], [.121, .7], [.13, .7]], (t) => .0055 * Math.sin(Math.PI * (.12 + .8 * t)), DARK, .003);
      for (let i = 0; i < 5; i++) fish.ribbon([[.2 + .011 * i, 1.0], [.198 + .011 * i, 1.2], [.2 + .011 * i, 1.38]], () => .0014, DARK, .003);
      // The mouth, right across the front.
      fish.ribbon([[.0015, 1.62], [.012, 1.72], [.03, 1.76], [.055, 1.74]], () => .003, DARK, .003);
      // The beard, from the chin round to behind the mouth's corners.
      for (let i = 0; i < 15; i++) for (const side of [1, -1]) {
        const t = i / 14, s = .001 + .17 * t ** 1.55, theta = side * (1.62 + .12 * Math.sin(i * 2.4)), at = fish.surface(s, theta, -.004), n = fish.normal(s, theta);
        const way = new Vector3(n.x, -.22 - .12 * Math.sin(i * 1.7), n.z + .25 * (1 - t)).normalize();
        tassel(fish, at, way, .025 + .0085 * Math.sin(i * 2.1 + side) + .004 * Math.sin(Math.PI * t), i * 1.9 + side);
      }
    },
  });
}
