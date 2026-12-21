import { useContext, useEffect, useMemo } from 'react';
import { Group, Mesh, type BufferGeometry } from 'three';
import type { Bank } from '@/lib/banks';
import type { LandList, LandReader, LandShade } from '@/lib/land-pack';
import { OCEAN } from '@/lib/ocean';
import { useBuilt, useLands } from './land/land-assets';
import { createGroundMaterial, createPlantMaterial, shadeTexture } from './land/land-material';
import { landGeometry, plantGeometry, plantMesh, quiet } from './land/land-meshes';
import { LAND_PALETTES } from './land/land-palettes';
import { OceanContext } from './ocean-context';
import { createOceanUniforms, type OceanUniforms } from './ocean-mesh';
import { STAGE } from './stager';

/**
 * What breaks the surface of the archipelago's bank between the islands (banks.ts): small cays of bare white sand out on its flanks, some
 * with a few palms, and dark rocks standing seaward of them. One cay and one stand of rocks (made with the islands' land: scripts/art/land/
 * islets.ts), set down again and again, each at its own size and turn.
 */
type Parts = { cay: BufferGeometry; cayShade: LandShade; rocks: BufferGeometry; rockShade: LandShade; plants: { name: string; list: LandList }[] };
function* partsOf(cays: LandReader): Generator<void, Parts, void> {
  const cay = landGeometry(cays.mesh('cay')), rocks = landGeometry(cays.mesh('rocks'));
  yield;
  return { cay, rocks, cayShade: cays.shade('cay'), rockShade: cays.shade('rocks'), plants: cays.lists.map((key) => ({ name: key.split(':')[1], list: cays.list(key) })) };
}
const SEA = OCEAN.surfaceLevel;
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Where each cay stands: scaled about the sea's level from the one that was made (.5 out from its middle to its shore). */
const placesOf = (bank: Bank) => bank.cays.map((cay, i) => ({ x: cay.x, z: cay.z, size: cay.radius * 2, turn: hash(i, 2) * Math.PI * 2, palm: cay.palm }));

/** The cays' plants together, a list for each kind: every cay's own, moved, turned and sized with it. */
function plantsOf(parts: Parts, bank: Bank) {
  const places = placesOf(bank);
  return parts.plants.map(({ name, list: { stride, values } }) => {
    const all: number[] = [];
    for (const { x, z, size, turn, palm } of places) {
      if (!palm && name.startsWith('palm')) continue;
      const c = Math.cos(turn), s = Math.sin(turn);
      for (let o = 0; o < values.length; o += stride) {
        const px = values[o] * size, pz = values[o + 2] * size;
        all.push(x + px * c + pz * s, SEA + (values[o + 1] - SEA) * size, z - px * s + pz * c, values[o + 3] * Math.min(1.1, size + .15), values[o + 4] + turn, values[o + 5], values[o + 6], values[o + 7]);
      }
    }
    return { name, list: { stride, values: Float32Array.from(all) } };
  }).filter(({ list }) => list.values.length);
}

function seaOf(parts: Parts, plants: LandReader, bank: Bank, ocean: OceanUniforms) {
  const group = new Group(), shades = [shadeTexture(parts.cayShade), shadeTexture(parts.rockShade)];
  const sand = createGroundMaterial(ocean, LAND_PALETTES.reef, { texture: shades[0], area: parts.cayShade.area }), stone = createGroundMaterial(ocean, LAND_PALETTES.kelp, { texture: shades[1], area: parts.rockShade.area }), leaf = createPlantMaterial(ocean);
  const set = (geometry: BufferGeometry, material: typeof sand, x: number, z: number, size: number, turn: number, name: string) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, SEA * (1 - size), z); mesh.rotation.y = turn; mesh.scale.setScalar(size);
    group.add(quiet(mesh, name));
  };
  for (const { x, z, size, turn } of placesOf(bank)) set(parts.cay, sand, x, z, size, turn, 'bank-cay');
  bank.rocks.forEach((rock, i) => set(parts.rocks, stone, rock.x, rock.z, rock.size * 2.6, hash(i, 5) * 6, 'bank-rocks'));
  const grown = plantsOf(parts, bank).map(({ name, list }) => plantMesh(plantGeometry(plants, name), leaf, list));
  if (grown.length) group.add(...grown);
  return { group, dispose: () => { for (const each of [...shades, sand, stone, leaf]) each.dispose(); for (const mesh of grown) mesh.dispose(); } };
}

export function ArchipelagoSea({ bank }: { bank: Bank }) {
  const ocean = useContext(OceanContext), lands = useLands('cays', 'plants');
  const parts = useBuilt('cays', STAGE.props, lands && (() => partsOf(lands[0])));
  const made = useMemo(() => parts && lands && seaOf(parts, lands[1], bank, ocean ?? createOceanUniforms()), [parts, lands, bank, ocean]);
  useEffect(() => () => made?.dispose(), [made]);
  return made && <primitive object={made.group} />;
}
