import { useContext, useEffect, useMemo } from 'react';
import { Color, Float32BufferAttribute, IcosahedronGeometry, Mesh, MeshLambertMaterial, type BufferGeometry } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { IslandShape } from '@/lib/island-outline';
import { REEF_ROCK, reefRocks, type ReefRock } from '@/lib/reef-life';
import { OceanContext } from './ocean-context';
import { useSceneQuality } from './scene-quality';
import { FLOOR_BIAS, prepareUnderwater } from './underwater-material';
import { holdStill } from './static-matrix';

/** Weathered reef rock, and what grows over it: pink coralline algae and olive turf on top, a yellow sponge here and there, dark in its hollows. */
const ROCK = new Color('#7C7765'), LIGHT = new Color('#A39C82'), HOLLOW = new Color('#3F4238'), PINK = new Color('#B07A88'), TURF = new Color('#6F7F45'), SPONGE = new Color('#C79A3E');
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Soft noise in 0..1, its lumps about a unit across; and three sizes of it at once. */
function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = smooth(0, 1, x - ix), fy = smooth(0, 1, y - iy), fz = smooth(0, 1, z - iz);
  const at = (i: number, j: number, k: number) => hash(ix + i + 57 * (iz + k), iy + j + 31 * (iz + k)), mix = (p: number, q: number, t: number) => p + (q - p) * t;
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), fx), mix(at(0, 1, 0), at(1, 1, 0), fx), fy), mix(mix(at(0, 0, 1), at(1, 0, 1), fx), mix(at(0, 1, 1), at(1, 1, 1), fx), fy), fz);
}
const lumps = (x: number, y: number, z: number) => noise(x, y, z) * .55 + noise(x * 2.1 + 9, y * 2.1, z * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 5, z * 4.3) * .15;

/** One boulder: worn, pitted and overgrown, about an ellipsoid with these semi-axes, turned `yaw`, its middle at (x, y, z); `detail`: how finely it is cut. */
function boulder(x: number, y: number, z: number, [a, b, c]: readonly [number, number, number], yaw: number, seed: number, detail: number): BufferGeometry {
  const ball = new IcosahedronGeometry(1, detail);
  ball.deleteAttribute('normal'); ball.deleteAttribute('uv');
  const geometry = mergeVertices(ball, 1e-4), at = geometry.attributes.position, colors = new Float32Array(at.count * 3), color = new Color();
  ball.dispose();
  for (let i = 0; i < at.count; i++) {
    const nx = at.getX(i), ny = at.getY(i), nz = at.getZ(i), big = lumps(nx * 1.3 + seed, ny * 1.3, nz * 1.3), pits = lumps(nx * 3.4, ny * 3.4 + seed, nz * 3.4), r = .82 + .42 * big - .22 * smooth(.55, .8, pits);
    at.setXYZ(i, nx * r, ny * r, nz * r);
    color.copy(ROCK).lerp(LIGHT, smooth(.4, .75, big) * .8).lerp(TURF, smooth(.1, .7, ny) * smooth(.45, .62, lumps(nx * 2 + 3, ny * 2, nz * 2 + seed)) * .75);
    color.lerp(PINK, smooth(.5, .66, lumps(nx * 2.4 - seed, ny * 2.4 + 7, nz * 2.4)) * .7).lerp(SPONGE, smooth(.7, .76, lumps(nx * 3.1, ny * 3.1 - seed, nz * 3.1 + 2)) * .9);
    color.lerp(HOLLOW, Math.min(.85, .8 * smooth(.52, .78, pits) + .5 * smooth(.1, -.5, ny)));
    colors.set([color.r, color.g, color.b], i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.scale(a, b, c);
  geometry.rotateY(yaw);
  geometry.translate(x, y, z);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A moray's den: a boulder over the mouth, tall enough to cover the moray's body where it goes in
 * (see REEF_ROCK), with a smaller boulder either side; or the rock an octopus rests by, with a stone
 * beside it on the far side from its resting spot.
 */
function rockBoulders(rock: ReefRock, seed: number, detail: number) {
  const { x, z, floor, dirX, dirZ } = rock, yaw = Math.atan2(dirX, dirZ), px = dirZ, pz = -dirX;
  if (rock.kind === 'den') {
    const r = REEF_ROCK.radius, mx = rock.spotX - dirX * .03, mz = rock.spotZ - dirZ * .03;
    return [
      boulder(x, floor - .06, z, [r, REEF_ROCK.height + .08, r * .85], yaw + .4, seed, detail),
      boulder(mx + px * .21, floor - .03, mz + pz * .21, [.13, .2, .12], yaw + 1.1, seed + 1, detail),
      boulder(mx - px * .21, floor - .03, mz - pz * .21, [.12, .17, .13], yaw - .7, seed + 2, detail),
    ];
  }
  return [
    boulder(x, floor - .04, z, [.2, .27, .17], yaw + .9, seed, detail),
    boulder(x - dirX * .2 + px * .1, floor - .03, z - dirZ * .2 + pz * .1, [.12, .15, .1], yaw - .5, seed + 1, detail),
  ];
}

/**
 * The reef's rocks (reef-life.ts): each moray's two dens and each octopus's rock, drawn only while
 * those animals are on the island, as one mesh. They sit on the seabed at this level (moving out as
 * the island grows), set back in depth like the animals on the bottom, and take on the water above
 * them like the seabed's other props.
 */
export function ReefRocks({ level, morays, octopuses, shape = 'reef' }: { level: number; morays: number; octopuses: number; shape?: IslandShape }) {
  const ocean = useContext(OceanContext);
  const lite = useSceneQuality() === 'lite';
  const { mesh, look } = useMemo(() => {
    const { dens, rocks } = reefRocks(level, morays, octopuses, 0, shape);
    const parts = [...dens.flat(), ...rocks].flatMap((rock, i) => rockBoulders(rock, i * 7.3 + 1, lite ? 1 : 3));
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    const material = new MeshLambertMaterial({ vertexColors: true });
    const mesh = new Mesh(geometry, material);
    mesh.raycast = () => {};
    holdStill(mesh);
    // prepareUnderwater gives the mesh its own copies of the geometry and material.
    // Standing up off the bottom, they take on less of the water's color than the sand around them.
    const look = prepareUnderwater(mesh, ocean ?? undefined, lite, { bias: FLOOR_BIAS, seabed: .45 });
    geometry.dispose();
    material.dispose();
    return { mesh, look };
  }, [level, morays, octopuses, ocean, lite, shape]);
  useEffect(() => () => look.dispose(), [look]);
  return <primitive object={mesh} />;
}
