/**
 * Golden jellyfish (Mastigias papua, as in Palau's Jellyfish Lake): a high, round bell of clear jelly over a golden lining, white in the middle where the light comes through, its
 * margin a deep gold and scalloped, dotted with white; under it a clear waist, and eight thick oral arms crowded into a great golden cauliflower, each
 * ending in a short, pale club. No long tentacles. Shaped and coloured from photographs of them in the lake.
 *
 * Model space: the bell's axis is +Y, its margin at y = 0 and one bell diameter across. Drawn in the order it is built, each part over the last: the
 * arms, then the lining, then the clear jelly round it.
 */
import { Vector3 } from 'three';
import { JELLY_ARMS, jellyArmAngle } from '../../../src/lib/marine-rigs';
import { blendSkins, chainSkin, curve, hex, MeshBuilder, mix, smoothstep, TAU, type RGBA, type Skin } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

const GOLD = hex('#f3a527'), DEEP = hex('#cf6f14'), HONEY = hex('#ffc95a'), CREAM = hex('#fff0cb'), JELLY = hex('#ffe3ad'), WHITE = hex('#fffaf0'), RUST = hex('#a84f12');
const lappet = (phi: number) => Math.abs(Math.sin(phi * 8));
/** The clear jelly outside and the golden lining within, from the crown (t = 0) to the margin (1): how far out and how high. */
const outR = curve([[0, 0], [.12, .13], [.25, .245], [.42, .365], [.6, .45], [.78, .492], [.92, .5], [1, .488]]), outY = curve([[0, .43], [.12, .424], [.25, .398], [.42, .338], [.6, .248], [.78, .142], [.92, .048], [1, -.012]]);
const inR = curve([[0, 0], [.12, .1], [.25, .19], [.42, .29], [.6, .368], [.78, .428], [.92, .468], [1, .484]]), inY = curve([[0, .29], [.12, .284], [.25, .262], [.42, .216], [.6, .154], [.78, .084], [.92, .024], [1, -.014]]);
const bellSkin = (t: number): Skin => blendSkins({ Bell: 1 }, { Rim: 1 }, smoothstep(.35, .95, t));

export function buildGoldenJellyfish() {
  const mesh = new MeshBuilder();
  mesh.clear = true;
  const bones: BoneSpec[] = [{ name: 'Root', parent: null, position: new Vector3() }, { name: 'Bell', parent: 'Root', position: new Vector3() }, { name: 'Rim', parent: 'Root', position: new Vector3() }];
  const onAxis = (p: Vector3) => new Vector3(p.x, 0, p.z);

  // The clear waist between the bell and the arms.
  patch(mesh, {
    cols: 16, rows: 4, texels: [32, 24], outward: onAxis, skin: () => ({ Root: 1 }),
    at: (u, v) => { const r = .15 - .055 * Math.sin(Math.PI * v) - .02 * v; return new Vector3(Math.sin(TAU * u) * r, .19 - .2 * v, Math.cos(TAU * u) * r); },
    paint: (u, v) => [...mix(JELLY, GOLD, .35 + .4 * smoothstep(.4, 1, v) + .2 * lumps(u * 9, v * 4, 2)), .72] as RGBA,
  });

  // The arms: eight, thick and knobbled, the picture of one for all.
  const line = (t: number) => ({ r: .08 + .17 * Math.sin(Math.min(1, t * 1.3) * Math.PI / 2) - .05 * t * t, y: .03 - .43 * t }), girth = curve([[0, .05], [.12, .1], [.35, .142], [.62, .138], [.82, .1], [.95, .05], [1, .02]]), joints = [0, .12, .5];
  let arm: Cell | undefined, club: Cell | undefined;
  for (let i = 0; i < JELLY_ARMS; i++) {
    const phi = jellyArmAngle(i), out = new Vector3(Math.sin(phi), 0, Math.cos(phi)), across = new Vector3(Math.cos(phi), 0, -Math.sin(phi)), at = (t: number) => { const { r, y } = line(t); return out.clone().multiplyScalar(r).setY(y); };
    const skin = (t: number) => chainSkin(t, joints, ['Root', `Arm${i + 1}A`, `Arm${i + 1}B`], 1);
    arm = patch(mesh, {
      cols: 12, rows: 11, texels: arm ?? [90, 110], outward: (p) => p.clone().sub(at(Math.min(1, Math.max(0, (.03 - p.y) / .43)))), skin: (_p, _u, v) => skin(v),
      at: (u, v) => {
        const a = TAU * u, knob = 1 + .2 * Math.sin(a * 4 + v * 9) * Math.sin(v * 17 + 1) + .13 * lumps(Math.cos(a) * 3 + 5, v * 7 + Math.sin(a) * 3, 4), g = girth(v) * knob;
        return at(v).addScaledVector(out, Math.cos(a) * g).addScaledVector(across, Math.sin(a) * g * .8).add(new Vector3(0, .012 * Math.sin(a * 3 + v * 11), 0));
      },
      paint: (u, v) => {
        const x = u * .62, y = v * .45, { near, next } = scattered(x / .042, y / .042, 7, .9);
        let c = mix(GOLD, HONEY, smoothstep(-.3, .4, mottle(x * 12, y * 12, 3)));
        c = mix(c, DEEP, .5 * smoothstep(.45, .02, next - near) + .2 * smoothstep(0, .5, lumps(x * 18, y * 18, 9)));
        c = mix(c, CREAM, .75 * smoothstep(.3, .05, near) * smoothstep(-.2, .3, lumps(x * 30, y * 30, 5)));
        c = mix(c, RUST, .5 * smoothstep(.25, .0, v));
        return [...lay(c, WHITE, (scattered(x / .06, y / .06, 15, .9).near < .1 ? .1 : -1), .05, .9), .97] as RGBA;
      },
    });
    const tip = at(.95), down = at(1).sub(at(.9)).normalize().add(new Vector3(0, -.35, 0)).normalize();
    club = patch(mesh, {
      cols: 7, rows: 6, texels: club ?? [12, 40], outward: (p) => p.clone().sub(tip.clone().addScaledVector(down, down.dot(p.clone().sub(tip)))), skin: () => skin(1),
      at: (u, v) => { const r = v >= 1 ? .001 : .01 + .014 * Math.sin(Math.PI * Math.min(1, .15 + v * .85)) ** 1.4; return tip.clone().addScaledVector(down, .13 * v).addScaledVector(across, Math.cos(TAU * u) * r).addScaledVector(out, Math.sin(TAU * u) * r); },
      paint: (_u, v) => [...mix(GOLD, WHITE, smoothstep(.05, .5, v)), .85] as RGBA,
    });
    bones.push({ name: `Arm${i + 1}A`, parent: 'Root', position: at(joints[1]) }, { name: `Arm${i + 1}B`, parent: `Arm${i + 1}A`, position: at(joints[2]) });
  }

  // The bell: its lining, then the jelly.
  const wave = (t: number, phi: number) => smoothstep(.82, 1, t) * lappet(phi);
  patch(mesh, {
    cols: 40, rows: 9, texels: [160, 90], outward: (p) => p.clone().setY(p.y + .1), skin: (_p, _u, v) => bellSkin(v),
    at: (u, v) => { const phi = TAU * u, r = inR(v) + .008 * wave(v, phi); return new Vector3(Math.sin(phi) * r, inY(v) - .014 * wave(v, phi), Math.cos(phi) * r); },
    paint: (u, v) => {
      const phi = TAU * u, cross = smoothstep(.2, .85, Math.abs(Math.cos(2 * phi)));
      // White at the crown in the shape of a clover; gold deepening to the margin, ribbed.
      let c = mix(HONEY, GOLD, smoothstep(.3, .75, v));
      c = mix(c, WHITE, .95 * smoothstep(.3 + .18 * cross, .08, v));
      c = mix(c, DEEP, .55 * smoothstep(.72, .98, v) + .25 * smoothstep(.55, .95, Math.cos(phi * 16)) * smoothstep(.3, .6, v));
      return [...c, .8 + .14 * smoothstep(.5, .95, v)] as RGBA;
    },
  });
  patch(mesh, {
    cols: 40, rows: 12, texels: [200, 110], outward: (p) => p.clone().setY(p.y + .1), skin: (_p, _u, v) => bellSkin(v),
    at: (u, v) => { const phi = TAU * u, r = outR(v) + .012 * wave(v, phi); return new Vector3(Math.sin(phi) * r, outY(v) - .016 * wave(v, phi), Math.cos(phi) * r); },
    paint: (u, v) => {
      const phi = TAU * u, { near, own } = scattered(phi * outR(v) / .085, v * 8.5, 6, .9), dot = smoothstep(.05, -.05, near - .1 - .12 * own) * smoothstep(.3, .45, v);
      let c = mix(JELLY, WHITE, .5 * smoothstep(.45, .1, v));
      c = mix(c, GOLD, .75 * smoothstep(.84, .97, v) * (.6 + .4 * lappet(phi)));
      return [...mix(c, WHITE, dot), Math.min(.95, .26 + .1 * smoothstep(.6, 0, v) + .5 * smoothstep(.86, .99, v) + .75 * dot)] as RGBA;
    },
  });
  return { mesh, bones };
}
