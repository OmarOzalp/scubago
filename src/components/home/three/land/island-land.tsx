import { useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group, Mesh, type BufferGeometry, type DataTexture, type InstancedMesh, type Material } from 'three';
import { islets, type IslandShape } from '@/lib/island-outline';
import type { LandList, LandReader, LandShade } from '@/lib/land-pack';
import { OceanContext } from '../ocean-context';
import { createOceanUniforms, type OceanUniforms } from '../ocean-mesh';
import { STAGE } from '../stager';
import { Arriving } from '../staging';
import { Unlock } from '../unlock';
import { useBuilt, useLands } from './land-assets';
import { createCreekMaterial, createLavaMaterial } from './land-fluids';
import { createBuiltMaterial, createGroundMaterial, createPlantMaterial, shadeTexture } from './land-material';
import { landGeometry, plantGeometry, plantMesh, quiet } from './land-meshes';
import { LAND_PALETTES } from './land-palettes';

/**
 * An island as it is drawn: its ground, everything built on it and everything that grows, all read from the app's files (land-assets.ts; made
 * by scripts/art/land) and drawn with three materials (land-material.ts). The islets of levels 5 and 6 are pieces of the same land that rise
 * from the sea when they are earned. What an island has besides (a boat, a wreck, a crater's steam) goes in `children`.
 */
type Piece = { ground: BufferGeometry; shade: LandShade; plants: { name: string; geometry: BufferGeometry; list: LandList }[]; built: Record<string, BufferGeometry> };

/** The piece of land called `name` ('land', or an islet's 'land5'), with what grows on it and the built meshes asked for, a part at a time. */
function* pieceOf(land: LandReader, plants: LandReader, name: string, built: readonly string[]): Generator<void, Piece, void> {
  const piece: Piece = { ground: landGeometry(land.mesh(name)), shade: land.shade(name), plants: [], built: {} };
  yield;
  for (const key of built) { piece.built[key] = landGeometry(land.mesh(key)); yield; }
  for (const key of land.lists) {
    const [of, plant] = key.split(':');
    if (of !== name) continue;
    piece.plants.push({ name: plant, geometry: plantGeometry(plants, plant), list: land.list(key) });
    yield;
  }
  return piece;
}

/** The built meshes of an island that stand still on it (the rest are placed by whoever draws them). */
const STANDING = ['built', 'steamer', 'lava', 'pool'];

function meshesOf(piece: Piece, shape: IslandShape, ocean: OceanUniforms) {
  const texture = shadeTexture(piece.shade), materials: Material[] = [], group = new Group(), instanced: InstancedMesh[] = [];
  const own = <M extends Material>(material: M) => { materials.push(material); return material; };
  group.add(quiet(new Mesh(piece.ground, own(createGroundMaterial(ocean, LAND_PALETTES[shape], { texture, area: piece.shade.area }))), `${shape}-ground`));
  if (piece.plants.length) {
    const material = own(createPlantMaterial(ocean));
    for (const { name, geometry, list } of piece.plants) { const mesh = plantMesh(geometry, material, list); mesh.name = `${shape}-${name}`; instanced.push(mesh); group.add(mesh); }
  }
  const built = Object.entries(piece.built);
  if (built.length) {
    const material = own(createBuiltMaterial(ocean));
    for (const [name, geometry] of built) group.add(quiet(new Mesh(geometry, name === 'lava' ? own(createLavaMaterial(ocean)) : name === 'pool' ? own(createCreekMaterial(ocean)) : material), `${shape}-${name}`));
  }
  return { group, dispose: () => disposeAll(texture, materials, instanced) };
}
function disposeAll(texture: DataTexture, materials: readonly Material[], instanced: readonly InstancedMesh[]) {
  texture.dispose();
  for (const material of materials) material.dispose();
  // (its own buffers of places and colours; the plant's geometry is shared)
  for (const mesh of instanced) mesh.dispose();
}

function Land({ shape, name, land, plants }: { shape: IslandShape; name: string; land: LandReader | null; plants: LandReader | null }) {
  const ocean = useContext(OceanContext);
  const piece = useBuilt(`${shape}:${name}`, STAGE.coast, land && plants && (() => pieceOf(land, plants, name, name === 'land' ? land.meshes.filter((key) => STANDING.includes(key)) : [])));
  const made = useMemo(() => piece && meshesOf(piece, shape, ocean ?? createOceanUniforms()), [piece, shape, ocean]);
  useEffect(() => () => made?.dispose(), [made]);
  return made && <primitive object={made.group} />;
}

export function IslandLand({ shape, level, children }: { shape: IslandShape; level: number; children?: ReactNode }) {
  const lands = useLands(shape, 'plants'), land = lands?.[0] ?? null, plants = lands?.[1] ?? null;
  return <Arriving>
    <Land shape={shape} name="land" land={land} plants={plants} />
    {islets(6, shape).map((_, i) => <Unlock key={i} at={5 + i} level={level} kind="rise"><Land shape={shape} name={`land${5 + i}`} land={land} plants={plants} /></Unlock>)}
    {children}
  </Arriving>;
}

/** A plant or two of an island's own that comes with a level (its list's name in the island's file), growing in where it stands. */
export function Gift({ shape, name, at, level }: { shape: IslandShape; name: string; at: number; level: number }) {
  const ocean = useContext(OceanContext), lands = useLands(shape, 'plants');
  const made = useMemo(() => {
    if (!lands || !lands[0].lists.includes(name)) return null;
    const list = lands[0].list(name), [x, y, z] = list.values, material = createPlantMaterial(ocean ?? createOceanUniforms());
    // (made about its own foot, so that it grows from there)
    for (let i = 0; i < list.values.length; i += list.stride) { list.values[i] -= x; list.values[i + 1] -= y; list.values[i + 2] -= z; }
    return { at: [x, y, z] as const, material, mesh: plantMesh(plantGeometry(lands[1], name.split(':')[1]), material, list) };
  }, [lands, name, ocean]);
  useEffect(() => () => { made?.material.dispose(); made?.mesh.dispose(); }, [made]);
  return made && <group position={made.at}><Unlock at={at} level={level} kind="grow"><primitive object={made.mesh} /></Unlock></group>;
}

/** Something of an island's that floats (its mesh in the island's file), riding the waves where it is moored. */
export function Afloat({ shape, name, x, y, z, heading }: { shape: IslandShape; name: string; x: number; y: number; z: number; heading: number }) {
  const ocean = useContext(OceanContext), lands = useLands(shape), group = useRef<Group>(null);
  const geometry = useBuilt(`${shape}:${name}`, STAGE.coast, lands && function* () { return landGeometry(lands[0].mesh(name)); });
  const mesh = useMemo(() => geometry && quiet(new Mesh(geometry, createBuiltMaterial(ocean ?? createOceanUniforms())), `${shape}-${name}`), [geometry, ocean, shape, name]);
  useEffect(() => () => (mesh?.material as Material | undefined)?.dispose(), [mesh]);
  useFrame(() => {
    if (!group.current) return;
    const t = ocean?.uOceanTime.value ?? 0;
    group.current.position.y = y + .006 * Math.sin(t * .9) + .003 * Math.sin(t * 1.7 + 1);
    group.current.rotation.set(.045 * Math.sin(t * .8 + .6), heading + .05 * Math.sin(t * .23), .03 * Math.sin(t * 1.05));
  });
  return <group ref={group} position={[x, y, z]} rotation-y={heading}>{mesh && <primitive object={mesh} />}</group>;
}
