import { add, cross, curve, dot, hex, lerp, Mesh, mix3, noise, random, sub, tube, unit, type Rgba, type V3 } from './kit';

/** Pieces of what people have built on the islands: planks, boxes, roofs, boats. Each is added to a mesh in its own frame, then set in place by `placed`. */

const vary = (c: Rgba, k: number): Rgba => [c[0] * k, c[1] * k, c[2] * k, c[3]];
/** A box, its middle at `at`, `size` across (x), up (y) and along (z), each face its own; `paint` colours a face by its side (0 to 5: the top is 2). */
export function box(mesh: Mesh, at: V3, size: V3, color: Rgba | ((side: number) => Rgba), turn = 0, tip = 0) {
  const h = [size[0] / 2, size[1] / 2, size[2] / 2], ct = Math.cos(tip), st = Math.sin(tip), c = Math.cos(turn), s = Math.sin(turn);
  const p = (x: number, y: number, z: number): V3 => { const X = x * ct - y * st, Y = x * st + y * ct; return [at[0] + X * c + z * s, at[1] + Y, at[2] - X * s + z * c]; };
  const v = [p(-h[0], -h[1], -h[2]), p(h[0], -h[1], -h[2]), p(h[0], h[1], -h[2]), p(-h[0], h[1], -h[2]), p(-h[0], -h[1], h[2]), p(h[0], -h[1], h[2]), p(h[0], h[1], h[2]), p(-h[0], h[1], h[2])];
  const middle = at;
  [[0, 1, 2, 3], [4, 5, 6, 7], [3, 2, 6, 7], [0, 1, 5, 4], [0, 3, 7, 4], [1, 2, 6, 5]].forEach((f, i) => {
    const points = f.map((k) => v[k]), face = points.reduce((a, b) => add(a, b), [0, 0, 0] as V3);
    mesh.face(points, typeof color === 'function' ? color(i) : color, sub([face[0] / 4, face[1] / 4, face[2] / 4], middle));
  });
}
/** A round post or barrel standing at `at`. */
export function post(mesh: Mesh, at: V3, radius: number, height: number, color: Rgba, sides = 7, top = radius) {
  tube(mesh, [at, add(at, [0, height * .5, 0]), add(at, [0, height, 0])], (t) => lerp(radius, top, t), sides, (t) => vary(color, .82 + .2 * t), true);
}
/** A straight pole between two points. */
export function pole(mesh: Mesh, from: V3, to: V3, radius: number, color: Rgba, sides = 5) { tube(mesh, [from, add(from, sub(to, from), .5), to], () => radius, sides, () => color); }
/** Planks laid side by side along a line from `from` to `to` (their length across it), every one a little different; posts under them where `legs` says. */
export function planks(mesh: Mesh, from: V3, to: V3, width: number, plank: number, color: Rgba, seed: number, legs = 0) {
  const line = sub(to, from), length = Math.hypot(line[0], line[2]), way = unit([line[0], 0, line[2]]), turn = Math.atan2(-way[2], way[0]), rand = random(seed), count = Math.floor(length / plank);
  for (let i = 0; i < count; i++) {
    const p = add(from, line, (i + .5) / count), k = rand.between(.72, 1.12);
    box(mesh, [p[0], p[1] + (rand() - .5) * .002, p[2]], [plank * .86, .008, width * rand.between(.95, 1.04)], vary(color, k), turn + (rand() - .5) * .03);
  }
  const across: V3 = [-way[2], 0, way[0]];
  for (const side of [-1, 1]) pole(mesh, add(add(from, across, side * width * .36), [0, -.009, 0]), add(add(to, across, side * width * .36), [0, -.009, 0]), .006, vary(color, .5), 4);
  if (legs) for (let d = legs * .5; d < length; d += legs) for (const side of [-1, 1]) {
    const p = add(add(from, way, d), across, side * width * .42);
    post(mesh, [p[0], p[1] - .34, p[2]], .0085, .34 + (rand() < .5 ? .035 : .004), vary(color, .55), 6);
  }
}
/** A thatched roof: shaggy layers of palm leaf over a ridge `length` long, its eaves `half` out and `drop` down each side; hipped at its ends. */
export function thatch(mesh: Mesh, at: V3, length: number, half: number, drop: number, turn: number, seed: number, color = hex('#B59A62')) {
  const rand = random(seed), c = Math.cos(turn), s = Math.sin(turn), place = (x: number, y: number, z: number): V3 => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
  // The roof under the straw.
  const ridge = length * .5, eave = ridge + half * .8, A = place(-ridge, 0, 0), B = place(ridge, 0, 0), P = [place(-eave, -drop, half), place(eave, -drop, half), place(eave, -drop, -half), place(-eave, -drop, -half)], dark = vary(color, .45);
  mesh.face([A, B, P[1], P[0]], dark, [0, 1, 0]); mesh.face([A, B, P[2], P[3]], dark, [0, 1, 0]); mesh.face([A, P[0], P[3]], dark, [0, 1, 0]); mesh.face([B, P[1], P[2]], dark, [0, 1, 0]);
  const rows = 7;
  for (let row = 0; row < rows; row++) {
    const t = 1 - (row + .2) / rows, run = (ridge + (eave - ridge) * t) * 2 + half * t * 2 * 2, bundles = Math.round(run / .019);
    for (let k = 0; k < bundles; k++) {
      let d = (k + rand() * .6) / bundles * run; const X = ridge + (eave - ridge) * t, Z = half * t;
      let x: number, z: number, wx: number, wz: number;
      if (d < 2 * X) { x = -X + d; z = Z; wx = 0; wz = 1; } else if ((d -= 2 * X) < 2 * Z) { x = X; z = Z - d; wx = 1; wz = 0; } else if ((d -= 2 * Z) < 2 * X) { x = X - d; z = -Z; wx = 0; wz = -1; } else { d -= 2 * X; x = -X; z = -Z + Math.min(d, 2 * Z); wx = -1; wz = 0; }
      const y = -drop * t + .006 + rand() * .004, len = .05 + .02 * rand(), w = .013, k2 = rand.between(.62, 1.15), fall = drop / half;
      const p0 = place(x - wx * len * .6, y + fall * len * .6, z - wz * len * .6), p1 = place(x + wx * len * .55 + (rand() - .5) * .012, y - fall * len * .5 - .002, z + wz * len * .55 + (rand() - .5) * .012), a = place(wz * w, 0, wx * w), o = place(0, 0, 0), side = sub(a, o), n = unit(add(sub(place(wx * fall, 1, wz * fall), o), [rand() - .5, 0, rand() - .5], .5));
      const v = [mesh.vertex(add(p0, side), n, vary(color, k2 * 1.05)), mesh.vertex(add(p0, side, -1), n, vary(color, k2 * 1.05)), mesh.vertex(add(p1, side, -.7), n, vary(color, k2 * .78)), mesh.vertex(add(p1, side, .7), n, vary(color, k2 * .78))];
      if (dot(cross(sub(mesh.at(v[1]), mesh.at(v[0])), sub(mesh.at(v[2]), mesh.at(v[0]))), n) > 0) mesh.quad(v[0], v[1], v[2], v[3]); else mesh.quad(v[3], v[2], v[1], v[0]);
    }
  }
  pole(mesh, add(A, [0, .008, 0]), add(B, [0, .008, 0]), .009, vary(color, .7), 6);
}

/** A boat's hull, its bow along +x, drawn from cross-sections: `length`, `beam`, `depth` (its keel that far under y 0) and sheer; painted by how high and how far along. */
export function hull(mesh: Mesh, length: number, beam: number, depth: number, free: number, paint: (up: number, along: number) => Rgba, deck: Rgba, stations = 13, ribs = 7) {
  const rows: number[][] = [], edge: number[][] = [];
  for (let i = 0; i <= stations; i++) {
    const t = i / stations, x = (t - .5) * length, full = t < .55 ? lerp(.82, 1, t / .55) : Math.cos((t - .55) / .45 * Math.PI / 2) ** .72, sheer = free * (1 + .55 * Math.max(0, t - .45) ** 1.6 * 2.2), keel = -depth * (t > .7 ? 1 - ((t - .7) / .3) ** 2 * .9 : 1);
    const row: number[] = [];
    for (let k = 0; k <= ribs * 2; k++) {
      const u = k / ribs - 1, a = Math.abs(u), z = Math.sign(u) * beam / 2 * full * Math.min(1, Math.sin(a * Math.PI * .5) ** .62 + .02), y = lerp(keel, sheer, a ** 1.7);
      row.push(mesh.vertex([x + (t > .8 ? a * .04 * length * (t - .8) * 5 : 0), y, z], [0, 0, 1], paint(clampUp((y + depth) / (sheer + depth)), t)));
    }
    rows.push(row); edge.push([row[0], row[ribs * 2]]);
  }
  const from = rows[0][0], first = mesh.indices.length;
  for (let i = 0; i < stations; i++) for (let k = 0; k < ribs * 2; k++) mesh.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
  mesh.smoothNormals(from, first);
  // The transom, and the deck a little below the rail.
  mesh.face(rows[0].map((v) => mesh.at(v)), paint(.7, 0), [-1, 0, 0]);
  const down = free * .28;
  for (let i = 0; i < stations; i++) { const [a, b] = edge[i], [c, d] = edge[i + 1], low = (v: number): V3 => { const p = mesh.at(v); return [p[0], p[1] - down, p[2] * .9]; }; mesh.face([low(a), low(b), low(d), low(c)], vary(deck, .9 + .15 * (i % 2)), [0, 1, 0]); }
  // The rail, a rounded strip along the top of both sides.
  for (const side of [0, 1]) tube(mesh, edge.map((e) => mesh.at(e[side])), () => beam * .035, 5, () => vary(deck, 1.1));
}
const clampUp = (v: number) => Math.min(1, Math.max(0, v));

/** A piece made in its own frame (+x ahead) set down at `at`, turned `turn` (radians, from +x toward -z) and `scale` times the size. */
export const placed = (into: Mesh, piece: Mesh, at: V3, turn: number, scale = 1) => {
  const c = Math.cos(turn), s = Math.sin(turn), spin = (p: V3): V3 => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
  return into.add(piece, (p) => add(at, spin(p), scale), spin);
};
/** Cloth hung between four corners, sagging a little in its middle (an awning, a sail, a hammock). */
export function cloth(mesh: Mesh, corners: readonly [V3, V3, V3, V3], sag: number, paint: (u: number, v: number) => Rgba, steps = 6) {
  const from = mesh.count, first = mesh.indices.length, [a, b, c, d] = corners;
  for (let j = 0; j <= steps; j++) for (let i = 0; i <= steps; i++) {
    const u = i / steps, v = j / steps, p = mix3(mix3(a, b, u), mix3(d, c, u), v);
    mesh.vertex([p[0], p[1] - sag * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), p[2]], [0, 1, 0], paint(u, v));
  }
  for (let j = 0; j < steps; j++) for (let i = 0; i < steps; i++) { const k = from + j * (steps + 1) + i; mesh.quad(k, k + steps + 1, k + steps + 2, k + 1); }
  mesh.smoothNormals(from, first);
  if (mesh.normals[from * 3 + 1] < 0) { for (let i = from * 3; i < mesh.normals.length; i++) mesh.normals[i] *= -1; for (let t = first; t < mesh.indices.length; t += 3) [mesh.indices[t], mesh.indices[t + 1]] = [mesh.indices[t + 1], mesh.indices[t]]; }
}
/** Weathered timber: a colour a little different from place to place. */
export const grained = (c: Rgba, x: number, y: number): Rgba => vary(c, .8 + .4 * noise(x * 40, y * 7));
export { curve, vary };
