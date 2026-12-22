/**
 * The colour of each model's back as the camera sees it from above, for the casting director (src/lib/marine-vividness.ts, docs/island-cast.md):
 *
 *   npx tsx scripts/art/back-colour.ts      (measures every model and writes BACK_COLOUR; run it when a model's art changes)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { readSkin, type SkinInfo } from '../../src/lib/marine-skin';

type Gltf = {
  accessors: { bufferView: number; byteOffset?: number; componentType: number; type: string; count: number; normalized?: boolean }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material?: number }[] }[];
  materials?: { extras?: { skin?: SkinInfo & { bufferView: number } } }[];
};
const linear = (c: number) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), screen = (c: number) => (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);

/** The mean colour (sRGB, 0 to 1) of the painted skin over the faces turned up (normal y over .6), by area. Null for a model with no skin (the family stand-ins). */
export function measureBack(file: string): [number, number, number] | null {
  const glb = readFileSync(file), length = glb.readUInt32LE(12), json: Gltf = JSON.parse(glb.subarray(20, 20 + length).toString()), bin = 20 + length + 8;
  const read = (index: number, i: number, k: number) => {
    const accessor = json.accessors[index], view = json.bufferViews[accessor.bufferView];
    const size = ({ 5126: 4, 5125: 4, 5123: 2, 5122: 2, 5121: 1, 5120: 1 } as Record<number, number>)[accessor.componentType];
    const width = ({ VEC4: 4, VEC3: 3, VEC2: 2, SCALAR: 1 } as Record<string, number>)[accessor.type];
    const at = bin + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0) + i * (view.byteStride || width * size) + k * size, share = accessor.normalized;
    switch (accessor.componentType) {
      case 5126: return glb.readFloatLE(at);
      case 5125: return glb.readUInt32LE(at);
      case 5123: return glb.readUInt16LE(at) / (share ? 65535 : 1);
      case 5122: return share ? Math.max(-1, glb.readInt16LE(at) / 32767) : glb.readInt16LE(at);
      case 5121: return glb[at] / (share ? 255 : 1);
      default: return share ? Math.max(-1, glb.readInt8(at) / 127) : glb.readInt8(at);
    }
  };
  const sum = [0, 0, 0]; let whole = 0;
  for (const mesh of json.meshes) for (const { attributes, indices, material } of mesh.primitives) {
    const skin = json.materials?.[material ?? 0]?.extras?.skin;
    if (!skin || attributes.TEXCOORD_0 === undefined) continue;
    const view = json.bufferViews[skin.bufferView], start = bin + (view.byteOffset ?? 0), texels = readSkin(new Uint8Array(glb.subarray(start, start + view.byteLength)), skin);
    const corners = indices === undefined ? json.accessors[attributes.POSITION].count : json.accessors[indices].count;
    for (let t = 0; t + 2 < corners; t += 3) {
      const ids = [t, t + 1, t + 2].map((c) => (indices === undefined ? c : read(indices, c, 0))), p = ids.map((i) => [0, 1, 2].map((k) => read(attributes.POSITION, i, k)));
      const a = p[1].map((v, k) => v - p[0][k]), b = p[2].map((v, k) => v - p[0][k]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], area = Math.hypot(...n);
      if (!area || n[1] / area < .6) continue;
      const uv = ids.map((i) => [read(attributes.TEXCOORD_0, i, 0), read(attributes.TEXCOORD_0, i, 1)]);
      // (at its middle and three places round it: a face carries many texels)
      for (const w of [[1 / 3, 1 / 3, 1 / 3], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]]) {
        const x = Math.floor(w.reduce((s, v, i) => s + v * uv[i][0], 0) * skin.width), y = Math.floor(w.reduce((s, v, i) => s + v * uv[i][1], 0) * skin.height);
        const at = (Math.min(skin.height - 1, Math.max(0, y)) * skin.width + Math.min(skin.width - 1, Math.max(0, x))) * 4, there = area * texels[at + 3] / 255;
        for (let k = 0; k < 3; k++) sum[k] += there * linear(texels[at + k] / 255);
        whole += there;
      }
    }
  }
  return whole ? sum.map((c) => screen(c / whole)) as [number, number, number] : null;
}

function main() {
  const root = resolve(dirname(process.argv[1]), '../..'), models = join(root, 'assets/models/marine'), file = join(root, 'src/lib/marine-vividness.ts');
  const rows = readdirSync(models).filter((f) => f.endsWith('.glb')).flatMap((f) => { const back = measureBack(join(models, f)); return back ? [[f.slice(0, -4), back] as const] : []; });
  const strength = (c: readonly number[]) => Math.max(...c) - Math.min(...c);
  rows.sort((a, b) => strength(a[1]) - strength(b[1]));
  const lines: string[] = [];
  for (const [name, back] of rows) {
    const entry = `${/-/.test(name) ? `'${name}'` : name}: '#${back.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}',`;
    if (lines.length && lines[lines.length - 1].length + entry.length < 150) lines[lines.length - 1] += ` ${entry}`; else lines.push(`  ${entry}`);
  }
  const text = readFileSync(file, 'utf8'), head = 'export const BACK_COLOUR: Readonly<Partial<Record<MarineModel, string>>> = {\n', from = text.indexOf(head) + head.length;
  writeFileSync(file, text.slice(0, from) + lines.join('\n') + '\n' + text.slice(text.indexOf('};', from)));
  console.log(`${rows.length} models measured`);
}
if (/back-colour\.ts$/.test(process.argv[1] ?? '')) main();
