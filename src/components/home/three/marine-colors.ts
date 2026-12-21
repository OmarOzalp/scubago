import { BufferAttribute, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshLambertMaterial, SRGBColorSpace, type BufferGeometry, type Color, type InterleavedBufferAttribute, type Mesh, type Object3D, type Side, type Texture } from 'three';
import { readSkin, type SkinInfo } from '@/lib/marine-skin';
import { ANIMAL_LOOK, lookUniform, shadeCloseUp, type AnimalLook } from './animal-shading';

/** The close-up's program (animalMaterial): one for every animal, out of the water. */
export const CLOSE_UP_KEY = 'marine-animal-v2';

/**
 * Gives every mesh under `root` vertex colors with an alpha: white and opaque where it had none (the eyes of the first three
 * models, and their bodies), an alpha of 1 added where it had red, green and blue only (almost every model), and the golden
 * jellyfish's own alphas left as they are. three.js links a program for each combination of "has vertex colors" and "has an
 * alpha in them", so with models in all three states every scene linked three programs for its animals, each of the biggest
 * shaders in the app; now all of them share one. The picture is the same: a color multiplied by white, and an alpha by 1, is
 * what it was (exactly: normalized white and opaque are 1.0).
 *
 * Done once for each parsed model (marine-loader.ts), before its materials are made with `vertexColors` on. The arrays keep
 * their kind (16-bit normalized stays 16-bit normalized), so a model costs two more bytes a vertex at most.
 */
export function standardizeVertexColors(root: Object3D): void {
  const done = new Set<BufferGeometry>();
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || done.has(mesh.geometry)) return;
    const geometry = mesh.geometry;
    done.add(geometry);
    const color = geometry.attributes.color as BufferAttribute | InterleavedBufferAttribute | undefined;
    if (color && color.itemSize === 4) return;
    const count = geometry.attributes.position.count;
    // (a parsed model's colors are 16-bit normalized, usually inside an interleaved buffer: the raw numbers are copied out of it as they are)
    const short = !color || (color.array instanceof Uint16Array && color.normalized);
    const white = short ? 65535 : 1;
    const array = short ? new Uint16Array(count * 4) : new Float32Array(count * 4);
    array.fill(white);
    if (color) {
      const interleaved = (color as InterleavedBufferAttribute).isInterleavedBufferAttribute === true;
      const stride = interleaved ? (color as InterleavedBufferAttribute).data.stride : 3, offset = interleaved ? (color as InterleavedBufferAttribute).offset : 0;
      for (let i = 0; i < count; i++) {
        // (the raw numbers of a 16-bit normalized color are copied as they are; any other kind is read as the float it is)
        if (short) { const a = color.array as Uint16Array, at = i * stride + offset; array[i * 4] = a[at]; array[i * 4 + 1] = a[at + 1]; array[i * 4 + 2] = a[at + 2]; }
        else { array[i * 4] = color.getX(i); array[i * 4 + 1] = color.getY(i); array[i * 4 + 2] = color.getZ(i); }
      }
    }
    geometry.setAttribute('color', new BufferAttribute(array, 4, short));
  });
}

/** A picture for an animal's skin from its pixels (RGBA bytes as the screen shows them, row by row). */
function skinTexture(pixels: Uint8Array<ArrayBuffer>, width: number, height: number) {
  const texture = new DataTexture(pixels, width, height);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

let plain: Texture | undefined;
/** A white pixel: the skin of whatever has none of its own (the first three models, the reef's rocks), so that all of them share one program. */
export const plainSkin = () => plain ??= skinTexture(new Uint8Array(4).fill(255), 1, 1);

/** A model's painted skin (marine-skin.ts), from the bytes its file carries. */
export const paintedSkin = (bytes: Uint8Array, info: SkinInfo): Texture => skinTexture(readSkin(bytes, info) as Uint8Array<ArrayBuffer>, info.width, info.height);

/**
 * The skin's colour at each corner of a mesh, times the corner's own: linear light, three numbers a corner (what the averages an animal's
 * grade works about are taken over: underwater-material.ts). Null for a mesh with no colours.
 */
export function skinColors(geometry: BufferGeometry, map: Texture | null | undefined): Float32Array | null {
  const color = geometry.attributes.color, uv = geometry.attributes.uv;
  if (!color) return null;
  const out = new Float32Array(color.count * 3), image = map?.image as { data?: Uint8Array; width: number; height: number } | undefined;
  for (let i = 0; i < color.count; i++) {
    let r = 1, g = 1, b = 1;
    if (image?.data && uv) {
      const x = Math.min(image.width - 1, Math.floor(uv.getX(i) * image.width)), y = Math.min(image.height - 1, Math.floor(uv.getY(i) * image.height)), at = (y * image.width + x) * 4;
      r = LINEAR[image.data[at]]; g = LINEAR[image.data[at + 1]]; b = LINEAR[image.data[at + 2]];
    }
    out[i * 3] = color.getX(i) * r; out[i * 3 + 1] = color.getY(i) * g; out[i * 3 + 2] = color.getZ(i) * b;
  }
  return out;
}
/** A byte as the screen shows it, as linear light. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= .04045 ? i / 255 / 12.92 : ((i / 255 + .055) / 1.055) ** 2.4));

/**
 * The material a parsed model's meshes are given in place of the glTF's: diffuse shading, its painted skin (`skin`) and vertex colors (every mesh has them now,
 * see above), and what of the glTF material Lambert has too, with the animals' own light (animal-shading.ts: wrapped diffuse,
 * counter-shading, the species' sheen in `look`, and a rim). The look is kept in `userData`, so the copies the water makes of it
 * (prepareUnderwater) keep it too. Made here so that the warm-up (warm-up.ts) draws its stand-in animal with exactly the same.
 */
export function animalMaterial(source: { color: Color; side: Side; transparent: boolean; opacity: number; alphaTest: number; depthWrite: boolean; depthTest: boolean }, look: AnimalLook = ANIMAL_LOOK, skin: Texture = plainSkin()) {
  const material = new MeshLambertMaterial({
    color: source.color, vertexColors: true, map: skin, side: source.side, opacity: source.opacity,
    // (blended, in one pass, so that a skin's clear fins show the water through them: every animal alike, for one program)
    transparent: true, forceSinglePass: true,
    // (and what is clear all through, round a seadragon's painted leaves, is not there at all)
    alphaTest: Math.max(source.alphaTest, .04), depthWrite: source.depthWrite, depthTest: source.depthTest,
  });
  material.userData.animalLook = look;
  // As drawn in the close-up, on /inspect's stage (animal-shading.ts, shadeCloseUp; in a scene the water's copy replaces this): one program
  // for every animal, the look per material. (v2: keyed by the key light, with the rim and the stage's slow caustics; v1 was lit by the sun alone.)
  material.onBeforeCompile = (shader) => shadeCloseUp(shader, lookUniform(material.userData));
  material.customProgramCacheKey = () => CLOSE_UP_KEY;
  return material;
}
