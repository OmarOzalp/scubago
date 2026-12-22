/**
 * Golden jellyfish (Mastigias papua, as in Palau's Jellyfish Lake): a high, round bell of clear jelly, thick over a golden lining that pales to cream in
 * the middle where the light comes through, its margin a deep gold and scalloped; under it a clear waist, and eight thick oral arms crowded into a great
 * golden cauliflower. Unlike its spotted cousins outside the lake it has next to no white dots, and no clubs on its arms. Shaped and coloured from
 * photographs of them in the lake.
 *
 * Model space: the bell's axis is +Y, its margin at y = 0 and one bell diameter across. Drawn in the order it is built, each part over the last: the
 * arms, then the lining, then the clear jelly round it.
 */
import { Vector3 } from 'three';
import { JELLY_ARMS, jellyArmAngle } from '../../../src/lib/marine-rigs';
import { blendSkins, chainSkin, curve, hex, MeshBuilder, mix, smoothstep, TAU, type RGBA, type Skin } from './kit';
import { lumps, mottle, scattered } from './draw';
import { patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

const GOLD = hex('#f3a527'), DEEP = hex('#cf6f14'), HONEY = hex('#ffc95a'), CREAM = hex('#fff0cb'), JELLY = hex('#ffe3ad'), WHITE = hex('#fffaf0'), RUST = hex('#a84f12');
const lappet = (phi: number) => Math.abs(Math.sin(phi * 8));
/** The clear jelly outside and the golden lining within, from the crown (t = 0) to the margin (1): how far out and how high. */
const outR = curve([[0, 0], [.12, .13], [.25, .245], [.42, .365], [.6, .45], [.78, .492], [.92, .5], [1, .488]]), outY = curve([[0, .43], [.12, .424], [.25, .398], [.42, .338], [.6, .248], [.78, .142], [.92, .048], [1, -.012]]);
const inR = curve([[0, 0], [.12, .115], [.25, .218], [.42, .328], [.6, .41], [.78, .458], [.92, .468], [1, .484]]), inY = curve([[0, .35], [.12, .344], [.25, .32], [.42, .265], [.6, .188], [.78, .1], [.92, .024], [1, -.014]]);
const bellSkin = (t: number): Skin => blendSkins({ Bell: 1 }, { Rim: 1 }, smoothstep(.35, .95, t));

export function buildGoldenJellyfish() {
  const mesh = new MeshBuilder();
  const bones: BoneSpec[] = [{ name: 'Root', parent: null, position: new Vector3() }, { name: 'Bell', parent: 'Root', position: new Vector3() }, { name: 'Rim', parent: 'Root', position: new Vector3() }];
  const onAxis = (p: Vector3) => new Vector3(p.x, 0, p.z);

  // The clear waist between the bell and the arms.
  patch(mesh, {
    cols: 16, rows: 4, texels: [32, 24], outward: onAxis, skin: () => ({ Root: 1 }),
    at: (u, v) => { const r = .15 - .055 * Math.sin(Math.PI * v) - .02 * v; return new Vector3(Math.sin(TAU * u) * r, .19 - .2 * v, Math.cos(TAU * u) * r); },
    paint: (u, v) => [...mix(JELLY, GOLD, .35 + .4 * smoothstep(.4, 1, v) + .2 * lumps(u * 9, v * 4, 2)), .72] as RGBA,
  });

  // The arms: eight, thick and knobbled, the picture of one for all.
  const line = (t: number) => ({ r: .08 + .17 * Math.sin(Math.min(1, t * 1.3) * Math.PI / 2) - .05 * t * t, y: .03 - .43 * t }), girth = curve([[0, .05], [.12, .1], [.35, .142], [.62, .148], [.82, .128], [.94, .08], [1, .02]]), joints = [0, .12, .5];
  let arm: Cell | undefined;
  for (let i = 0; i < JELLY_ARMS; i++) {
    const phi = jellyArmAngle(i), out = new Vector3(Math.sin(phi), 0, Math.cos(phi)), across = new Vector3(Math.cos(phi), 0, -Math.sin(phi)), at = (t: number) => { const { r, y } = line(t); return out.clone().multiplyScalar(r).setY(y); };
    const skin = (t: number) => chainSkin(t, joints, ['Root', `Arm${i + 1}A`, `Arm${i + 1}B`], 1);
    arm = patch(mesh, {
      cols: 14, rows: 13, texels: arm ?? [90, 110], outward: (p) => p.clone().sub(at(Math.min(1, Math.max(0, (.03 - p.y) / .43)))), skin: (_p, _u, v) => skin(v),
      at: (u, v) => {
        // (its seam on the inside)
        const a = TAU * u + Math.PI, knob = 1.02 + .15 * Math.sin(a * 3 + v * 6 + i) * Math.sin(v * 13 + 1 + i) + .22 * lumps(Math.cos(a) * 1.6 + 5 + i, v * 4 + Math.sin(a) * 1.6, 4), g = girth(v) * knob;
        return at(v).addScaledVector(out, Math.cos(a) * g).addScaledVector(across, Math.sin(a) * g * .8);
      },
      paint: (u, v) => {
        const x = u * .62, y = v * .45, { near, next } = scattered(x / .037, y / .037, 7, .9);
        let c = mix(GOLD, HONEY, smoothstep(-.3, .4, mottle(x * 12, y * 12, 3)));
        c = mix(c, DEEP, .62 * smoothstep(.4, .02, next - near) + .2 * smoothstep(0, .5, lumps(x * 18, y * 18, 9)));
        c = mix(c, CREAM, .6 * smoothstep(.34, .05, near) * smoothstep(-.3, .3, lumps(x * 30, y * 30, 5)));
        c = mix(c, RUST, .5 * smoothstep(.25, .0, v));
        return [...c, .97] as RGBA;
      },
    });
    bones.push({ name: `Arm${i + 1}A`, parent: 'Root', position: at(joints[1]) }, { name: `Arm${i + 1}B`, parent: `Arm${i + 1}A`, position: at(joints[2]) });
  }

  // The bell: its lining, then the jelly.
  const wave = (t: number, phi: number) => smoothstep(.82, 1, t) * lappet(phi);
  patch(mesh, {
    cols: 40, rows: 9, texels: [160, 90], outward: (p) => p.clone().setY(p.y + .1), skin: (_p, _u, v) => bellSkin(v),
    at: (u, v) => { const phi = TAU * u, r = inR(v) + .015 * wave(v, phi); return new Vector3(Math.sin(phi) * r, inY(v) - .014 * wave(v, phi), Math.cos(phi) * r); },
    paint: (u, v) => {
      const phi = TAU * u, cross = smoothstep(.2, .85, Math.abs(Math.cos(2 * phi)));
      // Cream at the crown in the shape of a clover; gold deepening to the margin, ribbed.
      let c = mix(HONEY, GOLD, smoothstep(.35, .85, v));
      c = mix(c, CREAM, .7 * smoothstep(.36 + .2 * cross, .06, v));
      // Its canals, sixteen fine dark rays from the clover out to the margin, and the shadow of the arms under it.
      c = mix(c, DEEP, .6 * smoothstep(.7, .98, v) + .5 * smoothstep(.72, .98, Math.cos(phi * 16)) * smoothstep(.2, .5, v));
      c = mix(c, RUST, .22 * smoothstep(.1, .3, v) * smoothstep(.75, .5, v) * (.5 + .5 * Math.cos(phi * 8)));
      return [...c, .93 + .05 * smoothstep(.5, .95, v)] as RGBA;
    },
  });
  patch(mesh, {
    cols: 40, rows: 12, texels: [200, 110], outward: (p) => p.clone().setY(p.y + .1), skin: (_p, _u, v) => bellSkin(v),
    at: (u, v) => { const phi = TAU * u, r = outR(v) + .02 * wave(v, phi); return new Vector3(Math.sin(phi) * r, outY(v) - .016 * wave(v, phi), Math.cos(phi) * r); },
    paint: (u, v) => {
      // (thickest, and so whitest, at its shoulder)
      const c = mix(mix(WHITE, JELLY, smoothstep(.55, .85, v)), GOLD, .75 * smoothstep(.84, .97, v) * (.6 + .4 * lappet(TAU * u)));
      return [...c, .3 + .1 * smoothstep(.2, .6, v) + .35 * smoothstep(.86, .99, v)] as RGBA;
    },
  });
  return { mesh, bones };
}
