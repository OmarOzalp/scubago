/**
 * Chambered nautilus (Nautilus pompilius): a smooth, cream-white shell coiled in one swelling spiral, with red-brown stripes like flames raying out from the dark
 * pit in its middle over the back of the coil and dying out toward the mouth. Out of the mouth comes the animal: a leathery brown hood, freckled with
 * cream, lying up against the coil; under it a big, flat, pale eye with nothing but a pinhole and a slit for a pupil; and a sheaf of pale, folded sheaths with dozens
 * of thin yellow tentacles standing out of them. It swims backwards, shell first. Traced from a photograph of a living one from its side (a Palau nautilus, its
 * twin in shape) and from shells of its own kind for the stripes.
 *
 * Model space: the way it goes is +Z, so the shell's back is ahead and the tentacles trail toward -Z. The jellyfish rig's eight arms carry the tentacles.
 */
import { Vector3 } from 'three';
import { JELLY_ARMS, jellyArmAngle } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, curve, hex, MeshBuilder, mix, smoothstep, TAU, type RGB, type Skin } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

const SHELL = hex('#fbf3e6'), PEARL = hex('#efe6d8'), FLAME = hex('#a23c1c'), EMBER = hex('#6f2412'), PIT = hex('#24110d');
const HOOD = hex('#8a5524'), UMBER = hex('#4e2d14'), FRECKLE = hex('#fbeccb'), SHEATH = hex('#ece4d2'), SHADE = hex('#a9a296'), FOLD = hex('#5b4a3c'), CIRRUS = hex('#ecc964'), CIRRUS_TIP = hex('#b98a35'), EYE = hex('#ddd6c0'), DARK = hex('#15100d');

/** Read off the photograph (x across it and y down, in shares of its width), as places on the model. */
const S = 1 / .905, z = (x: number) => (x - .4925) * S, y = (at: number) => (.41 - at) * S;
/** The middle of the coil, and the shell's outer edge round it: how far out at each angle (degrees, from straight ahead up over the top). */
const PIT_AT = { z: z(.595), y: y(.245) };
const edge = curve([[-111, .497], [-90, .475], [-77, .467], [-48, .425], [-21, .375], [3, .305], [17, .267], [34, .223], [55, .183], [88, .157], [118, .15], [160, .14]]);

export function buildChamberedNautilus() {
  const mesh = new MeshBuilder();
  const bones: BoneSpec[] = [
    { name: 'Root', parent: null, position: new Vector3(0, .02, .04) }, { name: 'Bell', parent: 'Root', position: new Vector3(0, .08, .12) }, { name: 'Rim', parent: 'Root', position: new Vector3(0, 0, z(.42)) },
  ];

  // --- The shell ---
  const START = 160, MOST = 165 * Math.PI / 180;
  /** `t` 0 where the coil begins under the hood to 1 at its mouth; `f` round its section, 0 along its outer edge to `MOST` down in the pit. */
  const turn = (t: number, f: number) => START + (-111 - 21 * smoothstep(.15, .75, Math.abs(f) / MOST) - START) * t;
  patch(mesh, {
    cols: 22, rows: 27, mirrored: true, texels: [130, 330],
    at: (u, t) => {
      const f = (2 * u - 1) * MOST, degrees = turn(t, f), a = degrees * Math.PI / 180, r = edge(degrees) * S, out = r * (.5 + .5 * Math.cos(f)), wide = r * (.335 - .035 * smoothstep(60, -100, degrees));
      return new Vector3(Math.sign(f) * wide * Math.abs(Math.sin(f)) ** .82, PIT_AT.y + Math.sin(a) * out, PIT_AT.z + Math.cos(a) * out);
    },
    paint: (u, t) => {
      const f = Math.abs(2 * u - 1) * MOST, degrees = turn(t, f), deep = f / MOST;
      let c = mix(SHELL, PEARL, .55 * smoothstep(.1, .7, lumps(degrees * .45, deep * 3, 2)) + .2 * smoothstep(-.3, .5, mottle(degrees * .05, deep * 4, 3)));
      // The stripes sweep back as they leave the pit, fork and waver, and die out toward the mouth: last of all close round the pit.
      const run = degrees / 13.5 + .72 * (1 - Math.cos(deep * 2.5)) + .32 * lumps(degrees * .06, deep * 7, 5), beat = Math.abs(run - Math.floor(run) - .5) * 2, n = Math.floor(run);
      const last = -52 + 7 * Math.sin(n * 2.1) - 28 * smoothstep(.2, .65, deep), wide = .5 + .12 * lumps(deep * 6, n * 3.3, 7) - 1.05 * smoothstep(last + 10, last - 6, degrees);
      c = lay(c, FLAME, wide - beat, .09, .97);
      c = lay(c, EMBER, wide - .26 - beat, .16, .55);
      // Brown, then black, down in the pit.
      c = mix(c, FLAME, .6 * smoothstep(.72, .86, deep) * smoothstep(-130, -40, degrees));
      c = mix(c, PIT, .95 * smoothstep(.85, .93, deep));
      return mix(c, PIT, .8 * smoothstep(.985, .997, t) * smoothstep(.5, .1, deep));
    },
    skin: () => ({ Bell: 1 }), outward: (p) => p.clone().sub(new Vector3(0, PIT_AT.y - .12, PIT_AT.z - .02)),
  });

  // (its pit has a floor)
  patch(mesh, { cols: 10, rows: 1, texels: [4, 4], at: (u, v) => new Vector3(0, PIT_AT.y + Math.sin(TAU * u) * .045 * v, PIT_AT.z + Math.cos(TAU * u) * .045 * v), paint: () => PIT, skin: () => ({ Bell: 1 }), outward: () => new Vector3(1, 0, 0) });

  // --- The tentacles' eight bones, the upper ones above the middle of the sheaf ---
  const at = (x: number, d: number, side: number) => new Vector3(side, y(d), z(x));
  const places = Array.from({ length: JELLY_ARMS }, (_, i) => { const phi = jellyArmAngle(i), up = -Math.cos(phi), side = Math.sin(phi); return { up, side, name: `Arm${i + 1}` }; });
  for (const { up, side, name } of places) {
    bones.push({ name: `${name}A`, parent: 'Rim', position: at(.34, .46 - .14 * up, .07 * side) }, { name: `${name}B`, parent: `${name}A`, position: at(.2, .44 - .07 * up, .04 * side) });
  }
  /** Weights of a place `up` (-1 to 1) and to the `side` (-1 to 1) in the sheaf, `far` out along it. */
  const sheaf = (up: number, side: number, far: number): Skin => {
    const near = places.map((p) => ({ p, w: Math.max(0, .35 + p.up * up + p.side * side) ** 3 })).sort((a, b) => b.w - a.w).slice(0, 2), all = near[0].w + near[1].w, out = smoothstep(.45, .9, far), skin: Skin = {};
    for (const { p, w } of near) { skin[`${p.name}A`] = w / all * (1 - out); skin[`${p.name}B`] = w / all * out; }
    return blendSkins({ Rim: 1 }, skin, smoothstep(.12, .5, far));
  };

  // --- The head: a sheaf of folded sheaths filling the shell's mouth, drawn together in front ---
  const middle = curve([[0, .39], [.14, .435], [.32, .468], [.54, .458], [.77, .437], [1, .42]]), high = curve([[0, .13], [.14, .182], [.32, .214], [.5, .198], [.72, .142], [.88, .08], [.97, .038], [1, .004]]), broad = curve([[0, .085], [.14, .112], [.32, .122], [.5, .116], [.72, .086], [.88, .052], [.97, .027], [1, .004]]);
  const along = (v: number) => .605 + (.105 - .605) * v;
  const folds = (a: number, v: number) => Math.cos(a * 11 + .8 * Math.sin(v * 6) + 1.3 * lumps(v * 4, a * 1.7, 11));
  patch(mesh, {
    cols: 36, rows: 13, mirrored: true, texels: [200, 130],
    at: (u, v) => { const a = TAU * u - Math.PI, plump = 1 + .045 * folds(Math.abs(a), v) * smoothstep(2.7, 2.1, Math.abs(a)) * smoothstep(.1, .3, v); return at(along(v), middle(v) - Math.cos(a) * high(v) * plump, Math.sin(a) * broad(v) * plump * S); },
    paint: (u, v) => {
      const a = Math.abs(TAU * u - Math.PI), fold = folds(a, v), smooth = smoothstep(2.1, 2.7, a);
      let c = mix(mix(SHEATH, SHADE, .7 * smoothstep(.5, -.55, fold)), SHEATH, smooth);
      c = mix(c, FOLD, .85 * smoothstep(-.6, -.95, fold) * (1 - smooth));
      // Brown freckled patches along the tops of the upper sheaths.
      c = lay(c, HOOD, Math.min(fold - .2, lumps(v * 15, a * 9, 14) - .12, 1.35 - a), .3, .6 * smoothstep(.3, .5, v));
      return mix(c, SHADE, .35 * smooth * smoothstep(-.2, .5, mottle(v * 5, a * 2, 15)));
    },
    skin: (_p, u, v) => { const a = TAU * u - Math.PI; return sheaf(Math.cos(a), Math.sin(a), v); }, outward: (p) => p.clone().sub(new Vector3(0, y(.45), clamp(p.z, z(.2), 9))),
  });

  // --- The thin tentacles standing out of the sheaths ---
  const thread = mesh.sheet.cell(0, 0, (_u, v) => mix(CIRRUS, CIRRUS_TIP, .8 * smoothstep(.5, 1, v)), [4, 60]);
  for (let i = 0; i < 26; i++) {
    const a = (i * 2.39996) % TAU, ring = i < 8 ? .3 : i < 17 ? .62 : .92, up = Math.cos(a), side = Math.sin(a), v = .97 - ring * .42, jitter = Math.sin(i * 7.7);
    if (up < -.72 && ring > .5) continue;
    const from = at(along(v), middle(v) - up * high(v) * .82, side * broad(v) * .84 * S), long = .1 + .06 * (.5 + .5 * jitter) + .03 * ring;
    const way = new Vector3(side * .42 * ring + .1 * jitter, up * .34 * ring - .1 + .12 * Math.sin(i * 3.1), -1).normalize(), droop = -.05 - .05 * Math.sin(i * 5.3), across = new Vector3(1, 0, 0), over = across.clone().cross(way).normalize();
    mesh.begin();
    const rings = [0, .4, .75, 1].map((t, k) => {
      const c = from.clone().addScaledVector(way, long * t).add(new Vector3(0, droop * t * t, 0)), w = [.0072, .006, .0046, 0][k], skin = sheaf(up, side, Math.min(1, v + t * .35));
      return Array.from({ length: k === 3 ? 1 : 4 }, (_, j) => mesh.vertex(c.clone().addScaledVector(across, Math.cos(TAU * j / 4) * w).addScaledVector(over, Math.sin(TAU * j / 4) * w), [1, 1, 1], skin, undefined, [thread, .5, t]));
    });
    for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) { const next = (j + 1) % 4; if (k === 2) mesh.tri(rings[2][j], rings[2][next], rings[3][0]); else mesh.quad(rings[k][j], rings[k][next], rings[k + 1][next], rings[k + 1][j]); }
    mesh.end({ closed: false, outward: (id) => mesh.point(id).sub(from) });
  }

  // --- The hood: a leathery shield from the coil down over the head to a blunt point in front ---
  const ridge = [curve([[0, .5], [.3, .425], [.6, .365], [.85, .318], [1, .295]]), curve([[0, .135], [.3, .173], [.6, .21], [.85, .245], [1, .275]])];
  const hem = [curve([[0, .59], [.3, .515], [.6, .425], [.85, .335], [1, .297]]), curve([[0, .236], [.3, .258], [.6, .258], [.85, .264], [1, .28]])], half = curve([[0, .062], [.12, .092], [.3, .12], [.6, .12], [.85, .082], [.96, .04], [1, .006]]);
  patch(mesh, {
    cols: 16, rows: 10, mirrored: true, texels: [120, 120],
    at: (u, v) => { const a = (u - .5) * Math.PI, lift = Math.cos(a) ** .75; return at(hem[0](v) + (ridge[0](v) - hem[0](v)) * lift, hem[1](v) + (ridge[1](v) - hem[1](v)) * lift, Math.sin(a) * half(v) * S * (1.04 + .02 * lumps(v * 9, a * 4, 21))); },
    paint: (u, v) => {
      const x = Math.abs(u - .5) * .42, down = v * .33, { near, own } = scattered(x / .02, down / .017, 22, .9);
      let c = mix(HOOD, UMBER, .7 * smoothstep(-.2, .4, mottle(x * 22, down * 22, 23)));
      c = lay(c, FRECKLE, .2 + .2 * own - near, .09, .95);
      return lay(c, SHEATH, .017 - (.5 - Math.abs(u - .5)) * .42, .004);
    },
    skin: () => ({ Rim: 1 }), outward: (p) => p.clone().sub(new Vector3(0, y(.36), p.z + .05)),
  });

  // --- The eyes: broad, flat and pale, a pinhole in the middle and a slit down from it ---
  let eye: Cell | undefined;
  for (const side of [1, -1]) {
    const c = at(.482, .29, side * .108 * S), out = new Vector3(side, .1, -.16).normalize();
    // (on a short stalk)
    patch(mesh, {
      cols: 12, rows: 2, texels: [8, 8], at: (u, v) => { const a = TAU * u, r = .068 - .008 * v; return c.clone().addScaledVector(out, .03 * v - .012).add(new Vector3(0, Math.cos(a) * r, Math.sin(a) * r)); },
      paint: () => SHADE, skin: () => ({ Rim: 1 }), outward: (p) => p.clone().sub(c),
    });
    eye = domeEye(mesh, {
      center: c.clone().addScaledVector(out, .012), out, radius: .068, height: .32, skin: { Rim: 1 }, cell: eye, texels: 72, round: 16,
      paint: (px, py, r): RGB => {
        let color = mix(EYE, SHADE, .45 * smoothstep(-.2, .5, mottle(px * 2, py * 2, 25)) + .4 * smoothstep(.72, .98, r));
        color = lay(color, FOLD, .035 - Math.abs(r - .8), .05, .5);
        color = lay(color, DARK, .035 - Math.max(Math.abs(px), py > 0 ? py * 9 : (-py - .62) * .4), .035, .95);
        return lay(color, DARK, .12 - Math.hypot(px, py - .02), .04);
      },
    });
  }
  return { mesh, bones };
}
