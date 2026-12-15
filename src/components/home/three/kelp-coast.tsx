import { useContext, useEffect, useMemo } from 'react';
import { type BufferGeometry, Color, IcosahedronGeometry, type Material, Mesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { islets, outlinePoints, shoreDistance } from '@/lib/island-outline';
import { smoothstep } from '@/lib/steering';
import { boulder, cliffs, delaunay, faces, hash, noise, paintFaces, triangles } from './coast-geometry';
import { createCoastMaterial, type CoastWind } from './coast-material';
import { useHeldGeometry } from './geometry-cache';
import { useSlicedGeometry, type Job } from './sliced-geometry';
import { meshKey } from './mesh-keys';
import { STAGE } from './stager';
import { OceanContext } from './ocean-context';
import { Arriving } from './staging';
import { holdStill } from './static-matrix';

/**
 * The Kelp Forest's island: a rugged headland of dark rock on a cold coast, like the granite of
 * Point Lobos. Low cliffs and a skirt of wave-washed boulders where the sandy island has its beach,
 * a low hill of sun-dried golden grass with darker patches of coastal scrub and bare rock showing
 * through, a few wind-shaped Monterey cypress leaning away from the sea wind, and sea stacks standing
 * in the water off its points. Drawn in the island group's coordinates (scaled with the level, like
 * the sandy island).
 */
const ROCK_WET = new Color('#313F4B'), ROCK = new Color('#647377'), ROCK_LIGHT = new Color('#A4B1A4');
const GRASS = new Color('#BD913B'), GRASS_DRY = new Color('#E6BC58'), SCRUB = new Color('#688532'), SCRUB_DARK = new Color('#37633A');
const CYPRESS = new Color('#124336'), CYPRESS_LIGHT = new Color('#4F9252'), TRUNK = new Color('#573F2A');
const POPPY = new Color('#FF7F1D'), POLLEN = new Color('#FFCB45');
/** The cliffs' foot (below the water surface, so the waves wash it) and top. */
const FOOT = -.26, TOP = .07;

const ROCKS = { wet: ROCK_WET, rock: ROCK, light: ROCK_LIGHT };
/** The Kelp Forest's own island: a long headland with a bay on its south side (island-outline.ts). */
const SHAPE = 'kelp';

/** The outline in the island group's ground plane (x, z), for distances from the cliff edge. */
const OUTLINE = (() => {
  const points = outlinePoints(10, SHAPE), polygon = new Float32Array(points.length * 2);
  points.forEach(([x, y], i) => { polygon[i * 2] = x; polygon[i * 2 + 1] = -y; });
  return polygon;
})();
/** Where the headland's hill rises highest (on its western end, behind the bay), how high above the cliff top, and how far it spreads (units). */
const HILL = { x: -1.2, z: -.4, height: .24, radius: 2.2 };
/**
 * The wind in the cypresses (coast-material.ts), half as much as in the palms (a cypress is stiff): its band rises with the hill (`rise`, as
 * groundAt), so the grass stays still on the hilltop and every cypress's crown sways above it, low on the headland as on the hill.
 */
export const KELP_WIND: CoastWind = { from: TOP + .045 + .06, to: TOP + .045 + .36, amp: .01, rise: { x: HILL.x, z: HILL.z, height: HILL.height, reach: HILL.radius } };
/** The ground's height on top of the headland at (x, z): a low hill rising from the cliff edge, a little uneven. */
function groundAt(x: number, z: number) {
  const inside = Math.max(0, -shoreDistance([OUTLINE], x, z));
  const rise = Math.max(0, 1 - Math.hypot(x - HILL.x, z - HILL.z) / HILL.radius) ** 1.4;
  const lumps = (Math.sin(x * 4.1 + 1.3) * Math.sin(z * 3.7 - .4) + Math.sin((x + z) * 6.3)) * .012;
  return TOP + .045 + (HILL.height * rise + lumps) * smoothstep(0, .45, inside);
}

/** The headland's rock walls (coast-geometry.ts); `scale` and the offset place an islet. */
const headland = (scale = 1, ox = 0, oz = 0, seed = 0) => cliffs(ROCKS, FOOT, TOP, scale, ox, oz, seed, undefined, SHAPE);

/**
 * The headland's top: the outline (a little wider than the cliffs' top, covering it) filled with
 * evenly spread facets over a jittered lattice of points, following `groundAt`. Sun-dried golden
 * grass, darker patches of coastal scrub, and bare rock showing at the cliff edge and in outcrops.
 */
function hilltop(seed: number) {
  const contour = outlinePoints(8, SHAPE).map(([x, y]) => [x * 1.02, -y * 1.02] as const);
  const rim = new Float32Array(contour.flat());
  const step = .19, points: (readonly [number, number])[] = [...contour];
  for (let z = -1.9; z <= 1.9; z += step * .87) {
    for (let x = -3; x <= 3; x += step) {
      const px = x + (Math.round(z / step) % 2) * step / 2 + (hash(x * 7 + seed, z * 3) - .5) * step * .45, pz = z + (hash(z * 5, x * 9 + seed) - .5) * step * .45;
      if (-shoreDistance([rim], px, pz) > step * .5) points.push([px, pz]);
    }
  }
  const height = (i: number) => (i < contour.length ? TOP + .045 : groundAt(points[i][0], points[i][1]));
  const positions: number[] = [];
  for (const [a, b, c] of delaunay(points)) {
    // Only inside the outline (Delaunay also bridges its bays).
    const cx = (points[a][0] + points[b][0] + points[c][0]) / 3, cz = (points[a][1] + points[b][1] + points[c][1]) / 3;
    if (shoreDistance([rim], cx, cz) > 0) continue;
    // Counter-clockwise in (x, z) faces down once z is the scene's depth: reverse for an upward face.
    for (const i of [a, c, b]) positions.push(points[i][0], height(i), points[i][1]);
  }
  const shade = new Color();
  return paintFaces(triangles(positions), (x, y, z, f) => {
    // Scrub in soft-edged patches (thicker in the hollows, lee of the hill), bare rock at the cliff
    // edge and in outcrops, each fading into the grass rather than stopping at a line.
    const scrub = noise(x * 2.2 + seed, z * 2.2 - seed) * .75 + noise(x * 5, z * 5) * .25, inside = -shoreDistance([OUTLINE], x, z);
    const outcrop = noise(x * 3.3 - 7, z * 3.3 + 4);
    const color = shade.copy(GRASS).lerp(GRASS_DRY, Math.min(1, hash(f, 3.3) * .3 + (y - TOP) * 2.5));
    color.lerp(SCRUB_DARK.clone().lerp(SCRUB, hash(f, 2.2) * .5), smoothstep(.5, .68, scrub) * .9);
    color.lerp(ROCK.clone().lerp(ROCK_LIGHT, hash(f, 1.1) * .6), Math.max(smoothstep(.1, .03, inside), smoothstep(.76, .9, outcrop) * .85));
    return color.clone();
  });
}

/** Drifts of California poppies, each cup open toward the sky. */
function poppies() {
  const petals: number[] = [];
  for (const [cx, cz] of [[-1.25, .26], [-.12, -.68], [.56, -.16], [1.38, -.22]]) {
    for (let i = 0; i < 12; i++) {
      const x = cx + (hash(cx, i) - .5) * .44, z = cz + (hash(i, cz) - .5) * .2;
      if (shoreDistance([OUTLINE], x, z) > -.12) continue;
      const y = groundAt(x, z) + .008, r = .018 + .023 * hash(x, z);
      const edge = (k: number) => [x + r * Math.cos(i + k * Math.PI / 2), y + .023, z + r * Math.sin(i + k * Math.PI / 2)];
      for (let k = 0; k < 4; k++) petals.push(x, y, z, ...edge(k + 1), ...edge(k));
    }
  }
  return paintFaces(triangles(petals), (_x, _y, _z, f) => POPPY.clone().lerp(POLLEN, hash(f, 5)));
}

/** A Monterey cypress: a short, leaning trunk under a broad, flat-topped, wind-sheared crown of a few dark masses. */
function cypress(x: number, z: number, size: number, lean: number, seed: number) {
  const parts: BufferGeometry[] = [], shade = new Color(), ground = groundAt(x, z);
  const trunk = new IcosahedronGeometry(1, 0);
  trunk.scale(.025 * size, .14 * size, .025 * size);
  trunk.rotateZ(lean * .5);
  trunk.translate(x - lean * .05 * size, ground + .1 * size, z);
  parts.push(paintFaces(faces(trunk), () => TRUNK));
  // The crown: overlapping flattened masses swept to the lee side.
  for (let k = 0; k < 4; k++) {
    const mass = new IcosahedronGeometry(1, 0);
    const w = (.15 + .065 * hash(seed, k)) * size;
    mass.scale(w * 1.15, w * .46, w * .84);
    mass.rotateY(hash(seed, k + 9) * 3);
    mass.translate(x - lean * (.05 + .08 * k) * size + (hash(seed, k + 3) - .5) * .06 * size, ground + (.21 + .065 * (k % 2) + .03 * hash(seed, k)) * size, z + (hash(seed, k + 5) - .5) * .12 * size);
    parts.push(paintFaces(faces(mass), (_x, y, _z, f) => shade.copy(CYPRESS).lerp(CYPRESS_LIGHT, hash(f, k + seed) * .6 + (y > ground + .22 * size ? .3 : 0)).clone()));
  }
  return parts;
}

/**
 * Boulders along the waterline and sea stacks off the points: island-group coordinates from the
 * outline itself, so they follow the shore.
 */
function shoreRocks(seed: number) {
  const points = outlinePoints(6, SHAPE), parts: BufferGeometry[] = [];
  points.forEach(([px, py], i) => {
    if (hash(i, seed) < .35) return;
    const [qx, qy] = points[(i + 1) % points.length];
    const nx = qy - py, nz = qx - px, length = Math.hypot(nx, nz) || 1;
    // Just outside the cliff foot, a little way into the water.
    const out = .05 + .07 * hash(i, 2.2), x = px + nx / length * out, z = -py + nz / length * out;
    const s = .05 + .06 * hash(i, 4.4);
    parts.push(boulder(ROCKS, x, FOOT + .06 + s * .2, z, s, s * .7, s * .85, hash(i, 6.6) * 3, i * 3.7));
  });
  // Sea stacks: tall rocks standing off the headland's points and in the mouth of its bay, their tops well clear of the water.
  for (const [x, z, s, h] of [[2.32, .78, .21, .46], [-1.95, -1.55, .16, .35], [-3.05, .15, .13, .32], [.3, 1.35, .12, .26]] as const) {
    parts.push(boulder(ROCKS, x, FOOT + h * .5, z, s, h, s * .85, x * 3, x * 11));
    parts.push(boulder(ROCKS, x + s * .9, FOOT + .02, z - s * .4, s * .5, s * .4, s * .45, z, z * 7));
  }
  return parts;
}

/**
 * Everything of the Kelp Forest's island in one geometry, made in slices (sliced-geometry.ts): the same code, in the same order, with places to
 * stop between its parts. The same at every level but for the islets, so made once for each number of them (geometry-cache.ts).
 */
export function* kelpCoastJob(level: number): Job {
  const parts: BufferGeometry[] = [headland()];
  yield;
  parts.push(hilltop(1), poppies());
  yield;
  // A grove on the hill at the western end, and a few more along the headland.
  parts.push(...cypress(-1.55, -.25, 2.05, .86, 1), ...cypress(-1.1, -.7, 1.6, .72, 2), ...cypress(-.7, -.2, 1.18, .82, 3));
  yield;
  parts.push(...cypress(-2.1, .15, 1.1, .9, 6), ...cypress(.85, -.45, 1.6, .78, 4), ...cypress(1.6, -.55, 1, .9, 5));
  yield;
  parts.push(...shoreRocks(1));
  yield;
  // From level 5 the islets (island-outline.ts) rise as rocky skerries.
  parts.push(...islets(level, SHAPE).map(({ position: [x, z], scale }, i) => headland(scale, x, z, 7 + i)));
  yield;
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  yield;
  merged.computeVertexNormals();
  return merged;
}

/** Everything of the Kelp Forest's island in one mesh: rock, hill, cypress, boulders, stacks. Only the wind moves it, in the cypresses (KELP_WIND). */
export function KelpCoast({ level }: { level: number }) {
  const ocean = useContext(OceanContext);
  // (made in slices, one stager step each, when the scene is staged: sliced-geometry.ts)
  const geometry = useSlicedGeometry(meshKey.kelpCoast(level), STAGE.coast, () => kelpCoastJob(level));
  const mesh = useMemo(() => {
    if (!geometry) return null;
    const mesh = new Mesh(geometry, createCoastMaterial(ocean, KELP_WIND, false));
    mesh.name = 'kelp-coast';
    mesh.raycast = () => {};
    holdStill(mesh);
    return mesh;
  }, [geometry, ocean]);
  // (the geometry is shared, geometry-cache.ts: only the material is this mesh's own to dispose)
  useHeldGeometry(mesh?.geometry ?? null);
  useEffect(() => () => (mesh?.material as Material | undefined)?.dispose(), [mesh]);
  return mesh ? <Arriving><primitive object={mesh} /></Arriving> : null;
}
