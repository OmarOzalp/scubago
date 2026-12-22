import { useContext, useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshLambertMaterial } from 'three';
import { SEABED_PROPS } from '@/lib/island-outline';
import type { LandMesh, LandReader } from '@/lib/land-pack';
import { islandScale } from '../island-shape';
import { OceanContext } from '../ocean-context';
import { STAGE } from '../stager';
import { Arriving } from '../staging';
import { useSceneQuality } from '../scene-quality';
import { FLOOR_BIAS, prepareUnderwater } from '../underwater-material';
import { Unlock } from '../unlock';
import type { Ocean } from '../water-surface';
import { useBuilt, useLands } from './land-assets';
import { landGeometry, quiet } from './land-meshes';

/**
 * The Coral Reef's corals: a dozen kinds made ahead of time (scripts/art/land/corals.ts), set down over the lagoon and the crest where
 * src/lib/reef-coast.ts has them, as one mesh drawn on the bottom like the reef's rocks: behind any animal over them, in the colour of the
 * water above them.
 */
/** One coral set down: its kind, where, how far out and how high it reaches, its turn and its colour (linear). */
type Head = { kind: string; at: readonly [number, number, number]; out: number; high: number; turn: number; color: readonly [number, number, number] };

/** Corals as one geometry, a few set down at a time. */
export function* coralsJob(corals: LandReader, heads: readonly Head[]): Generator<void, BufferGeometry, void> {
  const kinds = new Map<string, LandMesh>();
  let vertices = 0, indices = 0;
  for (const { kind } of heads) { let mesh = kinds.get(kind); if (!mesh) { kinds.set(kind, mesh = corals.mesh(kind)); yield; } vertices += mesh.position.length / 3; indices += mesh.index.length; }
  const position = new Float32Array(vertices * 3), normal = new Int8Array(vertices * 3), color = new Uint8Array(vertices * 3), index = new Uint32Array(indices);
  let v = 0, t = 0;
  for (const { kind, at, out, high, turn, color: tint } of heads) {
    const mesh = kinds.get(kind)!, count = mesh.position.length / 3, c = Math.cos(turn), s = Math.sin(turn), flat = out / high;
    for (let i = 0; i < count; i++) {
      const o = (v + i) * 3, p = i * 3, q = i * 4, x = mesh.position[p] * out, z = mesh.position[p + 2] * out;
      position[o] = at[0] + x * c + z * s; position[o + 1] = at[1] + mesh.position[p + 1] * high; position[o + 2] = at[2] - x * s + z * c;
      // (a normal leans as its coral is stretched)
      const nx = mesh.normal[p], ny = mesh.normal[p + 1] * flat, nz = mesh.normal[p + 2], l = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      normal[o] = (nx * c + nz * s) * l; normal[o + 1] = ny * l; normal[o + 2] = (-nx * s + nz * c) * l;
      const own = mesh.color[q + 3] > 127;
      for (let k = 0; k < 3; k++) color[o + k] = own ? mesh.color[q + k] : Math.min(255, mesh.color[q + k] * tint[k]);
    }
    for (let i = 0; i < mesh.index.length; i++) index[t + i] = v + mesh.index[i];
    v += count; t += mesh.index.length;
    yield;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3, true));
  geometry.setAttribute('color', new BufferAttribute(color, 3, true));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** The heads the file has for a level: a list for each kind (x, y, z, out, high, turn, red, green, blue each). */
export function levelHeads(corals: LandReader, level: number): Head[] {
  return corals.lists.filter((key) => key.startsWith(`${level}:`)).flatMap((key) => {
    const { stride, values: v } = corals.list(key), kind = key.slice(key.indexOf(':') + 1);
    return Array.from({ length: v.length / stride }, (_, i): Head => { const o = i * stride; return { kind, at: [v[o], v[o + 1], v[o + 2]], out: v[o + 3], high: v[o + 4], turn: v[o + 5], color: [v[o + 6], v[o + 7], v[o + 8]] }; });
  });
}

/** A geometry drawn on the bottom of the sea (`seabed`: how much of the water's colour it takes, 0 to 1). It has a copy of its own, which it lets go of. */
export function useOnTheBottom(geometry: BufferGeometry | null, name: string, seabed: number) {
  const ocean = useContext(OceanContext), lite = useSceneQuality() === 'lite';
  const made = useMemo(() => {
    if (!geometry) return null;
    const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), mesh = quiet(new Mesh(geometry, material), name);
    const look = prepareUnderwater(mesh, ocean ?? undefined, lite, { bias: FLOOR_BIAS, seabed });
    material.dispose();
    return { mesh, look };
  }, [geometry, name, ocean, lite, seabed]);
  useEffect(() => () => made?.look.dispose(), [made]);
  return made?.mesh ?? null;
}

/** The coral heads of the lagoon and the crest at this level, in the island's frame (world units, not scaled with the island). */
export function ReefCorals({ level }: { level: number }) {
  const lands = useLands('corals'), at = Math.min(6, Math.max(1, Math.round(level)));
  const mesh = useOnTheBottom(useBuilt(`corals:${at}`, STAGE.props, lands && (() => coralsJob(lands[0], levelHeads(lands[0], at)))), 'reef-corals', .1);
  return mesh && <Arriving><primitive object={mesh} /></Arriving>;
}

/** The lagoon's showpieces (SEABED_PROPS), each with the level it comes at: a brain coral and a staghorn, a table, and a reef rock. */
const SHOWPIECES: readonly (Omit<Head, 'at'> & { on: readonly [number, number]; from: number })[] = [
  { kind: 'stagA', on: SEABED_PROPS.coralA, from: 2, out: .27, high: .24, turn: .4, color: [.76, .26, .08] },
  { kind: 'brainA', on: SEABED_PROPS.coralB, from: 2, out: .23, high: .2, turn: 1.9, color: [.68, .38, .06] },
  { kind: 'tableA', on: SEABED_PROPS.coralC, from: 3, out: .27, high: .19, turn: 3, color: [.4, .2, .5] },
  { kind: 'rockA', on: SEABED_PROPS.reefRock, from: 3, out: .38, high: .22, turn: 1, color: [.2, .19, .15] },
];
export function ReefShowpieces({ level, ocean, place }: { level: number; ocean: Ocean; place: readonly [number, number] }) {
  return SHOWPIECES.map((piece) => <Showpiece key={piece.kind} piece={piece} level={level} ocean={ocean} place={place} />);
}
function Showpiece({ piece, level, ocean, place }: { piece: (typeof SHOWPIECES)[number]; level: number; ocean: Ocean; place: readonly [number, number] }) {
  const lands = useLands('corals'), scale = islandScale(level), [x, z] = piece.on;
  const floor = useMemo(() => ocean.field.profile(place[0] + x * scale, place[1] + z * scale).floor, [ocean, place, x, z, scale]);
  const mesh = useOnTheBottom(useBuilt(`showpiece:${piece.kind}`, STAGE.coast, lands && (() => coralsJob(lands[0], [{ ...piece, at: [0, 0, 0] }]))), `reef-showpiece-${piece.kind}`, .1);
  return <group position={[x, floor / scale, z]}><Unlock at={piece.from} level={level} kind="grow">{mesh && <primitive object={mesh} />}</Unlock></group>;
}

/** What lies of the wreck under the water, on the bottom of her bight. */
export function SunkenWreck() {
  const lands = useLands('wreck');
  const mesh = useOnTheBottom(useBuilt('wreck:sunken', STAGE.coast, lands && function* () { return opaque(landGeometry(lands[0].mesh('sunken'))); }), 'wreck-sunken', .32);
  return mesh && <primitive object={mesh} />;
}
/** The same geometry with colours of three numbers (what lies on the bottom is all there: the fourth means nothing to it). */
function opaque(geometry: BufferGeometry) {
  const four = geometry.attributes.color.array, three = new Uint8Array(four.length / 4 * 3);
  for (let i = 0; i < three.length / 3; i++) for (let k = 0; k < 3; k++) three[i * 3 + k] = four[i * 4 + k];
  geometry.setAttribute('color', new BufferAttribute(three, 3, true));
  return geometry;
}
