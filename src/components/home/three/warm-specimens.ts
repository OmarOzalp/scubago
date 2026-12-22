import {
  Bone, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, FrontSide, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshLambertMaterial, Scene, Skeleton, SkinnedMesh, Uint16BufferAttribute,
  type Light, type Material, type Object3D,
} from 'three';
import { ambientSpecimen } from './ambient-fish';
import { createKelpMaterial } from './kelp-forest';
import { animalMaterial } from './marine-colors';
import { createLiteOceanMaterial, createOceanUniforms, createSeabedMaterial, createWaterMaterial, type OceanUniforms } from './ocean-mesh';
import { submerge } from './islet-material';
import { createSchoolMaterial } from './school-material';
import { createSeagrassMaterial } from './seagrass-meadow';
import { FLOOR_BIAS, prepareUnderwater } from './underwater-material';
import { createTunaGeometry } from './tuna-geometry';
import { createCreekMaterial, createLavaMaterial } from './land/land-fluids';
import { createBuiltMaterial, createGroundMaterial, createPlantMaterial, shadeTexture } from './land/land-material';
import { LAND_PALETTES } from './land/land-palettes';
import { createNightLights } from './night-lights';
import { createFlock } from './seabirds';
import { createSteamMaterial } from './volcano-air';
import type { WarmKind } from './warm-kinds';

export type SpecimenContext = {
  /** The scene's water: stand-ins share it, as the real materials do (a program does not depend on its values, but on the code built from them). */
  ocean: OceanUniforms; lite: boolean;
  /** How many waters the ocean's field blends (its `field.habitats.length`): the ocean's code depends on it. */
  waters: number;
};

/** A triangle with what a program looks at: normals, colors (none, red-green-blue, or red-green-blue-alpha), and the weights of a skin. */
function triangle(colors: 0 | 3 | 4, skin = false) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  geometry.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  if (colors === 3) geometry.setAttribute('color', new Float32BufferAttribute(new Array(9).fill(1), 3));
  if (colors === 4) geometry.setAttribute('color', new BufferAttribute(new Uint16Array(12).fill(65535), 4, true));
  if (skin) {
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(new Array(12).fill(0), 4));
    geometry.setAttribute('skinWeight', new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  }
  return geometry;
}
/** The water's surface has positions alone (a program looks at which attributes a geometry has: normals among them, which the seabed has). */
const bare = () => { const geometry = new BufferGeometry(); geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); return geometry; };
const mesh = (material: Material, geometry = triangle(3)) => new Mesh(geometry, material);
const lambert = (side: typeof FrontSide | typeof DoubleSide) => new MeshLambertMaterial({ vertexColors: true, side });
const reefLook = (seabed: number) => ({ bias: FLOOR_BIAS, seabed });
/** An island's land (land/land-material.ts): its ground, what grows on it (instanced, each its own colour) and what is built. Every island's is the same three programs, whatever its colours. */
function land(ocean: OceanUniforms) {
  const shade = { texture: shadeTexture({ columns: 1, rows: 1, area: [0, 0, 1, 1], data: new Uint8Array([255, 255]) }), area: [0, 0, 1, 1] as const };
  const plant = new InstancedMesh(triangle(4), createPlantMaterial(ocean), 1);
  plant.setColorAt(0, new Color('#ffffff'));
  return [mesh(createGroundMaterial(ocean, LAND_PALETTES.reef, shade), triangle(4)), plant, mesh(createBuiltMaterial(ocean), triangle(4))];
}

/** What a kind draws with: the stand-ins' roots, and whatever must stay alive for as long as the programs are wanted. */
const SPECIMENS: Record<WarmKind, (context: SpecimenContext) => Object3D[]> = {
  ocean: ({ ocean, lite, waters }) => (lite
    ? [mesh(createLiteOceanMaterial(ocean), bare())]
    : [mesh(createSeabedMaterial(ocean, waters), triangle(0)), mesh(createWaterMaterial(ocean, waters), bare())]),
  coast: ({ ocean }) => land(ocean),
  lava: ({ ocean }) => [mesh(createLavaMaterial(ocean), triangle(4))],
  creek: ({ ocean }) => [mesh(createCreekMaterial(ocean), triangle(4))],
  animals: ({ ocean, lite }) => {
    // A skinned mesh with the colors of a parsed model (marine-loader.ts): red, green, blue and alpha, two-sided.
    const body = new SkinnedMesh(triangle(4, true), animalMaterial({ color: new Color('#ffffff'), side: DoubleSide, transparent: false, opacity: 1, alphaTest: 0, depthWrite: true, depthTest: true }));
    const bone = new Bone();
    body.add(bone);
    body.bind(new Skeleton([bone]));
    const root = new Group();
    root.add(body);
    prepareUnderwater(root, ocean, lite);
    return [root];
  },
  reef: ({ ocean, lite }) => {
    // Rocks and anemones (one-sided); corals, the sunken wreck and the small life's homes (two-sided).
    const made = [lambert(FrontSide), lambert(DoubleSide)].map((material, i) => {
      const part = mesh(material);
      prepareUnderwater(part, ocean, lite, reefLook([.45, .25][i]));
      material.dispose();
      return part;
    });
    return made;
  },
  anemone: ({ ocean, lite }) => {
    // The anemones: smooth, one-sided, their own program for the sway (and the sway's two attributes).
    const material = lambert(FrontSide), geometry = triangle(3);
    geometry.setAttribute('aSway', new Float32BufferAttribute([0, 0, 1], 1));
    geometry.setAttribute('aPhase', new Float32BufferAttribute([0, 0, 0], 1));
    const part = mesh(material, geometry);
    prepareUnderwater(part, ocean, lite, { ...reefLook(.1), sway: true });
    material.dispose();
    return [part];
  },
  kelp: ({ ocean, lite }) => [mesh(createKelpMaterial(ocean, lite))],
  seagrass: ({ ocean, lite }) => [mesh(createSeagrassMaterial(ocean, lite))],
  // (an instanced mesh, as the volcano's: each puff an instance with its own opacity)
  steam: () => { const puff = triangle(0); puff.setAttribute('aPuff', new InstancedBufferAttribute(new Float32Array(1), 1)); return [new InstancedMesh(puff, createSteamMaterial(), 1)]; },
  school: ({ ocean, lite }) => [new InstancedMesh(createTunaGeometry(lite), createSchoolMaterial(ocean, lite), 1)],
  ambient: ({ ocean, lite }) => [ambientSpecimen(ocean, lite)],
  birds: ({ ocean }) => [createFlock('reef', ocean).mesh, createNightLights('reef', ocean).mesh],
  islet: ({ ocean, lite }) => {
    // An islet's own materials, made to look under water as it rises: copies of the land's.
    const root = new Group();
    root.add(...land(ocean).slice(0, 2));
    submerge(root, ocean, lite);
    return [root];
  },
};

/**
 * The stand-ins for `kinds`, one group of them for each kind (so that they can be compiled and drawn kind by kind). Nothing here is ever drawn
 * for real, and none of it is disposed: a program lives as long as one material that uses it does, so these stay with the renderer (warm-up.tsx
 * holds them) to keep what they linked for the scene's own.
 */
export function buildSpecimens(kinds: readonly WarmKind[], context: Partial<SpecimenContext> & { lite: boolean }): Map<WarmKind, Group> {
  const full: SpecimenContext = { ocean: context.ocean ?? createOceanUniforms(), lite: context.lite, waters: Math.max(1, context.waters ?? 1) };
  const groups = new Map<WarmKind, Group>();
  for (const kind of kinds) {
    const group = new Group();
    for (const object of SPECIMENS[kind](full)) group.add(object);
    groups.set(kind, group);
  }
  return groups;
}

/**
 * What to draw once, off to one side, so that a driver that finishes building a program only when it first draws with it (an emulated or a
 * tile-based GPU often does) has done so too: the stand-ins, far outside the view (never culled by three.js, always clipped by the GPU, so no
 * pixel changes), under copies of the scene's lights (a program is made for the lights it is drawn under).
 */
export function offscreen(scene: Object3D, root: Group): Scene {
  const holder = new Scene();
  scene.traverse((object) => { if ((object as Light).isLight) holder.add(object.clone()); });
  root.position.set(1e6, 0, 0);
  root.traverse((object) => { object.frustumCulled = false; });
  holder.add(root);
  return holder;
}
