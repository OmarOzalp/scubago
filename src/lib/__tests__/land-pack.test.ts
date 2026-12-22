import { describe, expect, test } from '@jest/globals';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { outlinePoints, shoreDistance, type IslandShape } from '../island-outline';
import { readLandPack, STEP, writeLandPack, type LandPack } from '../land-pack';
import { coralHeads } from '../reef-coast';
import { seagrassTufts } from '../seagrass';

const FOLDER = join(process.cwd(), 'assets/baked/land'), read = (name: string) => readLandPack(readFileSync(join(FOLDER, `${name}.bin`)));
const compress = (bytes: Uint8Array) => new Uint8Array(deflateRawSync(bytes));

describe('a land pack', () => {
  const pack: LandPack = {
    meshes: { rock: { position: Float32Array.of(0, 0, 0, 1.5, -2.25, 3, -4, .125, 0), normal: Int8Array.of(0, 127, 0, -127, 0, 0, 0, 0, 127), color: Uint8Array.of(0, 255, 10, 0, 255, 0, 20, 255, 128, 128, 30, 7), index: Uint16Array.of(0, 1, 2, 2, 1, 0) } },
    lists: { 'land:palm': { stride: 2, values: Float32Array.of(1, -2, 3.5, 0) } },
    shades: { land: { columns: 2, rows: 2, area: [-1, -2, 3, 4], data: Uint8Array.of(255, 0, 0, 255, 128, 64, 1, 254) } },
  };
  test('gives back what was put in it', () => {
    const back = readLandPack(writeLandPack(pack, compress)), mesh = back.mesh('rock');
    mesh.position.forEach((v, i) => expect(Math.abs(v - pack.meshes.rock.position[i])).toBeLessThanOrEqual(STEP));
    expect([...mesh.normal]).toEqual([...pack.meshes.rock.normal]);
    expect([...mesh.color]).toEqual([...pack.meshes.rock.color]);
    expect([...mesh.index]).toEqual([...pack.meshes.rock.index]);
    expect([...back.list('land:palm').values]).toEqual([1, -2, 3.5, 0]);
    expect(back.shade('land')).toEqual(pack.shades.land);
    expect(() => back.mesh('tree')).toThrow('no tree');
  });
  test('is refused when it is something else, or cut short', () => {
    const bytes = writeLandPack(pack, compress);
    expect(() => readLandPack(Uint8Array.of(1, 2, 3))).toThrow('Not a land pack');
    expect(() => readLandPack(new Uint8Array(64))).toThrow('Not a land pack');
    expect(() => readLandPack(bytes.slice(0, bytes.length - 4)).shade('land')).toThrow();
  });
});

describe('the land shipped with the app', () => {
  const plants = read('plants');
  test('is small: every island, plant and coral in less than a megabyte and a quarter', () => {
    const files = readdirSync(FOLDER);
    expect(files.sort()).toEqual(['cays', 'corals', 'kelp', 'mangrove', 'plants', 'reef', 'seagrass', 'volcanic', 'wreck'].map((name) => `${name}.bin`));
    expect(files.reduce((sum, file) => sum + statSync(join(FOLDER, file)).size, 0)).toBeLessThan(1.25 * 1024 * 1024);
  });
  test.each(['reef', 'kelp', 'volcanic', 'mangrove', 'wreck'] as IslandShape[])('%s: its ground covers its outline and stops at its shore, and all that grows on it is a plant there is, standing on land', (shape) => {
    const land = read(shape), { position, index } = land.mesh('land');
    expect(index.length / 3).toBeLessThan(40000);
    for (const i of index) if (i >= position.length / 3) throw new Error('an index past the last corner');
    const shore = new Float32Array(outlinePoints(12, shape).flatMap(([x, y]) => [x, -y])), inside = (x: number, z: number) => -shoreDistance([shore], x, z);
    // (no island reaches out into the water its animals swim in: rocks and columns stand just off it)
    let far = 0;
    for (let i = 0; i < position.length; i += 3) far = Math.max(far, -inside(position[i], position[i + 2]));
    expect(far).toBeLessThan(.8);
    for (const [name, group] of [['land', 0], ['land5', 5], ['land6', 6]] as const) {
      expect(land.meshes).toContain(name);
      expect(land.shades).toContain(name);
      const { columns, rows, data } = land.shade(name);
      expect(data.length).toBe(columns * rows * 2);
      for (const key of land.lists.filter((list) => list.startsWith(`${name}:`))) {
        expect(plants.meshes).toContain(key.split(':')[1]);
        const { stride, values } = land.list(key);
        expect(stride).toBe(8);
        if (group === 0) for (let o = 0; o < values.length; o += stride) expect(inside(values[o], values[o + 2])).toBeGreaterThan(-.1);
      }
    }
    expect(land.shades.length).toBe(3);
  });
  test('the corals and the seagrass stand where the reef and the meadows have them, at every level', () => {
    const corals = read('corals'), seagrass = read('seagrass');
    for (let level = 1; level <= 6; level++) {
      const lists = corals.lists.filter((key) => key.startsWith(`${level}:`)), placed = lists.flatMap((key) => { const { stride, values } = corals.list(key); return Array.from({ length: values.length / stride }, (_, i) => [values[i * stride], values[i * stride + 2]]); });
      const heads = coralHeads(level).map((head) => [head.x, head.z]), order = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1];
      expect(placed).toHaveLength(heads.length);
      placed.sort(order); heads.sort(order);
      placed.forEach(([x, z], i) => { expect(Math.abs(x - heads[i][0]) + Math.abs(z - heads[i][1])).toBeLessThan(.002); });
      for (const key of lists) expect(corals.meshes).toContain(key.split(':')[1]);
      expect(seagrass.list(`${level}`).values.length / 6).toBe(seagrassTufts(level).length);
    }
  });
  test('the reef has its boat, the palm of level 4 and its jetty; the wreck, the lava and the creek are there', () => {
    expect(read('reef').meshes).toEqual(expect.arrayContaining(['built', 'boat']));
    expect(read('reef').lists).toContain('gift:palmB');
    expect(read('wreck').meshes).toEqual(expect.arrayContaining(['steamer', 'sunken', 'built']));
    expect(read('volcanic').meshes).toContain('lava');
    expect(read('mangrove').meshes).toContain('pool');
  });
});
