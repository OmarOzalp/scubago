import {
  BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, Float32BufferAttribute, LinearFilter, Matrix4, Mesh, RGBAFormat, ShaderMaterial,
  Uint16BufferAttribute, UnsignedByteType, Vector2, Vector3, Vector4, type Camera,
} from 'three';
import type { Habitat } from '@/lib/home';
import { OCEAN, SLOPE_STRIDE, valueNoise, waterAbsorption, waveTerms, type OceanConfig } from '@/lib/ocean';
import type { OceanIsland } from '@/lib/seabed';
import { DEPTH, depthTexels, OCEAN_REGIONS, waterVertices } from '@/lib/seabed-depth';
import type { WaterExtent } from '@/lib/seabed-lattice';
import { animalKeyInView } from './animal-shading';
import { createRippleMap } from './ocean-ripples';
import { holdStill } from './static-matrix';

/**
 * The ocean around the islands: a low-poly water surface displaced by several
 * wave layers, a seabed that rises into a turquoise shelf around each island, and
 * the uniforms the swimming animals share so they tint and wobble with the same water.
 *
 * One ocean holds every island in view (one on Home's card, the whole archipelago in
 * the explorer: `OceanIsland`). Each island's water has its own palette, blending into
 * its neighbours' across the open water between them (the region map).
 *
 * Cost: waves are evaluated per vertex (about 2k vertices around one island); each
 * surface pixel does a depth and a region lookup and a few lighting terms. No render
 * targets, depth textures or post-processing.
 */

/** How many different waters (palettes) one ocean blends (seabed-depth.ts). */
export { OCEAN_REGIONS };
/** The palette colors each region carries (see regionGlsl), in order, and their names there (`patch` is reserved in GLSL ES 3). */
const REGION_COLORS = ['shallow', 'mid', 'deep', 'sandShallow', 'sandWet', 'patch', 'sky'] as const;
const REGION_NAMES = ['shallow', 'mid', 'deep', 'sandShallow', 'sandWet', 'seagrass', 'sky'] as const;
const WAVES = Object.keys(OCEAN.waves).length;

export type { OceanIsland, WaterExtent };

const linear = (hex: string) => new Color(hex);
/** A color as a GLSL constant (linear). */
const glslColor = (hex: string) => { const c = linear(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

/**
 * The camera looks down and away at `SLANT` (the scene camera's offset from what it looks at: 12.15 up and 6 toward the viewer): a point
 * is that much farther the lower and the farther from the viewer it is.
 */
const SLANT = { y: 12.15, z: 6 };
/** The scene camera's view matrix, as far as directions go (it only ever moves, never turns): looking down at SLANT. */
const SCENE_VIEW = new Matrix4().lookAt(new Vector3(0, SLANT.y, SLANT.z), new Vector3(), new Vector3(0, 1, 0)).invert();

/** `card` is the page color the view blends into at its edges (defaults to the sky tone). */
export function createOceanUniforms(habitat: Habitat = 'island', card?: string, config: OceanConfig = OCEAN) {
  const waves = waveTerms(config);
  const u = config.underwater;
  // From the fixed orthographic view, a highlight is simply a facet normal close to this axis:
  // tipped a few degrees from vertical toward the sun.
  const sun = new Vector3(...config.sun).normalize();
  const azimuth = Math.atan2(sun.z, sun.x), tilt = config.specular.tilt * Math.PI / 180;
  const glintAxis = new Vector3(Math.sin(tilt) * Math.cos(azimuth), Math.cos(tilt), Math.sin(tilt) * Math.sin(azimuth));
  const shininess = 1 / (config.specular.spread * Math.PI / 180) ** 2;
  const uniforms = {
    uOceanTime: { value: 0 },
    // Explorer enabled, sunset weight, moonlight weight. All zero on the Home card.
    uOceanLight: { value: new Vector3() },
    uOceanSurface: { value: config.surfaceLevel },
    uOceanWaveA: { value: waves.map((w) => new Vector4(w.dx, w.dz, w.k, w.amplitude)) },
    uOceanWaveB: { value: waves.map((w) => new Vector4(w.omega, w.roll, w.phase, 0)) },
    uOceanShoaling: { value: config.waveShoaling },
    uOceanShallow: { value: new Color() }, uOceanMid: { value: new Color() }, uOceanDeep: { value: new Color() },
    uOceanSandShallow: { value: new Color() }, uOceanSandWet: { value: new Color() }, uOceanPatch: { value: new Color() },
    uOceanSky: { value: new Color() }, uOceanSun: { value: new Color() }, uOceanFoam: { value: new Color() }, uOceanCard: { value: new Color() },
    uOceanStops: { value: new Vector2(config.shoreDepthRange.mid, config.shoreDepthRange.deep) },
    uOceanOpacity: { value: new Vector2(config.opacity.shallow, config.opacity.deep) },
    uOceanShoreClear: { value: config.shoreClearDepth },
    uOceanFacet: { value: config.facetShading },
    uOceanReflection: { value: new Vector3(config.reflection.strength, config.reflection.power, config.reflection.base) },
    uOceanSpecular: { value: new Vector3(config.specular.strength, shininess, config.specular.softness) },
    uOceanSpecularDir: { value: glintAxis },
    uOceanSunDir: { value: sun },
    // The animals' key light in view space (animal-shading.ts): the scene camera's to begin with, then whichever camera draws the ocean's
    // first layer, worked out once a frame (followCamera) rather than at every pixel of every animal.
    uOceanKey: { value: animalKeyInView(SCENE_VIEW, new Vector3()) },
    uOceanFoamParams: { value: new Vector2(config.foam.strength, config.foam.depth) },
    uOceanSeabed: { value: new Vector3(config.seabedVisibility, config.seabedFacetShading, config.seabedPatches) },
    uOceanUnderwater: { value: new Vector4(u.clearDepth, u.visibility, u.tintStrength, u.desaturation) },
    uOceanDistortion: { value: u.distortion },
    // No haze: the view is a print (journal/print.tsx) and runs to its edges. (`config.edgeFade` still says how far up and down it the
    // animals keep: marine-motion.ts.)
    uOceanEdge: { value: new Vector2(2, 3) },
    // Caustics (OCEAN.caustics): x their strength now (0 until the scene turns them on: full quality, the governor at its first step;
    // setOceanCaustics), y their scale, z their speed and w the depth they fade over.
    uOceanCaustics: { value: new Vector4(0, config.caustics.scale, config.caustics.speed, config.caustics.depth) },
    // How far the view has pulled back over the archipelago (0 close up, 1 all the way out).
    // Wind patches remain at every zoom. Distance softens facets and brings in whitecaps.
    uOceanCalm: { value: 0 },
    uOceanRipples: { value: createRippleMap() },
    uOceanDepthMap: { value: null as DataTexture | null },
    // Lite tier: the static seabed-and-water colors baked per level (display values), plus display-space sky and card.
    uOceanLiteMap: { value: null as DataTexture | null },
    uOceanSkyDisplay: { value: new Color() }, uOceanCardDisplay: { value: new Color() },
    // The island's deep water as display values: the surface layer's colour over the tuna school, which its shader takes back out of
    // itself (underwaterUnveilGLSL), at no cost per pixel (each other animal has its own patch of surface: surfaceOver).
    uOceanDeepDisplay: { value: new Color() },
    // Where the depth map lies (x0, z0, then its width and depth, world units).
    uOceanDepthArea: { value: new Vector4(-DEPTH.margin, -DEPTH.margin, 2 * DEPTH.margin, 2 * DEPTH.margin) },
    // The waters the surface and seabed blend (OCEAN_REGIONS palettes, REGION_COLORS each), how much of
    // each is where (the region map, one channel a palette), and each one's clarity: seabed
    // visibility and the surface's opacity in the shallows and out deep, then (w) 1 for the Coral
    // Reef's water, where its reef's wall stands, 0 for any other.
    uOceanRegionMap: { value: null as DataTexture | null }, uOceanRegionMore: { value: null as DataTexture | null },
    uOceanRegion: { value: Array.from({ length: OCEAN_REGIONS * REGION_COLORS.length }, () => new Color()) },
    uOceanRegionClarity: { value: Array.from({ length: OCEAN_REGIONS }, () => new Vector4()) },
    // Each water's absorption (waterAbsorption, worked out here on the CPU): how fast each colour of the sand fades under it.
    uOceanRegionAbsorb: { value: Array.from({ length: OCEAN_REGIONS }, () => new Vector3()) },
  };
  applyOceanPalette(uniforms, habitat, card, config);
  applyRegionPalettes(uniforms, [habitat], config);
  return uniforms;
}
export type OceanUniforms = ReturnType<typeof createOceanUniforms>;

/** The habitat's own water colors and clarity: what an animal, the kelp or an islet in it takes on. */
function applyWaterPalette(uniforms: OceanUniforms, habitat: Habitat, config: OceanConfig) {
  const p = config.palettes[habitat];
  uniforms.uOceanShallow.value.copy(linear(p.shallow));
  uniforms.uOceanMid.value.copy(linear(p.mid));
  uniforms.uOceanDeep.value.copy(linear(p.deep));
  uniforms.uOceanDeepDisplay.value.copy(linear(p.deep).convertLinearToSRGB());
  uniforms.uOceanSandShallow.value.copy(linear(p.sandShallow));
  uniforms.uOceanSandWet.value.copy(linear(p.sandWet));
  uniforms.uOceanPatch.value.copy(linear(p.patch));
  uniforms.uOceanFoam.value.copy(linear(p.foam));
  // How clear the water is: the habitat's own, else the defaults.
  const clarity = clarityOf(p, config);
  uniforms.uOceanUnderwater.value.y = clarity.visibility;
  uniforms.uOceanSeabed.value.x = clarity.seabed;
  uniforms.uOceanOpacity.value.set(clarity.opacity[0], clarity.opacity[1]);
}

export function applyOceanPalette(uniforms: OceanUniforms, habitat: Habitat, card?: string, config: OceanConfig = OCEAN) {
  const p = config.palettes[habitat];
  applyWaterPalette(uniforms, habitat, config);
  uniforms.uOceanSky.value.copy(linear(p.sky));
  // The sun highlight is added after blending-space conversion, so it is stored as display values.
  uniforms.uOceanSun.value.copy(linear(p.sun).convertLinearToSRGB());
  uniforms.uOceanCard.value.copy(linear(card ?? p.sky));
  uniforms.uOceanSkyDisplay.value.copy(linear(p.sky).convertLinearToSRGB());
  uniforms.uOceanCardDisplay.value.copy(linear(card ?? p.sky).convertLinearToSRGB());
}

/** The waters the surface and seabed blend between, in the region map's channel order (OceanDepthField.habitats). */
export function applyRegionPalettes(uniforms: OceanUniforms, habitats: readonly Habitat[], config: OceanConfig = OCEAN) {
  for (let slot = 0; slot < OCEAN_REGIONS; slot++) {
    const habitat = habitats[Math.min(slot, habitats.length - 1)], p = config.palettes[habitat], clarity = clarityOf(p, config);
    REGION_COLORS.forEach((key, k) => uniforms.uOceanRegion.value[slot * REGION_COLORS.length + k].copy(linear(p[key])));
    uniforms.uOceanRegionClarity.value[slot].set(clarity.seabed, clarity.opacity[0], clarity.opacity[1], habitat === 'island' ? 1 : 0);
    uniforms.uOceanRegionAbsorb.value[slot].fromArray(waterAbsorption(p, config));
  }
}

/**
 * The uniforms for everything at one island (its animals, kelp, rocks and rising islets): the
 * ocean's own (the same waves, clock, depth map and haze, shared objects that follow every change),
 * but the island's own water to take on, so an animal at the Kelp Forest fades into its cold green.
 */
export function islandOceanUniforms(ocean: OceanUniforms, habitat: Habitat, config: OceanConfig = OCEAN): OceanUniforms {
  const own: OceanUniforms = {
    ...ocean,
    uOceanShallow: { value: new Color() }, uOceanMid: { value: new Color() }, uOceanDeep: { value: new Color() },
    uOceanDeepDisplay: { value: new Color() },
    uOceanSandShallow: { value: new Color() }, uOceanSandWet: { value: new Color() }, uOceanPatch: { value: new Color() }, uOceanFoam: { value: new Color() },
    uOceanUnderwater: { value: ocean.uOceanUnderwater.value.clone() }, uOceanSeabed: { value: ocean.uOceanSeabed.value.clone() },
    uOceanOpacity: { value: ocean.uOceanOpacity.value.clone() },
  };
  applyWaterPalette(own, habitat, config);
  return own;
}
const clarityOf = (p: OceanConfig['palettes'][Habitat], config: OceanConfig) =>
  ('clarity' in p ? p.clarity : undefined) ?? { visibility: config.underwater.visibility, seabed: config.seabedVisibility, opacity: [config.opacity.shallow, config.opacity.deep] as const };

/** The waves' terms for waveSlope (ocean.ts), from these uniforms: the very numbers the shaders' oceanSlope reads. */
export function oceanSlopeTerms(uniforms: OceanUniforms) {
  const a = uniforms.uOceanWaveA.value, b = uniforms.uOceanWaveB.value, terms = new Float64Array(a.length * SLOPE_STRIDE);
  a.forEach((wave, i) => terms.set([wave.x, wave.y, wave.z, wave.w, b[i].x, b[i].z], i * SLOPE_STRIDE));
  return terms;
}

const surfaceColor = new Color();
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** One channel of the depth map at texel `at` (its red's index), blended with its neighbours across (`fu`) and down (`fv`), as the GPU's filter does. */
const bilinear = (data: ArrayLike<number>, at: number, row: number, fu: number, fv: number) =>
  ((data[at] * (1 - fu) + data[at + 4] * fu) * (1 - fv) + (data[at + row] * (1 - fu) + data[at + row + 4] * fu) * fv) / 255;
/** The signed depth at the shore (negative where the beach rises above the water) where oceanDepthAt last read the map. */
let shoreDepth = 0;
/**
 * The water depth at (x, z) as the shaders read it from the depth map (bilinear between texel centres, its square root filtered as the
 * GPU's is, then decoded); open water's where no map is set. Makes nothing (it is read before every draw of every animal).
 */
export function oceanDepthAt(uniforms: OceanUniforms, x: number, z: number, config: OceanConfig = OCEAN) {
  const map = uniforms.uOceanDepthMap.value, area = uniforms.uOceanDepthArea.value;
  const image = map?.image as { data?: ArrayLike<number>; width: number; height: number } | undefined;
  if (!image?.data) return (shoreDepth = config.seabed.openDepth);
  const { data, width, height } = image;
  const u = Math.min(width - 1, Math.max(0, (x - area.x) / area.z * width - .5)), v = Math.min(height - 1, Math.max(0, (z - area.y) / area.w * height - .5));
  const i = Math.min(width - 2, Math.floor(u)), j = Math.min(height - 2, Math.floor(v)), at = 4 * (j * width + i), row = 4 * width;
  const r = bilinear(data, at, row, u - i, v - j), depth = r * r * DEPTH.maxDepth;
  // (as oceanDepthOf: the beach's height above the water, in G)
  shoreDepth = depth - bilinear(data, at + 1, row, u - i, v - j) * .2;
  return depth;
}

/**
 * The surface layer over (x, z) as the full ocean draws it there, in the island's own water (these uniforms): its colour as display
 * values (rgb) and its opacity (w), from the depth under it, clearing at the waterline as the surface does. Worked out on the CPU once a
 * draw for an animal's unveil (underwater-material.ts), so a reef animal in the lagoon and a shark over the drop-off each take back exactly
 * what their own patch of surface veils them in. Makes nothing.
 */
export function surfaceOver(uniforms: OceanUniforms, x: number, z: number, out: Vector4, config: OceanConfig = OCEAN) {
  const depth = oceanDepthAt(uniforms, x, z, config), stops = uniforms.uOceanStops.value, opacity = uniforms.uOceanOpacity.value;
  surfaceColor.copy(uniforms.uOceanShallow.value).lerp(uniforms.uOceanMid.value, step(0, stops.x, depth)).lerp(uniforms.uOceanDeep.value, step(stops.x * .5, stops.y, depth)).convertLinearToSRGB();
  return out.set(surfaceColor.r, surfaceColor.g, surfaceColor.b, (opacity.x + (opacity.y - opacity.x) * step(0, stops.y, depth)) * step(0, uniforms.uOceanShoreClear.value, shoreDepth));
}

/** Advance the shared water clock (the waves, foam and animal wobble all follow it). */
export function setOceanTime(uniforms: OceanUniforms, time: number) {
  uniforms.uOceanTime.value = time;
}

/** Turn the caustics on (at OCEAN.caustics' strength) or off: for every shader sharing these uniforms, the animals' included. */
export function setOceanCaustics(uniforms: OceanUniforms, on: boolean, config: OceanConfig = OCEAN) {
  uniforms.uOceanCaustics.value.x = on ? config.caustics.strength : 0;
}

/** Point the shaders at the current level's depth and region maps, and where they lie. */
export function setOceanDepthMap(uniforms: OceanUniforms, field: DepthField | null) {
  uniforms.uOceanDepthMap.value = field?.texture ?? null;
  uniforms.uOceanRegionMap.value = field?.region ?? null;
  uniforms.uOceanRegionMore.value = field?.regionMore ?? null;
  if (field) uniforms.uOceanDepthArea.value.set(field.area.x0, field.area.z0, field.area.width, field.area.depth);
}

/** Point the lite ocean at the current level's baked colors. */
export function setOceanLiteMap(uniforms: OceanUniforms, texture: DataTexture | null) {
  uniforms.uOceanLiteMap.value = texture;
}

/** Water body color at a depth, matching the shaders (for tinting static props). */
export function waterColorAt(habitat: Habitat, depth: number, config: OceanConfig = OCEAN) {
  const s = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const { mid, deep } = config.shoreDepthRange, p = config.palettes[habitat];
  return linear(p.shallow).lerp(linear(p.mid), s(0, mid, depth)).lerp(linear(p.deep), s(mid * .5, deep, depth));
}

/** Home's island alone, in the middle of its own ocean. */
const HOME_OCEAN: readonly OceanIsland[] = [{ x: 0, z: 0, habitat: 'island' }];

/** An RGBA texture of `width` by `depth` texels, linearly filtered. */
function dataTexture(data: Uint8Array, width: number, depth: number) {
  const texture = new DataTexture(data, width, depth, RGBAFormat, UnsignedByteType);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Water depth around the islands at this level, baked into a small texture the
 * surface and seabed sample per pixel. R: depth below the surface (sqrt-encoded
 * for precision near the shore); G: how far above the surface the beach rises;
 * B: seagrass patches on the shelf; A: the Coral Reef's coral, its crest and the
 * bommies' rubble (0 to .5), and where the swell breaks on the crest (to 1). Each island shapes the seabed around it in its
 * own frame (the same shelf its kelp and reef animals stand on), the nearest one
 * wherever two reach. The region map beside it says whose water each texel is: one
 * channel per habitat (`habitats`, in order), blending across the open water between
 * islands of different waters.
 */
export function buildDepthField(level: number, islands: readonly OceanIsland[] = HOME_OCEAN, config: OceanConfig = OCEAN) {
  // (its texels are worked out in seabed-depth.ts, where they can be built ahead of time)
  const { data, region, regionMore, columns, rows, ...rest } = depthTexels(level, islands, config);
  return { texture: dataTexture(data, columns, rows), region: dataTexture(region, columns, rows), regionMore: dataTexture(regionMore, columns, rows), columns, rows, ...rest };
}
export type DepthField = ReturnType<typeof buildDepthField>;

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * The crest's mottle, one recipe for the seabed's shader (oceanCoral) and the lite map's bake (coralOver). Reef rock is most of it, its two
 * tones (OCEAN.reefCrest.coral.rock) broken up by a fine grain (`grain` features a unit); where one broad noise (`lay`, laying the patches
 * out) is high, a patch of rose or ochre (a second, `kind`, picks which), and where the same noise is low, a little sage. The grain also breaks
 * up every patch's edge, so the patches read as clusters of coral heads rather than flat blobs; the broad noises only place them. Three noises.
 */
const MOTTLE = {
  /** How many of each noise's features fit in a unit: the fine grain, and the two broad ones. */
  grain: 14, lay: 3, kind: 2.2,
  /** Where a rose or ochre patch begins and is all coral (of `lay`, with a quarter of the grain), and how much of the patch's colour it takes. */
  bloom: [.42, .74, .94] as const,
  /** Where sage is all sage and where it ends (of `lay`, rising: sage where it is low, with a fifth of the grain), and how much of it. */
  sage: [.17, .36, .7] as const,
};

const mottle = new Color(), patch = new Color();
/** How many points across (and down) a lite map texel the crest's coral is sampled at: its mottle is finer than a texel, so one would speckle. */
const CORAL_SAMPLES = 3;
type CoralColors = { rock: readonly [Color, Color]; ochre: Color; rose: Color; sage: Color };
/** The crest's colours (OCEAN.reefCrest.coral), linear. */
const coralColors = (config: OceanConfig): CoralColors => {
  const { rock, ochre, rose, sage } = config.reefCrest.coral;
  return { rock: [linear(rock[0]), linear(rock[1])], ochre: linear(ochre), rose: linear(rose), sage: linear(sage) };
};
/** The crest's mottle at (x, z) into `out`: oceanCoral, on the CPU (the same noise, stops and order). */
function coralAt(x: number, z: number, corals: CoralColors, out: Color) {
  const grain = valueNoise(x * MOTTLE.grain, z * MOTTLE.grain), lay = valueNoise(x * MOTTLE.lay + 3.7, z * MOTTLE.lay + 3.7);
  const kind = valueNoise(x * MOTTLE.kind - 5.1, z * MOTTLE.kind - 5.1);
  out.copy(corals.rock[0]).lerp(corals.rock[1], smooth(.25, .75, grain * .55 + kind * .45));
  patch.copy(corals.rose).lerp(corals.ochre, smooth(.4, .6, kind));
  out.lerp(patch, smooth(MOTTLE.bloom[0], MOTTLE.bloom[1], lay * .75 + grain * .25) * MOTTLE.bloom[2]);
  return out.lerp(corals.sage, (1 - smooth(MOTTLE.sage[0], MOTTLE.sage[1], lay * .8 + grain * .2)) * MOTTLE.sage[2]);
}
/**
 * The crest's coral as the seabed's shader paints it (coralAt) averaged over the lite map's texel at (x, z), `across` by `down` units, into
 * `out`: what the full tier shows there, seen a texel at a time.
 */
function coralOver(x: number, z: number, across: number, down: number, corals: CoralColors, out: Color) {
  out.setRGB(0, 0, 0);
  for (let si = 0; si < CORAL_SAMPLES; si++) for (let sj = 0; sj < CORAL_SAMPLES; sj++) {
    coralAt(x + ((si + .5) / CORAL_SAMPLES - .5) * across, z + ((sj + .5) / CORAL_SAMPLES - .5) * down, corals, mottle);
    out.r += mottle.r; out.g += mottle.g; out.b += mottle.b;
  }
  return out.multiplyScalar(1 / (CORAL_SAMPLES * CORAL_SAMPLES));
}

/**
 * Lite tier: everything static about the ocean, baked once per level and set of
 * islands into one small texture: the seabed seen through the water, with the average
 * surface layer already blended over it the way the full shaders do (display values),
 * in each island's own water (the region map). Alpha holds the surface's opacity, so
 * the moving facets and highlights added per frame fade out over the exposed beach.
 */
export function buildLiteOceanMap(field: DepthField, config: OceanConfig = OCEAN) {
  const { columns, rows } = field;
  const source = field.texture.image.data as Uint8Array, shares = [field.region.image.data as Uint8Array, field.regionMore.image.data as Uint8Array];
  const data = new Uint8Array(columns * rows * 4);
  const palettes = field.habitats.map((habitat) => {
    const p = config.palettes[habitat];
    return { colors: [p.shallow, p.mid, p.deep, p.sandWet, p.sandShallow, p.patch].map(linear), clarity: clarityOf(p, config), absorb: waterAbsorption(p, config) };
  });
  const { mid: midStop, deep: deepStop } = config.shoreDepthRange;
  const [shallow, mid, deep, wetSand, shallowSand, patch] = Array.from({ length: 6 }, () => new Color());
  const bed = new Color(), water = new Color(), foam = linear(config.palettes.island.foam);
  const corals = coralColors(config), coral = new Color(), absorb = [0, 0, 0];
  const { x0, z0, width: across, depth: down } = field.area, texel = { x: across / columns, z: down / rows };
  for (let k = 0; k < columns * rows; k++) {
    const r = source[k * 4] / 255, g = source[k * 4 + 1] / 255, b = source[k * 4 + 2] / 255, a = source[k * 4 + 3] / 255 * 2;
    // This texel's water: its islands' palettes, by their shares.
    [shallow, mid, deep, wetSand, shallowSand, patch].forEach((color) => color.setRGB(0, 0, 0));
    let seabed = 0, clearShallow = 0, clearDeep = 0, total = 0;
    absorb.fill(0);
    palettes.forEach(({ colors, clarity, absorb: own }, slot) => {
      const w = shares[slot >> 2][k * 4 + (slot & 3)] / 255;
      [shallow, mid, deep, wetSand, shallowSand, patch].forEach((color, c) => { color.r += colors[c].r * w; color.g += colors[c].g * w; color.b += colors[c].b * w; });
      seabed += clarity.seabed * w; clearShallow += clarity.opacity[0] * w; clearDeep += clarity.opacity[1] * w; total += w;
      for (let c = 0; c < 3; c++) absorb[c] += own[c] * w;
    });
    [shallow, mid, deep, wetSand, shallowSand, patch].forEach((color) => color.multiplyScalar(1 / total));
    seabed /= total; clearShallow /= total; clearDeep /= total;
    for (let c = 0; c < 3; c++) absorb[c] /= total;
    // Same decoding and color math as DEPTH_GLSL, seabedFragment and waterFragment.
    const depth = r * r * DEPTH.maxDepth, wet = depth - g * .2, under = Math.max(0, wet);
    water.copy(shallow).lerp(mid, smooth(0, midStop, depth)).lerp(deep, smooth(midStop * .5, deepStop, depth));
    // The Coral Reef's coral, the full tier's mottle over this texel (none worked out where there is none), and its surf, held still.
    if (a > 0) coralOver(x0 + (k % columns + .5) * texel.x, z0 + (Math.floor(k / columns) + .5) * texel.z, texel.x, texel.z, corals, coral);
    bed.copy(wetSand).lerp(shallowSand, smooth(-.02, .18, wet)).lerp(patch, b * config.seabedPatches).lerp(coral, Math.min(1, a) * .92);
    // Seen through the water's own hue (Beer-Lambert), then fading into the water's colour with depth (the coral less: reefCrest.clear).
    bed.setRGB(bed.r * Math.exp(-under * absorb[0]), bed.g * Math.exp(-under * absorb[1]), bed.b * Math.exp(-under * absorb[2]))
      .lerp(water, (1 - Math.exp(-depth / seabed)) * (1 - config.reefCrest.clear * Math.min(1, a)));
    const surf = Math.max(0, a - 1) * .7 * smooth(.22, .06, depth);
    water.lerp(foam, surf);
    const alpha = Math.max(surf, (clearShallow + (clearDeep - clearShallow) * smooth(0, deepStop, depth)) * smooth(0, config.shoreClearDepth, wet));
    // The surface is blended over the seabed on display values.
    bed.convertLinearToSRGB(); water.convertLinearToSRGB();
    data[k * 4] = Math.round(255 * (water.r * alpha + bed.r * (1 - alpha)));
    data[k * 4 + 1] = Math.round(255 * (water.g * alpha + bed.g * (1 - alpha)));
    data[k * 4 + 2] = Math.round(255 * (water.b * alpha + bed.b * (1 - alpha)));
    data[k * 4 + 3] = Math.round(255 * alpha);
  }
  return dataTexture(data, columns, rows);
}

const WAVE_GLSL = /* glsl */ `
#define OCEAN_WAVES ${WAVES}
uniform float uOceanTime;
uniform vec4 uOceanWaveA[OCEAN_WAVES];
uniform vec4 uOceanWaveB[OCEAN_WAVES];
vec3 oceanWave(vec2 p) {
  vec3 o = vec3(0.0);
  for (int i = 0; i < OCEAN_WAVES; i++) {
    vec4 a = uOceanWaveA[i]; vec4 b = uOceanWaveB[i];
    float phase = a.z * dot(a.xy, p) - b.x * uOceanTime + b.z;
    o.y += a.w * sin(phase);
    o.xz += a.xy * (b.y * a.w * cos(phase));
  }
  return o;
}
vec2 oceanSlope(vec2 p) {
  vec2 s = vec2(0.0);
  for (int i = 0; i < OCEAN_WAVES; i++) {
    vec4 a = uOceanWaveA[i]; vec4 b = uOceanWaveB[i];
    s += a.xy * (a.w * a.z * cos(a.z * dot(a.xy, p) - b.x * uOceanTime + b.z));
  }
  return s;
}`;

/** Smooth value noise for wind patches, whitecaps and the reef. */
const NOISE_GLSL = /* glsl */ `
float oceanHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float oceanNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), s = f * f * (3.0 - 2.0 * f);
  return mix(mix(oceanHash(i), oceanHash(i + vec2(1.0, 0.0)), s.x), mix(oceanHash(i + vec2(0.0, 1.0)), oceanHash(i + vec2(1.0)), s.x), s.y);
}`;

/**
 * Caustics: the web of bright lines the waves focus onto what lies under them, shifting as they pass. Texture-free and cheap (seven
 * sines a pixel): two crossing, gently warped wave patterns, bright only where they cancel, which draws a network of thin, curved
 * lines round rounded cells. 0 to 1. Only for shaders whose caustics are on (\`uOceanCaustics.x\` > 0: full quality).
 */
const CAUSTICS_GLSL = /* glsl */ `
uniform vec4 uOceanCaustics;
float oceanCaustics(vec2 xz, float time) {
  vec2 p = xz * uOceanCaustics.y;
  float t = time * uOceanCaustics.z;
  vec2 w = p + .55 * vec2(sin(p.y * .9 + t * .5), sin(p.x * .8 - t * .4));
  float a = sin(w.x * 2.1 + t * .7) + sin(w.y * 2.3 - t * .6);
  vec2 r = mat2(.8, .6, -.6, .8) * w;
  float b = sin(r.x * 2.6 - t * .5) + sin(r.y * 1.9 + t * .8);
  float c = clamp(1.0 - abs(a + b) * .3, 0.0, 1.0);
  c *= c; c *= c;
  return c * c * (.75 + .25 * sin(p.x * .37 + p.y * .29 + t * .2));
}`;

const COLOR_GLSL = /* glsl */ `
uniform vec3 uOceanShallow; uniform vec3 uOceanMid; uniform vec3 uOceanDeep; uniform vec2 uOceanStops;
vec3 oceanWaterColor(float d) {
  vec3 c = mix(uOceanShallow, uOceanMid, smoothstep(0.0, uOceanStops.x, d));
  return mix(c, uOceanDeep, smoothstep(uOceanStops.x * .5, uOceanStops.y, d));
}`;

// (one fetch of the depth map a pixel: its texel, then what it says)
const DEPTH_GLSL = /* glsl */ `
uniform sampler2D uOceanDepthMap; uniform vec4 uOceanDepthArea;
vec4 oceanDepthTexel(vec2 xz) { return texture2D(uOceanDepthMap, (xz - uOceanDepthArea.xy) / uOceanDepthArea.zw); }
// x: water depth for color; y: signed depth at the shore (negative where the beach is above water); z: seagrass.
vec3 oceanDepthOf(vec4 t) {
  float depth = t.r * t.r * ${DEPTH.maxDepth.toFixed(1)};
  return vec3(depth, depth - t.g * .2, t.b);
}
// The Coral Reef's coral (x, 0 to 1) and where the swell breaks on its crest (y, 0 to 1).
vec2 oceanReefOf(vec4 t) {
  float a = t.a * 2.0;
  return vec2(min(1.0, a), max(0.0, a - 1.0));
}`;

/**
 * GLSL: how much of the view's top and bottom haze there is at `y` (|clip y|, a GLSL expression), as hazeAt (ocean.ts) works it out:
 * none to the edge's start (uOceanEdge.x), easing in, a quarter halfway, all of it at its end (uOceanEdge.y).
 */
export const hazeGLSL = (y: string) => {
  const t = `clamp((${y} - uOceanEdge.x) / (uOceanEdge.y - uOceanEdge.x), 0.0, 1.0)`;
  return `(${t} * ${t})`;
};

// Whose water this is: each island's palette (REGION_COLORS) and clarity, by its share of the region maps
// here (only as many waters as the ocean has, `regions`; the second map only past four).
const regionGlsl = (regions: number) => {
  const n = Math.max(1, Math.min(OCEAN_REGIONS, regions)), weight = (slot: number) => (slot < 4 ? `w[${slot}]` : `v[${slot - 4}]`);
  return /* glsl */ `
uniform sampler2D uOceanRegionMap; uniform sampler2D uOceanRegionMore; uniform vec3 uOceanRegion[${n * REGION_COLORS.length}]; uniform vec4 uOceanRegionClarity[${n}]; uniform vec3 uOceanRegionAbsorb[${n}];
// (clarity: seabed visibility, then the surface's opacity in the shallows and out deep; w, how much of the water here is the Coral Reef's)
struct OceanWater { ${REGION_NAMES.map((name) => `vec3 ${name};`).join(' ')} vec4 clarity; vec3 absorb; };
OceanWater oceanWaterAt(vec2 xz) {
  vec2 uv = (xz - uOceanDepthArea.xy) / uOceanDepthArea.zw;
  vec4 w = texture2D(uOceanRegionMap, uv), v = ${n > 4 ? 'texture2D(uOceanRegionMore, uv)' : 'vec4(0.0)'};
  float total = max(dot(w, vec4(1.0)) + dot(v, vec4(1.0)), 1e-4);
  w /= total; v /= total;
  OceanWater o;
${REGION_NAMES.map((name, k) => `  o.${name} = ${Array.from({ length: n }, (_, slot) => `${weight(slot)} * uOceanRegion[${slot * REGION_COLORS.length + k}]`).join(' + ')};`).join('\n')}
  o.clarity = ${Array.from({ length: n }, (_, slot) => `${weight(slot)} * uOceanRegionClarity[${slot}]`).join(' + ')};
  o.absorb = ${Array.from({ length: n }, (_, slot) => `${weight(slot)} * uOceanRegionAbsorb[${slot}]`).join(' + ')};
  return o;
}
vec3 oceanWaterColorIn(OceanWater o, float d) {
  vec3 c = mix(o.shallow, o.mid, smoothstep(0.0, uOceanStops.x, d));
  return mix(c, o.deep, smoothstep(uOceanStops.x * .5, uOceanStops.y, d));
}`;
};

export const OCEAN_SHADER_CHUNKS = { waves: WAVE_GLSL, color: COLOR_GLSL, caustics: CAUSTICS_GLSL };

// One current carries the bright faces, glints and breaking crests together.
// Keep it in world units so the different texture scales don't set their speeds.
const SURFACE_DRIFT = /* glsl */ `
vec2 surfaceDrift(vec2 p) {
  return p - vec2(-.028, .146) * uOceanTime;
}`;

// Both tiers sample wind at the lattice vertices. At map scale, reflecting every parallel
// crest makes stripes. Catch light on smaller, irregular ripples within each gust instead.
const WIND_VERTEX = /* glsl */ `
${NOISE_GLSL}
${SURFACE_DRIFT}
uniform vec3 uOceanLight;
uniform float uOceanCalm;
varying vec3 vSurf;
varying float vWind;
varying float vRipple;
attribute vec3 aSurf;
void oceanWind(vec2 p) {
  vSurf = aSurf;
  vWind = .42;
  vRipple = 0.0;
  if (uOceanLight.x == 0.0) return;
  vec2 drift = vec2(.061, .028) * uOceanTime;
  vec2 crosswind = mat2(.8, .6, -.6, .8) * p;
  float gust = oceanNoise(p * .085 + drift) * .67 + oceanNoise(crosswind * .26 - drift * 1.3) * .33;
  vWind = smoothstep(.31, .79, gust);
  vec2 ripple = mat2(.96, -.28, .28, .96) * surfaceDrift(p) * vec2(.78, 1.84);
  vRipple = vWind * smoothstep(.57, .91, oceanNoise(ripple));
}`;

// Keep the same wind patches as the camera moves in. Let some of the local wave
// slope show through up close, with the original slope lighting on the Home card.
const WIND_GLINT = /* glsl */ `
float oceanGlint(float slopeGlint) {
  float patches = uOceanLight.x * mix(.72, 1.0, uOceanCalm);
  return mix(slopeGlint, vRipple, patches);
}`;

// Give the bottom and the surface the same ambient light. Only the surface reflects
// the sun or moon. In particular, never project a repeating reflection onto the seabed.
const LIGHT_FRAGMENT = /* glsl */ `
uniform vec3 uOceanLight;
vec3 litWater(vec3 rgb) {
  if (uOceanLight.y > .5) return rgb * vec3(.98, .85, .78) + vec3(.058, .019, .024);
  if (uOceanLight.z > .5) return rgb * vec3(.16, .34, .55) + vec3(.008, .016, .066);
  return rgb;
}`;
const GLINT_FRAGMENT = /* glsl */ `
varying vec3 vSurf;
varying float vWind;
varying float vRipple;
uniform sampler2D uOceanRipples;
uniform float uOceanTime;
${SURFACE_DRIFT}
// Bend both the reflections and the foam in the moving water's frame.
// This breaks up parallel streaks without changing the speed of the current.
vec2 surfacePatch(vec2 p) {
  vec2 q = surfaceDrift(p);
  return q + vec2(.52, .45) * sin(q.yx * vec2(.56, .49) + q * vec2(.15, -.20));
}
// The longer wavelets bend with the gusts. They move across the island's
// coordinate system so a pan, rotation of the phone or pinch never shifts the sea.
vec4 wavelets(vec2 p) {
  vec2 q = mat2(.94, -.34, .34, .94) * surfacePatch(p);
  q += vec2(.47, -.32) * vWind;
  return texture2D(uOceanRipples, q * vec2(.053, .12));
}
uniform vec2 uOceanFoamParams;
// Mix both coordinates before choosing timing or shape. A linear phase offset
// makes crests on successive diagonals light up together.
vec3 capRandom(vec2 cell, float cycle) {
  vec3 h = fract(vec3(cell, cycle) * vec3(.1531, .3379, .2197));
  h += dot(h, h.yzx + 33.33);
  return fract((h.xxy + h.yxx) * h.zyx);
}
// Travel with the wind. Each patch gets its own clock, and a different
// position, length and curl each time a wave breaks. The frame keeps moving
// through the fade so even the last bubbles don't hang in one place.
float whitecap(vec2 p, vec4 swell, vec4 film) {
  vec2 grid = surfacePatch(p) * vec2(.49, .72);
  vec2 cell = floor(grid), local = fract(grid) - .5;
  vec3 timing = capRandom(cell, -1.0);
  float clock = uOceanTime / (8.0 + 3.5 * timing.x) + timing.y;
  float age = fract(clock);
  // They break where the wind is up, and not in every patch there: a few here, none there.
  float life = smoothstep(.0, .14, age) * (1.0 - smoothstep(.17, .43, age)) * smoothstep(.08, .46, vWind) * step(timing.z, .86);
  if (life <= .0) return .0;
  vec3 shape = capRandom(cell, floor(clock) + 1.0) - .5;
  vec2 d = local - vec2(.39, .50) * shape.xy;
  float span = (.17 + .26 * timing.z) * (.38 + .62 * smoothstep(.01, .17, age));
  float arc = d.y + d.x * (.70 * d.x - .24 + 1.04 * shape.z) - .05 * (age - .18);
  arc += .097 * (swell.r - .5) + .051 * (film.g - .5);
  // A soft bright lip, thinning to nothing at its ends, over a wide wake of lace it leaves behind.
  float ends = 1.0 - smoothstep(.0, 1.0, abs(d.x) / span);
  float lip = 1.0 - smoothstep(.0, .012 + .05 * ends, abs(arc));
  float wake = smoothstep(-.24, -.015, arc) * (1.0 - smoothstep(-.015, .012, arc));
  float broken = smoothstep(.18, .66, .63 * film.b + .37 * swell.g);
  float edge = smoothstep(.0, .6, ends);
  edge *= 1.0 - smoothstep(.42, .50, max(abs(local.x), abs(local.y)));
  float lace = smoothstep(.22, .78, .62 * film.a + .38 * film.r);
  return life * edge * (.52 + .48 * vWind) * (1.15 * lip * broken + .86 * wake * lace);
}

// x = beach distance, y = distance from the reef edge, z = reef coverage.
// Break obliquely in sections, with the reef leading the beach by two seconds.
// Each front disappears before its clock wraps. Return shore foam, trough
// shadow and offshore whitecaps. Both quality tiers share the same foam tile.
vec3 breakers(vec2 p, vec4 swell, float offshore) {
  float shore = vSurf.x, reef = vSurf.y;
  float pixel = min(.055, .32 * fwidth(shore));
  float reefPixel = min(.055, .32 * fwidth(reef));
  // A small slip in the wake keeps the bubbles changing as the crest fades.
  vec2 uv = surfaceDrift(p) * .63 + swell.rg * .045 + vec2(.006, .013) * uOceanTime;
  vec4 film = texture2D(uOceanRipples, uv);
  float foam = 0.0, shadow = 0.0;
  float tear = .078 * (swell.r - .5) + .032 * (film.b - .5) + .021 * (film.r - .5);
  float period = 6.2;
  if (shore < .88 && shore > -.2) {
    float delay = dot(p, vec2(.916, .206)) + .47 * sin(dot(p, vec2(2.65, .94)))
      + .17 * sin(dot(p, vec2(-.61, 3.5))) + .29 * sin(.32 * uOceanTime - 2.1 * p.x);
    float age = period * (fract((uOceanTime + delay - .38) / period + .48) - .48);
    float reach = smoothstep(-2.97, -1.92, age) * (1.0 - smoothstep(1.74, 2.91, age));
    float t = age - .65;
    // The incoming wave slows at the sand, then drains away more gently.
    float line = -.10 + (t < 0.0 ? .119 * t * t : .32 * smoothstep(0.0, 2.81, t));
    float d = shore - line + tear + .037 * sin(dot(p, vec2(8.5, 7.2)) + .46 * uOceanTime);
    float lip = smoothstep(-.017 - pixel, .005 + pixel, d) * (1.0 - smoothstep(.006 - pixel, .052 + pixel, d));
    float tail = smoothstep(.0, .024, d) * (1.0 - smoothstep(.036, .13 + .16 * film.b, d));
    float wet = smoothstep(-.2, -.067, shore) * (1.0 - smoothstep(.34, .88, shore));
    float strength = reach * wet * (1.0 - .82 * smoothstep(.12, 1.37, age));
    foam = strength * (lip * (.5 + .75 * film.a) + tail * (.14 + 1.05 * film.a)) * (.48 + .74 * swell.b);
    shadow = strength * (1.0 - smoothstep(.0, .095, abs(d + .04)));
  }
  if (abs(reef) < .73 && vSurf.z > .0) {
    float delay = dot(p, vec2(1.003, .008)) + .68 * sin(dot(p, vec2(2.17, 1.33))) + .49 * sin(.42 * uOceanTime + p.x);
    float age = period * (fract((uOceanTime + delay + 1.6) / period + .5) - .5);
    float d = reef + .36 * age + tear;
    float lip = smoothstep(-.019 - reefPixel, .005 + reefPixel, d) * (1.0 - smoothstep(.025 - reefPixel, .074 + reefPixel, d));
    float tail = smoothstep(.0, .04, d) * (1.0 - smoothstep(.04, .33, d));
    float strength = vSurf.z * smoothstep(-.73, -.22, reef) * (1.0 - smoothstep(.11, .61, reef));
    foam = max(foam, strength * (lip * (.46 + .8 * film.a) + 1.05 * film.a * tail));
    shadow = max(shadow, strength * (1.0 - smoothstep(.0, .14, abs(d + .035))));
  }
  return vec3(foam, shadow, offshore > .0 ? offshore * whitecap(p, swell, film) : .0);
}
float foamCover(vec3 surf) {
  float wash = .88 * smoothstep(.05, .6, surf.x * uOceanFoamParams.x / .6);
  // Let the last traces of an offshore crest fade into the moving reflection.
  return max(wash, .8 * smoothstep(.02, .62, surf.z));
}
// Cool sky in the troughs, pale reflected light on the raised faces. Keep
// transmitted light (and thus animal visibility) independent of this ripple.
vec3 skyLight(vec3 rgb, float tilt, float swell, float water) {
  float light = .48 * tilt + .32 * swell + .20 * vWind;
  float shade = (light - .25) * water;
  vec3 sky = mix(vec3(.33, .88, 1.), vec3(1., .64, .39), uOceanLight.y);
  return rgb * (1.0 + .32 * shade) + sky * (.061 * shade + .021 * water) * (1.0 - .63 * uOceanLight.z);
}
vec3 oceanGleam(vec3 sun, float glint) {
  if (uOceanLight.y > .5) return vec3(1., .69, .39) * (glint * 1.8 + .023 * vWind);
  if (uOceanLight.z > .5) return vec3(.48, .81, 1.) * (glint * .82 + .014 * vWind);
  return sun * glint;
}`;

const WATER_VERTEX = /* glsl */ `
${WAVE_GLSL}
${WIND_VERTEX}
uniform float uOceanSurface;
uniform vec3 uOceanReflection;
attribute float aShoaling;
varying vec3 vWorld;
varying vec3 vSmoothNormal;
varying float vWave;
varying float vClipY;
varying float vReflection;
void main() {
  vec3 p = position;
  vec3 w = oceanWave(p.xz) * aShoaling;
  vec2 slope = oceanSlope(p.xz) * aShoaling;
  p += w;
  p.y += uOceanSurface;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vSmoothNormal = vec3(-slope.x, 1.0, -slope.y);
  vWave = w.y;
  gl_Position = projectionMatrix * viewMatrix * world;
  vClipY = gl_Position.y / gl_Position.w;
  // Restrained Fresnel sky reflection, a touch stronger toward the far water. From this steep,
  // fixed view it hardly changes across a facet, so it is evaluated per vertex.
  vec3 toCamera = normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
  float facing = clamp(dot(normalize(vSmoothNormal), toCamera), 0.0, 1.0);
  float fresnel = uOceanReflection.z + (1.0 - uOceanReflection.z) * pow(1.0 - facing, uOceanReflection.y);
  vReflection = uOceanReflection.x * clamp(fresnel + .22 * smoothstep(-.4, 1.0, vClipY), 0.0, 1.0);
  oceanWind(world.xz);
}`;

const waterFragment = (regions: number) => /* glsl */ `
${LIGHT_FRAGMENT}
${GLINT_FRAGMENT}
uniform vec2 uOceanStops;
${DEPTH_GLSL}
${regionGlsl(regions)}
uniform vec3 uOceanSun; uniform vec3 uOceanFoam;
uniform float uOceanShoreClear; uniform float uOceanFacet;
uniform vec3 uOceanSpecular; uniform vec3 uOceanSpecularDir; uniform vec3 uOceanSunDir;
uniform vec2 uOceanEdge; uniform float uOceanCalm;
varying vec3 vWorld;
varying vec3 vSmoothNormal;
varying float vWave;
varying float vClipY;
varying float vReflection;
${WIND_GLINT}
void main() {
  // One normal per facet keeps the low-poly character as the waves move.
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (n.y < 0.0) n = -n;
  vec4 depthTexel = oceanDepthTexel(vWorld.xz);
  vec3 depthAt = oceanDepthOf(depthTexel);
  OceanWater water = oceanWaterAt(vWorld.xz);
  float wet = depthAt.y + vWave;
  // No water above the exposed beach; fully clear right at the waterline.
  float shore = smoothstep(0.0, uOceanShoreClear, wet);
  // Out over deep water, where the animals swim, the facets and glints calm (OCEAN.deepCalm): a quiet backdrop for them.
  float deepCalm = 1.0 - ${OCEAN.deepCalm.amount.toFixed(2)} * smoothstep(${OCEAN.deepCalm.from.toFixed(2)}, ${OCEAN.deepCalm.to.toFixed(2)}, depthAt.x);
  // A shorter cross sea breaks up the long crests. Use the first sample to
  // refract the second and rotate each slope back into the same world frame.
  vec4 swell = wavelets(vWorld.xz);
  // A little cross-current keeps the smaller highlights rolling over the swell.
  vec2 crossUv = mat2(.82, .57, -.57, .82) * surfaceDrift(vWorld.xz) * vec2(.127, .24);
  vec4 chop = texture2D(uOceanRipples, crossUv + swell.rg * .018 + vec2(-.006, .007) * uOceanTime);
  vec2 slope = mat2(.94, .34, -.34, .94) * ((swell.rg - .5) * vec2(.63, 1.));
  slope += mat2(.82, -.57, .57, .82) * ((chop.rg - .5) * vec2(.4, .64));
  float rough = (.79 + .38 * vWind) * smoothstep(.0, .29, wet);
  float tilt = dot(slope, vec2(-.6, .8)) * rough;
  float facet = clamp((dot(n, uOceanSunDir) - uOceanSunDir.y) * 10.0, -1.0, 1.0) * (1.0 - .45 * uOceanCalm) * deepCalm;
  vec3 color = mix(oceanWaterColorIn(water, depthAt.x) * (1.0 + uOceanFacet * facet), water.sky, vReflection);
  // Soft daylight on the few facets tipped furthest toward the sun; the smooth wave normal
  // rounds off each highlight so facets catch the light without sparkling.
  vec3 glintNormal = mix(n, vSmoothNormal, uOceanSpecular.z);
  glintNormal.xz = glintNormal.xz * (.74 - .55 * uOceanCalm) + slope * (.102 * rough);
  glintNormal = normalize(glintNormal);
  float glint = pow(max(dot(glintNormal, uOceanSpecularDir), 0.0), uOceanSpecular.y);
  float catchLight = smoothstep(.17, .50, tilt) * (.38 + .62 * vWind);
  // Pinpoints form where two moving ridges meet. Their edges soften with the
  // screen footprint, then the mip levels take over as the view widens.
  float crest = .52 * chop.g + .48 * swell.g;
  float blur = min(.18, fwidth(crest) * .55);
  float glitter = smoothstep(.66 - blur, .87 + blur, crest) * smoothstep(.045, .32, tilt);
  glint = uOceanSpecular.x * deepCalm * (oceanGlint(glint) * (.38 + .85 * chop.r)
    + (2.35 - .53 * uOceanCalm) * catchLight + 4.1 * glitter * (.42 + .58 * vWind));
  // Clear in the shallows, richer farther out, so the life below stays visible.
  float alpha = (mix(water.clarity.y, water.clarity.z, smoothstep(0.0, uOceanStops.y, depthAt.x)) + vReflection * .45) * shore;
  vec3 surf = breakers(vWorld.xz, swell, smoothstep(1.25, 2.4, depthAt.x));
  // Keep a small trace at the wet edge, including the bank's tiny cays.
  float lace = .24 + .76 * chop.a;
  float rim = lace * smoothstep(-.004, .004, wet) * (1.0 - smoothstep(.0, uOceanFoamParams.y, wet));
  float foam = foamCover(surf);
  foam = max(foam, uOceanFoamParams.x * .44 * rim);
  color *= 1.0 - vec3(.43, .18, .08) * surf.y;
  color = mix(color, uOceanFoam, foam);
  alpha = max(alpha, max(foam, .38 * surf.y));
  float edge = 1.0 - ${hazeGLSL('abs(vClipY)')};
  alpha *= edge;
  // Premultiplied: the surface transmits what is below and adds its own light on top. Blending
  // happens on display values, so the highlight (uOceanSun is display-space) is added as is.
  vec3 surface = litWater(linearToOutputTexel(vec4(color, 1.0)).rgb);
  surface = skyLight(surface, tilt * 2.25, mix(swell.b, chop.b, .32), smoothstep(.04, .42, wet) * (1.0 - foam));
  surface = mix(surface, vec3(.17, .83, .85), uOceanLight.z * foam * (.36 + .45 * lace));
  gl_FragColor = vec4(surface * alpha + oceanGleam(uOceanSun, glint) * (edge * shore), alpha);
}`;

// Lite tier: one opaque backdrop instead of seabed + surface. Waves still move the facets: lighting is
// evaluated per vertex (the facet shade held flat across each triangle, highlights blended smoothly
// between vertices). One filtered slope sample adds detail over the baked colors.
const LITE_VERTEX = /* glsl */ `
${WAVE_GLSL}
${WIND_VERTEX}
${WIND_GLINT}
uniform float uOceanSurface; uniform vec3 uOceanReflection; uniform vec3 uOceanSunDir;
uniform vec3 uOceanSpecular; uniform vec3 uOceanSpecularDir; uniform float uOceanFacet; uniform vec4 uOceanDepthArea;
attribute float aShoaling;
varying vec2 vMapUv;
varying vec2 vWaterPoint;
varying float vClipY;
varying vec2 vReflectionGlint;
flat varying float vFacet;
void main() {
  vec3 p = position;
  vec3 w = oceanWave(p.xz) * aShoaling;
  vec2 slope = oceanSlope(p.xz) * aShoaling;
  p += w;
  p.y += uOceanSurface;
  vec4 world = modelMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * viewMatrix * world;
  vClipY = gl_Position.y / gl_Position.w;
  vMapUv = (world.xz - uOceanDepthArea.xy) / uOceanDepthArea.zw;
  vWaterPoint = world.xz;
  oceanWind(world.xz);
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 toCamera = normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
  float fresnel = uOceanReflection.z + (1.0 - uOceanReflection.z) * pow(1.0 - clamp(dot(n, toCamera), 0.0, 1.0), uOceanReflection.y);
  vReflectionGlint = vec2(uOceanReflection.x * clamp(fresnel + .22 * smoothstep(-.4, 1.0, vClipY), 0.0, 1.0),
    uOceanSpecular.x * oceanGlint(pow(max(dot(n, uOceanSpecularDir), 0.0), uOceanSpecular.y)));
  vFacet = uOceanFacet * clamp((dot(n, uOceanSunDir) - uOceanSunDir.y) * 14.0, -1.0, 1.0) * (1.0 - .45 * uOceanCalm);
}`;

/** The lite map's alpha (the surface's opacity, which grows with depth) at the deep calm's depths (OCEAN.deepCalm): the lite tier's measure of how deep the water is. */
const LITE_CALM = [OCEAN.deepCalm.from, OCEAN.deepCalm.to].map((depth) => OCEAN.opacity.shallow + (OCEAN.opacity.deep - OCEAN.opacity.shallow) * smooth(0, OCEAN.shoreDepthRange.deep, depth));

const LITE_FRAGMENT = /* glsl */ `
${LIGHT_FRAGMENT}
${GLINT_FRAGMENT}
uniform sampler2D uOceanLiteMap; uniform vec3 uOceanSun; uniform vec3 uOceanSkyDisplay; uniform vec3 uOceanCardDisplay; uniform vec2 uOceanEdge;
varying vec2 vMapUv;
varying vec2 vWaterPoint;
varying float vClipY;
varying vec2 vReflectionGlint;
flat varying float vFacet;
void main() {
  vec4 baked = texture2D(uOceanLiteMap, vMapUv);
  float water = smoothstep(0.0, .12, baked.a);
  // Calmer facets and glints over deep water (its depth read from the surface's baked opacity), as on the full surface.
  float deepCalm = 1.0 - ${OCEAN.deepCalm.amount.toFixed(2)} * smoothstep(${LITE_CALM[0].toFixed(3)}, ${LITE_CALM[1].toFixed(3)}, baked.a);
  vec3 color = baked.rgb * (1.0 + vFacet * baked.a * deepCalm);
  color = mix(color, uOceanSkyDisplay, vReflectionGlint.x * .7 * water);
  vec4 swell = wavelets(vWaterPoint);
  float tilt = dot(swell.rg - .5, vec2(-.27, .96));
  float flash = smoothstep(.17, .5, tilt) * (.044 + .085 * vWind + .14 * smoothstep(.76, .96, swell.g));
  color = skyLight(litWater(color), tilt * .62, swell.b, water * .45);
  color += oceanGleam(uOceanSun, (vReflectionGlint.y * .7 + flash) * deepCalm) * water;
  vec3 surf = breakers(vWaterPoint, swell, smoothstep(.2, .26, baked.a));
  float foam = foamCover(surf);
  color *= 1.0 - vec3(.23, .10, .04) * surf.y;
  color = mix(color, litWater(vec3(.97, .99, 1.)), foam);
  vec3 surface = mix(color, uOceanCardDisplay, ${hazeGLSL('abs(vClipY)')});
  float rim = water * (1.0 - smoothstep(.11, .23, baked.a));
  gl_FragColor = vec4(surface + uOceanLight.z * rim * vec3(.0, .24, .19), 1.0);
}`;

const SEABED_VERTEX = /* glsl */ `

varying vec3 vWorld;
varying float vClipY;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
  vClipY = gl_Position.y / gl_Position.w;
}`;

const seabedFragment = (regions: number) => /* glsl */ `
${LIGHT_FRAGMENT}
uniform vec2 uOceanStops;
${DEPTH_GLSL}
${regionGlsl(regions)}
${NOISE_GLSL}
// The Coral Reef's coral seen from above (MOTTLE, OCEAN.reefCrest.coral): reef rock in two tones under a fine grain, patches of rose or
// ochre where one broad noise is high and sage where the same is low (one more colour for no more noise), their edges broken by the grain.
vec3 oceanCoral(vec2 p) {
  float grain = oceanNoise(p * ${MOTTLE.grain.toFixed(1)});
  float lay = oceanNoise(p * ${MOTTLE.lay.toFixed(1)} + 3.7);
  float kind = oceanNoise(p * ${MOTTLE.kind.toFixed(1)} - 5.1);
  vec3 c = mix(${glslColor(OCEAN.reefCrest.coral.rock[0])}, ${glslColor(OCEAN.reefCrest.coral.rock[1])}, smoothstep(.25, .75, grain * .55 + kind * .45));
  vec3 bloom = mix(${glslColor(OCEAN.reefCrest.coral.rose)}, ${glslColor(OCEAN.reefCrest.coral.ochre)}, smoothstep(.4, .6, kind));
  c = mix(c, bloom, smoothstep(${MOTTLE.bloom[0].toFixed(2)}, ${MOTTLE.bloom[1].toFixed(2)}, lay * .75 + grain * .25) * ${MOTTLE.bloom[2].toFixed(2)});
  // (sage where lay is low: one less the rising step, as GLSL leaves a step whose edges are the wrong way round undefined)
  return mix(c, ${glslColor(OCEAN.reefCrest.coral.sage)}, (1.0 - smoothstep(${MOTTLE.sage[0].toFixed(2)}, ${MOTTLE.sage[1].toFixed(2)}, lay * .8 + grain * .2)) * ${MOTTLE.sage[2].toFixed(2)});
}
${CAUSTICS_GLSL}
uniform vec3 uOceanCard;
uniform vec3 uOceanSeabed; uniform vec3 uOceanSunDir; uniform vec2 uOceanEdge;
uniform float uOceanSurface; uniform float uOceanTime;
varying vec3 vWorld;
varying float vClipY;
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (n.y < 0.0) n = -n;
  vec4 depthTexel = oceanDepthTexel(vWorld.xz);
  vec3 depthAt = oceanDepthOf(depthTexel);
  // The depth map is read from above, so a wall (the Coral Reef's outer slope) would keep the depth of its top all the way down it: the
  // deeper it really is here than the map says (by more than the seabed's own relief and a facet's sag from the profile, .3), the deeper the water over it reads (and the sooner it is all water color).
  // A steep facet reads the water's true depth over it where that is the deeper; a cliff (the top of the reef's wall, far steeper than any
  // island's drop-off) only its true depth, for the water's colour and for how its rock is seen through it: the map smears the deep floor's
  // depth up it, by as much as the crest wanders, which drew pale and dark streaks down it. So the wall fades evenly into the blue as it falls.
  // (level: 1 on the crest's top and the gentle slopes, 0 on the wall; cliff: 1 on a facet as steep as the reef's wall, to 1.2 under, on the
  // reef's coral or where the water is mostly the Coral Reef's (water.clarity.w over .7 to .8). The explorer's bank cays and its other
  // islands' islets have sides as steep, and keep the depth they always read: their water is at most .7 the reef's.)
  // (wallClear: how much of the coral's clear share a facet keeps, OCEAN.reefCrest.clear, below. A gentle facet, most of the picture, skips
  // the steep ones' work: level 1, cliff 0 and wallClear 1 there.)
  OceanWater water = oceanWaterAt(vWorld.xz);
  float trueDepth = max(0.0, uOceanSurface - vWorld.y), sunk = depthAt.x + 8.0 * max(0.0, trueDepth - depthAt.x - .3);
  float level = 1.0, wallClear = 1.0;
  if (n.y < .75) {
    level = smoothstep(.35, .75, n.y);
    float cliff = (1.0 - smoothstep(.2, .4, n.y)) * (1.0 - smoothstep(1.2, 1.6, trueDepth));
    cliff *= max(smoothstep(0.0, .02, depthTexel.a), smoothstep(.7, .8, water.clarity.w));
    depthAt.x = mix(mix(max(depthAt.x, trueDepth), trueDepth, cliff), sunk, level);
    depthAt.y = mix(depthAt.y, trueDepth, cliff);
    wallClear = 1.0 - (1.0 - level) * smoothstep(.2, .6, trueDepth);
  } else depthAt.x = sunk;
  // Wet sand at the waterline brightens to clean sand under the shallows, broken by seagrass.
  vec3 sand = mix(water.sandWet, water.sandShallow, smoothstep(-.02, .18, depthAt.y));
  sand = mix(sand, water.seagrass, depthAt.z * uOceanSeabed.z);
  // (the coral's noise only where there is coral; on the wall, plain reef rock: the map is read from above, so down a facet that falls away
  // the mottle's every colour would be drawn out into a streak)
  float reef = oceanReefOf(depthTexel).x;
  if (reef > 0.0) {
    vec3 coral = ${glslColor(OCEAN.reefCrest.coral.rock[0])} * .5 + ${glslColor(OCEAN.reefCrest.coral.rock[1])} * .5;
    if (level > 0.0) coral = mix(coral, oceanCoral(vWorld.xz), level);
    sand = mix(sand, coral, reef * .92);
  }
  // (a wall steeper than the reef's inner slope gets no light and shade of its facets: tall thin ones would read as stripes; nor, mostly,
  // does the crest's coral, whose grain is its texture: lit a facet at a time, its triangles would read as flat polygons of colour)
  sand *= 1.0 + uOceanSeabed.y * (1.0 - .7 * reef) * smoothstep(.05, .3, n.y) * clamp((dot(n, uOceanSunDir) - uOceanSunDir.y) * 6.0, -1.0, 1.0);
  // Sunlight the waves focus dances over the sand of the shallows, under water only, fading as it deepens (none worked out where it has faded to almost nothing).
  if (uOceanCaustics.x > 0.0 && depthAt.y > 0.0 && depthAt.x < 3.0 * uOceanCaustics.w) {
    float focus = oceanCaustics(vWorld.xz, uOceanTime);
    float sun = 1.0 - .34 * uOceanLight.y - .77 * uOceanLight.z;
    // The focused bands borrow light from adjacent sand. Let the web soften at night.
    sand *= 1.0 + sun * uOceanCaustics.x * (1.15 * focus - .18) * smoothstep(0.0, .08, depthAt.y) * exp(-depthAt.x / uOceanCaustics.w);
  }
  // Seen through the water's own hue (Beer-Lambert: red fades first), so the shallows glow aqua rather than milky.
  sand *= exp(-max(depthAt.y, 0.0) * water.absorb);
  // The deeper the seabed, the more it disappears into the water color.
  // (the crest's coral stands proud of the bottom, just under the surface: less of the water over it, OCEAN.reefCrest.clear; but down the
  // wall it takes the water's colour as the sand does once it is a little under, so the wall fades evenly into the blue)
  float fade = (1.0 - exp(-depthAt.x / water.clarity.x)) * (1.0 - ${OCEAN.reefCrest.clear.toFixed(2)} * reef * wallClear);
  vec3 color = mix(sand, oceanWaterColorIn(water, depthAt.x), fade);
  // Cooler, darker water on the seaward face of the shelf. Preserve the
  // pale lagoon, the crest itself and the open-water colour behind swimmers.
  float shelf = smoothstep(.24, 1.1, depthAt.x) * (1.0 - smoothstep(1.1, 2.9, depthAt.x));
  color *= vec3(1.0) - vec3(.24, .12, .045) * shelf * (1.0 - reef);
  color = mix(color, uOceanCard, ${hazeGLSL('abs(vClipY)')});
  gl_FragColor = vec4(litWater(linearToOutputTexel(vec4(color, 1.0)).rgb), 1.0);
}`;

/** How far the water reaches from every island's middle (units): the same each way, or farther across than in depth (the explorer's, on a wide screen). */
/** A jittered triangle lattice: irregular low-poly facets instead of a visible grid, `extent` units each way from every island's middle. */
function waterLattice(field: DepthField, config: OceanConfig, extent: WaterExtent) {
  // (its vertices are worked out in seabed-depth.ts, where their shoaling can be built ahead of time)
  const { positions, shoaling, surf, indices } = waterVertices(field.level, field.islands, field.profile, config, extent);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aSurf', new BufferAttribute(surf, 3));
  geometry.setAttribute('aShoaling', new Float32BufferAttribute(shoaling, 1));
  geometry.setIndex(new Uint16BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * The ocean's three materials, made here (and nowhere else) so that the warm-up (warm-up.ts) links exactly the programs the ocean will use: a ShaderMaterial's
 * program is found by its code, and the code depends on how many islands' waters (`habitats`) the ocean has.
 */
export const createWaterMaterial = (uniforms: OceanUniforms, habitats: number) => new ShaderMaterial({
  uniforms, vertexShader: WATER_VERTEX, fragmentShader: waterFragment(habitats),
  transparent: true, depthWrite: false, premultipliedAlpha: true, side: DoubleSide,
});
export const createSeabedMaterial = (uniforms: OceanUniforms, habitats: number) => new ShaderMaterial({
  uniforms, vertexShader: SEABED_VERTEX, fragmentShader: seabedFragment(habitats), depthWrite: false, depthTest: false, side: DoubleSide,
});
export const createLiteOceanMaterial = (uniforms: OceanUniforms) => new ShaderMaterial({
  uniforms, vertexShader: LITE_VERTEX, fragmentShader: LITE_FRAGMENT, depthWrite: false, depthTest: false, side: DoubleSide,
});

/** The water's surface, reaching `extent` units each way from every island (the Home card's view never sees past OCEAN.waterExtent; the explorer's water reaches farther). */
export function createWaterMesh(uniforms: OceanUniforms, field: DepthField, config: OceanConfig = OCEAN, extent: WaterExtent = OCEAN.waterExtent) {
  const geometry = waterLattice(field, config, extent);
  const material = createWaterMaterial(uniforms, field.habitats.length);
  const mesh = new Mesh(geometry, material);
  mesh.name = 'ocean-surface';
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  holdStill(mesh);
  return mesh;
}

/**
 * The ocean's first layer (the seabed, or the lite tier's backdrop: opaque, drawn before every animal) keeps the animals' key light in
 * the view of whatever camera draws it (uOceanKey: animalKeyInView), once a frame.
 */
function followCamera(mesh: Mesh, uniforms: OceanUniforms) {
  const key = uniforms.uOceanKey.value;
  mesh.onBeforeRender = (_renderer, _scene, camera: Camera) => { animalKeyInView(camera.matrixWorldInverse, key); };
  return mesh;
}

/**
 * Lite tier: the same wave lattice drawn once as an opaque backdrop, colored from
 * the baked map (see buildLiteOceanMap). Replaces the seabed and surface meshes.
 */
export function createLiteOceanMesh(uniforms: OceanUniforms, field: DepthField, config: OceanConfig = OCEAN, extent: WaterExtent = OCEAN.waterExtent) {
  const material = createLiteOceanMaterial(uniforms);
  const mesh = new Mesh(waterLattice(field, config, extent), material);
  mesh.name = 'ocean-lite';
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  holdStill(mesh);
  return followCamera(mesh, uniforms);
}

/**
 * The seabed's triangles from the terrain on, the farthest from the camera first (the coarse floor before it, which the terrain lies
 * over, as it is). The seabed is drawn without depth testing, so what is nearer must be drawn later: a wall as steep as the Coral
 * Reef's outer one hides the floor beyond the crest, and drawn in the order the lattice has them (inner ring to outer) that floor
 * would be drawn over the crest. Judged by each triangle's middle, which is near enough for a terrain of small triangles.
 */
function farthestFirst(positions: readonly number[], indices: readonly number[], from: number) {
  const count = (indices.length - from) / 3, far = new Float64Array(count), order = Array.from({ length: count }, (_, t) => t), length = Math.hypot(SLANT.y, SLANT.z);
  for (let t = 0; t < count; t++) {
    let y = 0, z = 0;
    for (let k = 0; k < 3; k++) { const p = indices[from + t * 3 + k] * 3; y += positions[p + 1]; z += positions[p + 2]; }
    far[t] = -(y * SLANT.y + z * SLANT.z) / (3 * length);
  }
  order.sort((a, b) => far[b] - far[a] || a - b);
  const sorted = indices.slice(0, from);
  for (const t of order) sorted.push(indices[from + t * 3], indices[from + t * 3 + 1], indices[from + t * 3 + 2]);
  return sorted;
}

/**
 * The seabed: a radial terrain around each island (beach slope, sandy shelf, reef
 * drop-off, deep floor) with a little relief. It is a backdrop drawn first without
 * depth testing, so swimmers are never hidden behind it. Under water that reaches
 * past OCEAN.waterExtent (`reach`, the explorer's), the deep floor goes on under all
 * of it, past the water's corners. With several islands, each one's terrain stops
 * short of its neighbours' and a coarse deep floor lies under the open sea between
 * them (drawn first, so the islands' terrain lies over it).
 */
export function createSeabedMesh(uniforms: OceanUniforms, field: DepthField, reach: WaterExtent = OCEAN.waterExtent) {
  // (its triangles are made in seabed-lattice.ts: the animals swim over the same ones)
  const { positions, indices, terrain } = field.lattice(reach);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(new Uint16BufferAttribute(farthestFirst(positions, indices, terrain), 1));
  geometry.computeBoundingSphere();
  const material = createSeabedMaterial(uniforms, field.habitats.length);
  const mesh = new Mesh(geometry, material);
  mesh.name = 'ocean-seabed';
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  holdStill(mesh);
  return followCamera(mesh, uniforms);
}
