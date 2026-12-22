import { GREENS, packIsland, planter, scatter, SEA, shoreOf, stone, terrain } from './island';
import { clamp, fbm, hex, lerp, Mesh, noise, random, ridges, smooth, unit, type Rgba, type V3 } from './kit';
import { box, pole, vary } from './built';

/**
 * The Volcanic Pinnacle: a young cone of black basalt and rust-red cinder standing steeply out of clear water, like Bartolomé or Fernandina.
 * Its crater holds a lake of lava that spills down a gully to the sea; older flows lie black and ropy beside it, the south side is greening
 * over with tree cactus and palo santo, columns of basalt step down into the water on the east, and two coves hold black sand.
 */
const shore = shoreOf('volcanic'), { inside } = shore, BOX = [-2.35, -1.85, 2.05, 1.85] as const;
/** The cone: its summit, the crater's rim and floor, as the scene's lava and steam have them (volcanic-coast.tsx CONE). */
export const CONE = { x: -.06, z: .02, rim: .21, height: 1.15, crater: .15, reach: (angle: number) => 1.12 + .3 * Math.cos(angle) ** 2 };
const COVES = [{ angle: 1.35, width: .38 }, { angle: -2.2, width: .32 }];
/** The living flow's way down from the lip, winding a little: its direction at a distance from the summit. */
const flowAngle = (r: number) => .72 + .16 * Math.sin(r * 5.2) - .1 * r;
const OLD = [{ angle: 2.75, width: .13 }, { angle: -1.2, width: .1 }, { angle: -.25, width: .09 }];
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const polar = (x: number, z: number) => ({ r: Math.hypot(x - CONE.x, z - CONE.z), a: Math.atan2(z - CONE.z, x - CONE.x) });
/** How much of a cove (black sand) a place is: a rounded bite out of the rock, wide at the water and narrowing inland, its edges wandering. */
function cove(x: number, z: number) {
  const { a } = polar(x, z), d = inside(x, z), wander = .34 * (fbm(x * 2.7 + 11, z * 2.7, 0, 3) - .5) + .1 * (noise(x * 9, z * 9 + 5) - .5);
  return Math.max(...COVES.map((c) => { const wide = c.width * 1.12 * Math.sqrt(clamp(1 - (Math.max(0, d) / .5) ** 2, .02)); return smooth(wide + .07, wide - .11, turn(a, c.angle) + wander); }));
}
const river = (a: number, r: number) => smooth(.085, .03, turn(a, flowAngle(r)) * r) * smooth(CONE.rim * .8, CONE.rim, r);
const oldFlow = (a: number, r: number) => Math.max(...OLD.map((f) => smooth(f.width * (1 + r * .7), f.width * .4, turn(a, f.angle + .1 * Math.sin(r * 6)))));
function coneAt(x: number, z: number) {
  const { r, a } = polar(x, z), lip = .035 * (noise(a * 3 + 9, 2) - .4);
  if (r < CONE.rim) return CONE.height + lip * smooth(.3, 1, r / CONE.rim) - CONE.crater * smooth(1, .55, r / CONE.rim);
  const t = clamp((CONE.reach(a) - r) / (CONE.reach(a) - CONE.rim)), gully = Math.abs(Math.sin(a * 9 + 1.6 * noise(a * 2.2 + 4, r * 2.4))) ** .7 * .6 + .4 * ridges(a * 5 + 2, r * 1.6 + 3, 0, 3);
  return (CONE.height + lip * t) * t ** 1.5 * (1 - .26 * (1 - gully) * smooth(1, .8, t) * smooth(0, .25, t)) + .03 * oldFlow(a, r) * smooth(1, .9, t) - .05 * river(a, r);
}
export function height(x: number, z: number) {
  const d = inside(x, z), c = cove(x, z) * (1 - smooth(.15, .6, d)), e = d + .08 * (ridges(x * 2.6, z * 2.6, 0, 3) - .6);
  const rock = SEA - .05 + Math.min(0, e) * 1.6 + .17 * smooth(-.02, .09, e) + coneAt(x, z) * smooth(0, .4, d) + .035 * (ridges(x * 4 + 7, z * 4) - .5) * smooth(0, .2, d);
  const sand = SEA + .03 + (d < 0 ? d * .5 : .1 * smooth(0, .4, d) + d * .12);
  return lerp(rock, sand, c);
}

export function volcanic() {
  const rand = random(808), ground = terrain(BOX, .046, height, (x, _y, z, slope): Rgba => {
    const { a, r } = polar(x, z), d = inside(x, z), c = cove(x, z) * (1 - smooth(.2, .5, d)), old = oldFlow(a, r), south = smooth(-.2, .9, Math.sin(a) + .5 * Math.cos(a - .9));
    const green = south * smooth(.12, .3, d) * smooth(.62, .3, coneAt(x, z)) * smooth(.38, .58, fbm(x * 2.4 + 3, z * 2.4)) * (1 - old) * (1 - smooth(.5, .7, slope)) * (1 - river(a, r));
    const cinder = smooth(.22, .62, coneAt(x, z) + .42 * (fbm(x * 3, z * 3) - .5)) * (1 - old) * (1 - smooth(.02, .3, river(a, r)));
    return [green * (1 - c), (1 - c) * (1 - green * .9) * (1 - cinder * .85), cinder * (1 - c), clamp(smooth(-.17, -.07, d))];
  });
  for (const p of scatter(BOX, 3000, 6, () => .15, (x, z) => { const d = inside(x, z); return d > -.1 && d < .06 && cove(x, z) < .4; })) stone(ground, height, rand, p.x, p.z, rand.between(.06, .16), .85, .3, SEA - .02);
  for (const p of scatter(BOX, 400, 7, () => .3, (x, z) => { const { r } = polar(x, z); return r > .5 && inside(x, z) > .15; }).slice(0, 26)) stone(ground, height, rand, p.x, p.z, rand.between(.04, .1), .8, .4);
  // Basalt columns stepping down off the east point, and the pinnacle standing off the west.
  const built = new Mesh(), BASALT = hex('#4B4448');
  const column = (x: number, z: number, r: number, top: number, k: number) => {
    const at = (i: number, y: number, q = r): V3 => [x + Math.cos(i * 1.0472 + .3) * q, y, z + Math.sin(i * 1.0472 + .3) * q], c = vary(BASALT, k);
    for (let i = 0; i < 6; i++) built.face([at(i, SEA - .3), at(i + 1, SEA - .3), at(i + 1, top), at(i, top)], vary(c, .8), unit([Math.cos(i * 1.0472 + .82), 0, Math.sin(i * 1.0472 + .82)]));
    built.face(Array.from({ length: 6 }, (_, i) => at(5 - i, top + .002)), vary(c, 1.25), [0, 1, 0]);
  };
  for (let j = -5; j <= 5; j++) for (let i = 0; i < 13; i++) {
    const r = .031, x = 1.42 + i * r * 1.5, z = .1 + j * r * 1.732 + (i % 2) * r * .866, far = i / 13 + .035 * Math.abs(j) ** 1.3 + .16 * (rand() - .5);
    if (far > 1 || inside(x, z) > .22) continue;
    column(x, z, r * .97, SEA + .15 * (1 - far) ** 1.3 + .02 * rand() - .012, rand.between(.8, 1.15));
  }
  stone(ground, height, rand, -2.06, .42, .36, 1.75, .12, SEA - .08); stone(ground, height, rand, -1.92, .62, .2, 1.1, .15, SEA - .06); stone(ground, height, rand, -2.16, .25, .15, .9, .15, SEA - .05);

  const { plants, put } = planter(height, rand), low = (x: number, z: number) => { const { a, r } = polar(x, z); return inside(x, z) > .14 && coneAt(x, z) < .5 && river(a, r) < .02 && oldFlow(a, r) < .3 && cove(x, z) < .5; };
  const green = (x: number, z: number) => { const { a } = polar(x, z); return smooth(-.2, .9, Math.sin(a) + .5 * Math.cos(a - .9)) * smooth(.36, .56, fbm(x * 2.4 + 3, z * 2.4)); };
  const cacti = scatter(BOX, 3000, 17, () => .2, (x, z) => low(x, z) && green(x, z) > .25).slice(0, 24);
  cacti.forEach((p) => put('cactusA', p.x, p.z, rand.between(.13, .22), ['#7FA83F', '#93B548', '#6B983C']));
  const taken = cacti.map((p) => ({ ...p, r: .1 })), ghosts = scatter(BOX, 3000, 18, () => .15, (x, z) => low(x, z) && green(x, z) < .5 && fbm(x * 1.6 + 30, z * 1.6) > .5, taken).slice(0, 34);
  ghosts.forEach((p) => put('bareA', p.x, p.z, rand.between(.13, .22), ['#B9B2A6']));
  scatter(BOX, 4000, 19, () => .1, (x, z) => low(x, z) && green(x, z) > .3, [...taken, ...ghosts.map((p) => ({ ...p, r: .05 }))]).slice(0, 80).forEach((p) => put(rand() < .35 ? 'shrubA' : 'tuftA', p.x, p.z, rand.between(.055, .11), rand() < .5 ? GREENS.scrub : GREENS.grass));
  // A survey mast on the south shoulder: a pole with a box and a little solar panel, listening to the mountain.
  const mx = .52, mz = 1.02, my = height(mx, mz);
  pole(built, [mx, my - .02, mz], [mx, my + .15, mz], .0045, hex('#C9CCC9'), 6); box(built, [mx, my + .06, mz + .012], [.034, .04, .02], hex('#E9E5DA')); box(built, [mx + .012, my + .125, mz + .02], [.055, .004, .04], hex('#28486B'), .3, .5);
  for (const [dx, dz] of [[.05, .03], [-.05, .03], [0, -.055]] as const) pole(built, [mx + dx, height(mx + dx, mz + dz) - .01, mz + dz], [mx, my + .09, mz], .0016, hex('#8E9391'), 3);

  // The lava: the lake in the crater, and the river from its lip to the sea, each corner carrying how far along it is (red) and how near the middle (green).
  const lava = new Mesh(), lake = CONE.height + SEA + .12 - CONE.crater + .02, hub = lava.vertex([CONE.x, lake, CONE.z], [0, 1, 0], [0, 1, 0, 1]);
  const ring = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 6.2832, r = CONE.rim * .8; return lava.vertex([CONE.x + Math.cos(a) * r, lake, CONE.z + Math.sin(a) * r], [0, 1, 0], [0, .0, 0, 1]); });
  ring.forEach((v, i) => lava.triangle(hub, ring[(i + 1) % 28], v));
  let last: number[] | null = null;
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, r = lerp(CONE.rim * .74, 1.75, t), a = flowAngle(r), x = CONE.x + Math.cos(a) * r, z = CONE.z + Math.sin(a) * r;
    if (inside(x, z) < -.06) break;
    const w = lerp(.05, .036, t) * (1 + .35 * Math.sin(r * 21)) * smooth(-.06, .03, inside(x, z)) + .004, side: V3 = [-Math.sin(a), 0, Math.cos(a)];
    const row = [-1, 0, 1].map((k) => { const px = x + side[0] * k * w, pz = z + side[2] * k * w; return lava.vertex([px, Math.max(height(px, pz), SEA - .01) + (k ? .004 : .014), pz], [0, 1, 0], [clamp(r / 2), k ? 0 : 1, 0, 1]); });
    if (last) { lava.quad(last[0], last[1], row[1], row[0]); lava.quad(last[1], last[2], row[2], row[1]); }
    last = row;
  }
  // (every triangle of it faces up)
  for (let t = 0; t < lava.indices.length; t += 3) { const [p, q, s] = [0, 1, 2].map((k) => lava.at(lava.indices[t + k])); if ((q[2] - p[2]) * (s[0] - p[0]) - (q[0] - p[0]) * (s[2] - p[2]) < 0) [lava.indices[t], lava.indices[t + 1]] = [lava.indices[t + 1], lava.indices[t]]; }
  const pack = packIsland({ ground, built: { built }, plants });
  pack.meshes.lava = lava.done();
  return pack;
}
