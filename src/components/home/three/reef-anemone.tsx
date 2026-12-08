import { useContext, useEffect, useMemo } from 'react';
import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import type { IslandShape } from '@/lib/island-outline';
import { REEF_ANEMONE, reefRocks, type ReefRock } from '@/lib/reef-life';
import { OceanContext } from './ocean-context';
import { useSceneQuality } from './scene-quality';
import { FLOOR_BIAS, prepareUnderwater } from './underwater-material';
import { holdStill } from './static-matrix';
import { costOff } from './cost-switches';

/** A magnificent sea anemone: a purple column under a dense crown of finger-like tentacles, sand-colored with green-gold tips. */
const COLUMN = new Color('#b0307e'), DISC = new Color('#c98a6a'), TENTACLE = new Color('#efc47e'), TIP = new Color('#a8dc48');
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * One anemone's geometry at (x, floor, z): a short flared column and oral disc, then rings of
 * tapering tentacles leaning out and curling over. Each vertex also gets how much it sways (0 at a
 * tentacle's root, 1 at its tip) and its tentacle's phase.
 */
function anemone(rock: ReefRock, seed: number, rings: readonly number[]) {
  const positions: number[] = [], colors: number[] = [], sway: number[] = [], phase: number[] = [], index: number[] = [];
  const add = (p: Vector3, color: Color, weight = 0, ph = 0) => {
    positions.push(p.x, p.y, p.z); colors.push(color.r, color.g, color.b); sway.push(weight); phase.push(ph);
    return positions.length / 3 - 1;
  };
  const { x, z, floor } = rock;
  // The column: from just under the sand up to the oral disc, flaring out at the top.
  const sides = 14, bottom: number[] = [], top: number[] = [];
  for (let k = 0; k < sides; k++) {
    const a = k / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    bottom.push(add(new Vector3(x + c * .22, floor - .04, z + s * .22), COLUMN));
    top.push(add(new Vector3(x + c * .3, floor + .035, z + s * .3), COLUMN.clone().lerp(DISC, .3)));
  }
  const middle = add(new Vector3(x, floor + .05, z), DISC);
  for (let k = 0; k < sides; k++) {
    const n = (k + 1) % sides;
    index.push(bottom[k], top[k], top[n], bottom[k], top[n], bottom[n], middle, top[n], top[k]);
  }
  // Tentacles in rings, inner ones shorter and more upright, outer ones leaning out over the sand.
  const radius = REEF_ANEMONE.radius - .06;
  rings.forEach((count, r) => {
    const out = rings.length > 1 ? r / (rings.length - 1) : 1;
    for (let i = 0; i < count; i++) {
      const id = seed * 100 + r * 31 + i;
      const a = (i + .5 * (r % 2) + .3 * hash(id, 1)) / count * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
      const base = new Vector3(x + ux * (.05 + (radius - .1) * out), floor + .035 - .015 * out, z + uz * (.05 + (radius - .1) * out));
      const length = REEF_ANEMONE.height * (.6 + .25 * hash(id, 2)) * (.8 + .3 * out), lean = .15 + .5 * out, ph = hash(id, 3) * Math.PI * 2;
      // Rising, then curling over at the tip like a finger.
      const point = (t: number) => base.clone().add(new Vector3(ux * (lean * t + .35 * t * t) * length, (1 - .55 * out * t * t) * t * length, uz * (lean * t + .35 * t * t) * length));
      const rows: number[][] = [];
      for (let j = 0; j < 4; j++) {
        const t = j / 4, c = point(t), w = .032 * (1 - .45 * t);
        const color = TENTACLE.clone().lerp(TIP, Math.min(1, Math.max(0, (t - .5) / .4)));
        // A round finger: four sides around the line out from the middle.
        rows.push([0, 1, 2, 3].map((k) => {
          const b = k / 4 * Math.PI * 2;
          return add(c.clone().add(new Vector3(-uz * Math.cos(b) * w, Math.sin(b) * w, ux * Math.cos(b) * w)), color, t ** 1.6, ph);
        }));
      }
      const tip = add(point(1), TIP, 1, ph);
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 4; k++) {
          const n = (k + 1) % 4;
          index.push(rows[j][k], rows[j + 1][k], rows[j + 1][n], rows[j][k], rows[j + 1][n], rows[j][n]);
        }
      }
      for (let k = 0; k < 4; k++) index.push(rows[3][k], tip, rows[3][(k + 1) % 4]);
    }
  });
  return { positions, colors, sway, phase, index };
}

/**
 * The anemones clownfish live in (reef-life.ts), drawn only while they are on the island, as one
 * mesh. They sit on the seabed at this level, set back in depth like the animals on the bottom, and
 * their tentacles sway gently in the swell, in the vertex shader on the island's water clock (each
 * vertex's `aSway` and `aPhase`; underwater-material.ts ANEMONE_SWAY): nothing is uploaded after the
 * mesh is made, and it stills when the water does.
 */
export function ReefAnemones({ level, count, shape = 'reef' }: { level: number; count: number; shape?: IslandShape }) {
  const ocean = useContext(OceanContext);
  const lite = useSceneQuality() === 'lite';
  const view = useMemo(() => {
    const homes = reefRocks(level, 0, 0, count, shape).anemones;
    const rings = lite ? [8, 14, 18] : [10, 16, 20, 24];
    const parts = homes.map((rock, i) => anemone(rock, i + 1, rings));
    const offset = parts.reduce<number[]>((acc, part, i) => [...acc, (acc[i] ?? 0) + part.positions.length / 3], [0]);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(parts.flatMap((p) => p.positions), 3));
    geometry.setAttribute('color', new Float32BufferAttribute(parts.flatMap((p) => p.colors), 3));
    geometry.setAttribute('aSway', new Float32BufferAttribute(parts.flatMap((p) => p.sway), 1));
    geometry.setAttribute('aPhase', new Float32BufferAttribute(parts.flatMap((p) => p.phase), 1));
    geometry.setIndex(parts.flatMap((p, i) => p.index.map((v) => v + offset[i])));
    geometry.computeVertexNormals();
    const material = new MeshLambertMaterial({ vertexColors: true });
    const mesh = new Mesh(geometry, material);
    mesh.raycast = () => {};
    // (left out by a measuring switch: cost-switches.ts)
    mesh.visible = !costOff('anemones');
    holdStill(mesh);
    // Vivid on the sand: it takes on much less of the water's color than the rocks do. Its tentacles sway in the shader (`sway`).
    const look = prepareUnderwater(mesh, ocean ?? undefined, lite, { bias: FLOOR_BIAS, seabed: .1, sway: true });
    geometry.dispose();
    material.dispose();
    return { mesh, dispose() { look.dispose(); } };
  }, [level, count, ocean, lite, shape]);
  useEffect(() => () => view.dispose(), [view]);
  return <primitive object={view.mesh} />;
}
