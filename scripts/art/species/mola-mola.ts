/**
 * Ocean sunfish (Mola mola): a great, flat, oval disc that seems all head. A blunt snout with a tiny, always open mouth, a round eye, a small gill hole with a little round pectoral
 * flapping behind it; two tall, narrow fins far back, one up and one down, and in place of a tail the clavus, a wavy-edged rudder across the
 * whole rear. Leathery silver grey, dusky violet along the back, pale beneath, clouded with paler spots; the fins darker, streaked.
 * Traced from a photograph of its side. A stiff body on `Root`; the dorsal and anal fins in two bones each, the clavus in three.
 */
import { Vector3 } from 'three';
import { blendSkins, chainSkin, clamp, fin, hex, MeshBuilder, mix, path, smoothstep, TAU, type RGB } from './kit';
import { area, lay, lumps, mottle, rays, scattered, stroke } from './draw';
import { blunt } from './fish';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

const BACK = hex('#59607c'), FLANK = hex('#a3b3bb'), SILVER = hex('#cfdadc'), BELLY = hex('#eef2ee'), SPOT = hex('#f2f5f3'), FIN = hex('#515a68'), STREAK = hex('#9aa8b0'), DARK = hex('#23272f'), LIP = hex('#8d979c');
const NOSE = .5, END = .855, z = (s: number) => NOSE - s;
const back = blunt([[0, .006], [.015, .05], [.05, .108], [.11, .172], [.2, .232], [.32, .276], [.46, .299], [.6, .304], [.72, .292], [.8, .274], [.855, .252]]);
const belly = blunt([[0, -.006], [.015, -.056], [.05, -.116], [.11, -.18], [.2, -.242], [.32, -.288], [.46, -.312], [.6, -.314], [.72, -.3], [.8, -.282], [.855, -.262]]);
const thick = blunt([[0, .014], [.015, .046], [.05, .066], [.12, .085], [.24, .094], [.4, .09], [.55, .078], [.7, .06], [.8, .042], [.855, .028]]);
const gill = area([[.345, .012], [.362, .024], [.372, .004], [.364, -.018], [.346, -.012]]);
const wrinkles = [stroke([[.06, .0], [.09, .02], [.12, .015]], .0016), stroke([[.05, -.03], [.085, -.045], [.12, -.04]], .0016), stroke([[.085, .11], [.12, .125], [.155, .118]], .0018)];

export function buildMolaMola() {
  const mesh = new MeshBuilder(), bones: BoneSpec[] = [{ name: 'Root', parent: null, position: new Vector3(0, 0, 0) }], still = { Root: 1 };

  // --- The body: flat flanks, rounded edges ---
  patch(mesh, {
    cols: 26, rows: 24, mirrored: true, texels: [150, 400], outward: (p) => p.clone().sub(new Vector3(0, p.y * .6, p.z - .02 * Math.sign(p.z - .1))),
    spread: (v) => v ** 1.35,
    at: (u, v) => {
      const a = TAU * u - Math.PI, s = v * END, c = Math.cos(a), k = Math.sin(a), m = (back(s) + belly(s)) / 2;
      return new Vector3(thick(s) * Math.sign(k) * Math.abs(k) ** .72, c > 0 ? m + (back(s) - m) * c ** .9 : m - (m - belly(s)) * Math.abs(c) ** .9, z(s));
    },
    paint: (_u, v, p) => {
      const x = v * END, y = p.y, up = (y - belly(x)) / Math.max(.01, back(x) - belly(x)), cloud = mottle(x * 6, y * 6, 3);
      let c = mix(BELLY, SILVER, smoothstep(.08, .36, up + .1 * cloud));
      c = mix(c, FLANK, smoothstep(.34, .62, up + .14 * cloud));
      c = mix(c, BACK, smoothstep(.66, .9, up + .12 * cloud + .06 * smoothstep(.2, 0, x)));
      // Pale spots over the back and toward the rear, run together in places.
      const { near, own } = scattered(x / .055 + .4 * lumps(x * 9, y * 9, 2), y / .055, 8, .85);
      c = lay(c, SPOT, .2 + .16 * own - near - .32 * smoothstep(.62, .4, up) * smoothstep(.75, .5, x) - .5 * smoothstep(.9, .97, up) - .3 * smoothstep(.3, .1, x), .07, .7);
      // The seam before the clavus, the wrinkles of the face, the pale rings of the eye and the gill hole.
      c = lay(c, SILVER, .006 - Math.abs(x - .8 - .012 * Math.sin(y * 26)), .006, .65);
      c = lay(c, BACK, .003 - Math.abs(x - .813 - .012 * Math.sin(y * 26)), .004, .6);
      for (const line of wrinkles) c = lay(c, BACK, line(x, y), .002, .45);
      c = mix(c, SILVER, .5 * smoothstep(.075, .04, Math.hypot(x - .125, y - .058)));
      c = lay(c, STREAK, gill(x, y) + .008, .004, .7);
      return lay(c, DARK, gill(x, y), .003);
    },
    skin: () => still,
  });
  patch(mesh, { cols: 12, rows: 1, texels: [4, 4], paint: () => FIN, skin: () => still, outward: () => new Vector3(0, 0, -1), at: (u, v) => { const a = TAU * u; return new Vector3(Math.sin(a) * thick(END) * (1 - v), (back(END) + belly(END)) / 2 + Math.cos(a) * (back(END) - belly(END)) / 2 * (1 - v), z(END) - .002); } });

  // --- The mouth: a small ring of lips round a beak ---
  patch(mesh, {
    cols: 12, rows: 5, mirrored: true, texels: [20, 24], outward: (p) => p.clone().sub(new Vector3(0, -.004, NOSE - .02)), skin: () => still,
    at: (u, v) => { const a = TAU * u, r = v < .6 ? .036 - .01 * v : .03 - .026 * ((v - .6) / .4) ** .7, out = v < .6 ? -.03 + .045 * v / .6 : .015 - .014 * (v - .6) / .4; return new Vector3(Math.sin(a) * r * .8, -.004 + Math.cos(a) * r, NOSE + out); },
    paint: (_u, v) => (v < .62 ? mix(SILVER, LIP, smoothstep(.2, .55, v)) : v < .8 ? SPOT : DARK),
  });

  // --- Eyes ---
  let eye: Cell | undefined;
  for (const side of [1, -1]) eye = domeEye(mesh, {
    center: new Vector3(side * (thick(.125) * .955), .058, z(.125)), out: new Vector3(side, .1, .16), radius: .027, height: .45, skin: still, cell: eye, texels: 48,
    paint: (x, y, r) => lay(lay(lay(lay(BACK, SILVER, .94 - r, .05), mix(DARK, BACK, .55), .78 - r, .05), hex('#07080a'), .52 - r, .05), SPOT, .15 - Math.hypot(x - .24, y - .3), .05),
  });

  // --- The tall fins ---
  for (const sign of [1, -1]) {
    const [first, second] = sign > 0 ? ['Dorsal1', 'Dorsal2'] : ['Anal1', 'Anal2'], edge = sign > 0 ? back : belly, line = (points: readonly (readonly [number, number])[]) => path(points.map(([s, y]) => [0, y * sign, z(s)] as const));
    const front = line([[.535, .26], [.565, .34], [.61, .45], [.665, .56], [.725, .655], [.78, .7]]), trail = line([[.775, .24], [.76, .33], [.755, .43], [.765, .54], [.785, .64], [.78, .7]]);
    fin(mesh, {
      stations: 12, chordPoints: 7, le: front, te: trail, thickness: (v) => .04 * (1 - .75 * v), side: new Vector3(1, 0, 0),
      color: (_p, v, u) => { let c = mix(mix(FIN, BACK, .4), FLANK, .55 * smoothstep(.35, 0, v)); c = mix(c, STREAK, .55 * rays(u, 9, .22) * smoothstep(.1, .3, u)); return mix(c, DARK, .45 * smoothstep(.75, 1, v) + .3 * smoothstep(.12, .0, u)); },
      skin: (_p, v) => blendSkins(still, chainSkin(v, [0, .45], [first, second], 1), smoothstep(.02, .16, v)),
    });
    bones.push({ name: first, parent: 'Root', position: new Vector3(0, edge(.655) * .95, z(.655)) }, { name: second, parent: first, position: new Vector3(0, sign * .49, z(.7)) });
  }

  // --- The clavus: the wavy rudder across the rear ---
  const rear = (t: number) => new Vector3(0, .236 - .482 * t, z(END - .02)), reach = (t: number) => .02 + .15 * Math.sin(Math.PI * clamp(t)) ** .62 + .011 * Math.cos(t * TAU * 4) * smoothstep(0, .15, t) * smoothstep(1, .85, t);
  patch(mesh, {
    cols: 30, rows: 4, texels: [200, 56], outward: () => new Vector3(1, 0, 0),
    at: (t, v) => { const p = rear(t), way = new Vector3(0, .55 * (.5 - t), -1).normalize(); return p.addScaledVector(way, v * reach(t)); },
    paint: (t, v) => { let c: RGB = mix(FLANK, FIN, smoothstep(.0, .55, v) * .8); c = mix(c, STREAK, .5 * rays(t, 17, .3)); const { near } = scattered(t * 9, v * 3, 4, .8); c = lay(c, SPOT, .3 - near, .1, .5 * smoothstep(.8, .5, v)); return mix(c, SILVER, .75 * smoothstep(.86, .97, v)); },
    skin: (_p, t, v) => blendSkins(still, chainSkin(t, [0, .33, .66], ['Clavus1', 'Clavus2', 'Clavus3'], 1), smoothstep(0, .4, v)),
  });
  [.18, .5, .82].forEach((t, i) => bones.push({ name: `Clavus${i + 1}`, parent: 'Root', position: rear(t) }));

  // --- The little round pectorals, behind the gill holes ---
  let paddle: Cell | undefined;
  for (const side of [1, -1]) {
    const name = side > 0 ? 'PectoralL' : 'PectoralR', root = new Vector3(side * thick(.385) * .97, .006, z(.375));
    paddle = patch(mesh, {
      cols: 10, rows: 3, texels: paddle ?? [40, 34], outward: () => new Vector3(side, 0, 0),
      at: (t, v) => { const a = -1.25 + 2.6 * t, r = .014 + .085 * v; return root.clone().add(new Vector3(side * (.012 + .05 * v), Math.sin(a) * r + .012 * v, -Math.cos(a) * r * .95)); },
      paint: (t, v) => mix(mix(FIN, STREAK, .55 * rays(t, 9, .3)), SILVER, .6 * smoothstep(.8, 1, v)), skin: (_p, _t, v) => blendSkins(still, { [name]: 1 }, smoothstep(0, .3, v)),
    });
    bones.push({ name, parent: 'Root', position: root });
  }
  return { mesh, bones };
}
