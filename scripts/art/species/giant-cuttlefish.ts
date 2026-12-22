/**
 * Giant cuttlefish (Sepia apama): a deep, broad oval mantle, its front edge pushed forward over the head in a blunt point, with a wide, rippling
 * fin like a skirt all along each side; a massive head with bulging eyes, their pupils a W; and eight thick arms held together
 * ahead of it and drooping, the lowest pair broad as banners. Rust and violet brown, scribbled all over with fine, pale blue
 * lines, a broken bright line along the root of each fin and a pale one along its edge, rows of white dots down the arms.
 * Shaped and coloured from photographs of it hovering. The fins carry seven bones a side (CUTTLEFISH_FINS in marine-rigs.ts), hinged along the mantle's edge.
 *
 * Model space: arm tips at z = +.5, the mantle's rounded rear at z = -.5 (one body length).
 */
import { Vector3 } from 'three';
import { CUTTLEFISH_FINS, cuttlefishHalfWidth } from '../../../src/lib/marine-rigs';
import { blendSkins, chainSkin, clamp, curve, hex, MeshBuilder, mix, path, smoothstep, TAU, type RGB } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

const RUST = hex('#8c462f'), BROWN = hex('#5e2d25'), VIOLET = hex('#5d3a5e'), LINE = hex('#d5e6ff'), BELLY = hex('#d9c3bd'), GOLD = hex('#b87a40');
const FIN = hex('#74484f'), FIN_OUT = hex('#94677f'), EDGE = hex('#d9ecff'), TEAL = hex('#5f8f8c'), OLIVE = hex('#9a9a58'), EYE = hex('#e9dfc6'), PUPIL = hex('#0a0709');

const MANTLE_FRONT = .2, HEAD_FRONT = .31, END = .5;
const FIN_FRONT = .185, FIN_REAR = -.4985;
/** Fine pale scribbles, about `size` apart: 1 on a line. */
const scribble = (x: number, y: number, size: number, seed: number, wide = .13) => {
  const v = lumps(x / size + .5 * lumps(x / size * .6, y / size * .6, seed + 1), y / size * 1.5, seed);
  return smoothstep(wide, wide * .35, Math.abs(v));
};
/** The skin at x across (0 the middle of the back) and z along: `side` 0 on the back to 1 low on the flank. */
function hide(x: number, z: number, side: number): RGB {
  let c = mix(mix(RUST, BROWN, .8 * smoothstep(-.25, .4, mottle(x * 13, z * 13, 3))), VIOLET, .75 * smoothstep(.35, .85, side));
  c = mix(c, GOLD, .5 * smoothstep(.15, .5, mottle(x * 22, z * 22, 9)) * (1 - side));
  return mix(c, LINE, .7 * scribble(x, z, .021, 5) * smoothstep(-.15, .5, side + .45 * mottle(x * 9, z * 9, 15)));
}

export function buildGiantCuttlefish() {
  const mesh = new MeshBuilder(), up = new Vector3(0, 1, 0);
  const bones: BoneSpec[] = [
    { name: 'Root', parent: null, position: new Vector3(0, 0, -.06) },
    { name: 'Mantle', parent: 'Root', position: new Vector3(0, 0, -.08) },
    { name: 'Head', parent: 'Root', position: new Vector3(0, .005, MANTLE_FRONT) },
  ];

  // --- The mantle: a deep oval, higher than it hangs, its front edge open over the head ---
  const wide = (z: number) => (z > .15 ? cuttlefishHalfWidth(.15) * (1 - .1 * smoothstep(.15, .25, z)) : cuttlefishHalfWidth(z));
  const over = (z: number) => .012 + .62 * wide(z) * (1 - .12 * smoothstep(.1, .24, z)), under = (z: number) => .008 + .42 * wide(z);
  const lip = (a: number) => .178 + .062 * Math.max(0, Math.cos(a)) ** 1.6;
  patch(mesh, {
    cols: 26, rows: 22, mirrored: true, texels: [150, 300],
    at: (u, v) => {
      const a = TAU * u - Math.PI, front = lip(a), z = front + (-.5 - front) * Math.sin(v * Math.PI / 2) ** 1.15, c = Math.cos(a), s = Math.sin(a), w = Math.max(.001, wide(z));
      // (its edge turned in a little over the head)
      const tuck = 1 - .16 * smoothstep(.07, 0, v);
      return new Vector3(Math.sign(s) * Math.abs(s) ** .85 * w * tuck, (c > 0 ? over(z) : under(z)) * c * tuck, z);
    },
    paint: (u, v, p) => {
      const a = Math.abs(TAU * u - Math.PI), flank = smoothstep(.4, 1.45, a);
      let c = hide(a * .13, p.z, flank);
      // The bright broken line over the fin's root, and the pale underside.
      const dash = smoothstep(-.35, .1, Math.sin(p.z * 150 + 3 * lumps(p.z * 20, 0, 2)));
      c = lay(c, LINE, .035 - Math.abs(a - 1.4), .03, .95 * dash * smoothstep(-.49, -.4, p.z));
      c = mix(c, mix(BELLY, VIOLET, .18 * (1 + mottle(p.x * 30, p.z * 30, 6))), smoothstep(1.62, 1.85, a));
      return mix(c, EDGE, .5 * smoothstep(.022, .006, v) * (1 - smoothstep(1.4, 1.9, a)));
    },
    skin: () => ({ Mantle: 1 }), outward: (p) => p.clone().sub(new Vector3(0, 0, clamp(p.z, -.36, .2))),
  });

  // --- The head: from inside the mantle, swelling round the eyes, narrowing into the arms ---
  const headWide = curve([[.12, .07], [.18, .094], [.225, .108], [.26, .108], [.3, .094], [.335, .08], [.36, .05]]);
  const headOver = curve([[.12, .05], [.18, .07], [.225, .083], [.26, .08], [.3, .066], [.335, .05], [.36, .028]]);
  const headUnder = curve([[.12, .04], [.18, .056], [.225, .068], [.26, .072], [.3, .07], [.335, .064], [.36, .04]]);
  const headY = curve([[.12, .004], [.26, .004], [.36, -.012]]);
  patch(mesh, {
    cols: 22, rows: 9, mirrored: true, texels: [110, 90],
    at: (u, v) => { const a = TAU * u - Math.PI, z = .12 + .24 * v, c = Math.cos(a), s = Math.sin(a); return new Vector3(Math.sign(s) * Math.abs(s) ** .85 * headWide(z), headY(z) + (c > 0 ? headOver(z) : headUnder(z)) * c, z); },
    paint: (u, _v, p) => { const a = Math.abs(TAU * u - Math.PI); return mix(hide(a * .1 + .5, p.z, smoothstep(.2, 1.3, a)), mix(TEAL, BELLY, .45), .75 * smoothstep(1.9, 2.5, a)); },
    skin: () => ({ Head: 1 }), outward: (p) => p.clone().sub(new Vector3(0, 0, p.z)),
  });

  // --- The eyes: big domes high on its sides, white below, the pupil a dark W under a heavy lid ---
  let eye: Cell | undefined, lid: Cell | undefined;
  for (const side of [1, -1]) {
    const c = new Vector3(side * .088, .038, .248), out = new Vector3(side, .34, .22).normalize();
    lid = patch(mesh, {
      cols: 14, rows: 6, mirrored: true, texels: lid ?? [40, 34],
      at: (u, v) => { const phi = Math.PI * (.04 + .7 * v), a = TAU * u; return c.clone().add(new Vector3(side * Math.cos(phi) * .036, Math.sin(phi) * Math.cos(a) * .039, Math.sin(phi) * Math.sin(a) * .045)); },
      paint: (u, v) => mix(hide(u * .2 + .8, v * .1, .4), BROWN, .3), skin: () => ({ Head: 1 }), outward: (p) => p.clone().sub(c),
    });
    eye = domeEye(mesh, {
      center: c.clone().addScaledVector(out, .024), out, radius: .03, height: .5, skin: { Head: 1 }, cell: eye, texels: 64, round: 16,
      paint: (x, y, r) => {
        let color = lay(BROWN, mix(EYE, hex('#b9d3e2'), smoothstep(0, -.7, y)), .84 - r, .05);
        color = lay(color, mix(BROWN, GOLD, .35), y - .34 + .3 * x * x, .06, .95);
        const w = -.02 - .2 * Math.cos(x * Math.PI * 2.1) * (Math.abs(x) < .72 ? 1 : 0);
        color = lay(color, PUPIL, Math.min(.105 - Math.abs(y - w - .02), .7 - Math.abs(x)), .04);
        return lay(color, [1, 1, 1], .1 - Math.hypot(x - .3, y - .3), .04);
      },
    });
  }

  // --- The arms: four pairs, thick at the root, side by side in a drooping bundle; four bones, each moving two ---
  const groups = [['ArmLU', 1, 1], ['ArmRU', -1, 1], ['ArmLD', 1, -1], ['ArmRD', -1, -1]] as const;
  const PAIRS = { 1: [[.019, .03, .021, .5], [.052, .018, .025, .495]], [-1]: [[.066, -.016, .031, .478], [.03, -.044, .037, .452]] } as const;
  const cells: Record<string, Cell> = {};
  for (const [name, sx, sy] of groups) {
    bones.push({ name: `${name}1`, parent: 'Head', position: new Vector3(sx * .042, sy * .022, HEAD_FRONT - .01) }, { name: `${name}2`, parent: `${name}1`, position: new Vector3(sx * .034, sy * .016 - .022, .4) });
    PAIRS[sy].forEach(([x, y, w, tip], pair) => {
      const FROM = .27, line = path([[sx * x * .95, y, FROM], [sx * x * 1.12, y - .002, FROM + (tip - FROM) * .3], [sx * x * .95, y * .82 - .026, FROM + (tip - FROM) * .62], [sx * x * .55, y * .5 - .066, FROM + (tip - FROM) * .88], [sx * x * .3, y * .3 - .095, tip]]);
      const girth = curve([[0, w * .8], [.25, w], [.55, w * .84], [.8, w * .5], [1, .003]]), flat = sy < 0 ? .5 : .8, id = `${sy}${pair}`;
      const roll = Math.atan2(sx * x, y + .012);
      cells[id] = patch(mesh, {
        cols: 8, rows: 9, mirrored: true, texels: cells[id] ?? [54, 110], spread: (v) => v,
        at: (u, v) => {
          const a = TAU * u - Math.PI, c = line(v), across = new Vector3(Math.cos(roll), -Math.sin(roll), 0), out = new Vector3(Math.sin(roll), Math.cos(roll), 0);
          return c.addScaledVector(across, Math.sin(a) * girth(v)).addScaledVector(out, Math.cos(a) * girth(v) * flat);
        },
        paint: (u, v) => {
          const a = Math.abs(TAU * u - Math.PI), g = girth(v);
          let c: RGB = sy < 0 ? mix(mix(OLIVE, TEAL, .5 + .5 * lumps(v * 5, a * 1.5, 4)), RUST, .55 * smoothstep(1, .1, a)) : mix(RUST, BROWN, .4 + .5 * lumps(v * 9, a * 2, 7));
          c = mix(c, VIOLET, .4 * smoothstep(.55, 1, v));
          const { near } = scattered(v * 13, a * 1.6, 8 + pair, .4);
          c = lay(c, LINE, .2 - near, .08, .9 * smoothstep(.0, .1, g * 9));
          if (sy < 0) c = mix(c, LINE, .55 * scribble(a * .03, v * .2, .016, 12));
          return mix(c, BELLY, .8 * smoothstep(1.9, 2.5, a));
        },
        skin: (p) => blendSkins({ Head: 1 }, chainSkin(p.z, [HEAD_FRONT, .4], [`${name}1`, `${name}2`], END), smoothstep(HEAD_FRONT - .01, HEAD_FRONT + .04, p.z)),
        outward: (p) => p.clone().sub(line(clamp((p.z - FROM) / (tip - FROM)))),
      });
    });
  }

  // --- The fins: a wide sheet along each side, already rippled as it lies, meeting behind ---
  const breadth = (t: number) => .006 + .095 * smoothstep(0, .16, t) * (1 - .35 * smoothstep(.7, 1, t)) + .012 * Math.sin(t * 14) * smoothstep(0, .2, t), stationZ = CUTTLEFISH_FINS.map((f) => f.z);
  let fin: Cell | undefined;
  for (const side of [1, -1] as const) {
    const names = CUTTLEFISH_FINS.map((_, i) => `Fin${side > 0 ? 'L' : 'R'}${i + 1}`);
    CUTTLEFISH_FINS.forEach((f, i) => bones.push({ name: names[i], parent: 'Mantle', position: new Vector3(side * (f.x - .004), -.004, f.z) }));
    const chain = (z: number) => chainSkin(-z, stationZ.map((v) => -v), names, -FIN_REAR + .02), zAt = (t: number) => FIN_FRONT + (FIN_REAR - FIN_FRONT) * Math.sin(t * Math.PI / 2) ** 1.1;
    fin = patch(mesh, {
      cols: 34, rows: 4, texels: fin ?? [300, 44],
      at: (t, v) => {
        const z = zAt(t), slope = (cuttlefishHalfWidth(Math.min(.18, z + .002)) - cuttlefishHalfWidth(z - .002)) / .004, out = new Vector3(side, 0, -clamp(slope, -20, 20)).normalize();
        const p = new Vector3(side * Math.max(.003, wide(z) - .008), -.006, z).addScaledVector(out, v * breadth(t));
        p.y += (.02 * Math.sin(t * 21 + 1) + .008 * Math.sin(t * 37)) * v ** 1.6 - .02 * v * v;
        return p;
      },
      paint: (t, v) => {
        let c = mix(mix(VIOLET, FIN, smoothstep(0, .35, v)), FIN_OUT, .7 * smoothstep(.45, .9, v));
        c = mix(c, LINE, .3 * scribble(t * .75, v * .09, .02, 19));
        return lay(c, EDGE, v - .92, .03, .95);
      },
      skin: (p, _t, v) => blendSkins({ Mantle: 1 }, chain(p.z), smoothstep(0, .45, v)), outward: () => up,
    });
  }
  return { mesh, bones };
}
