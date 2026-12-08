import { DoubleSide, FrontSide, MeshLambertMaterial, Vector3, Vector4, type Material, type WebGLProgramParametersWithUniforms } from 'three';
import type { OceanUniforms } from './ocean-mesh';
import { costOff } from './cost-switches';

/**
 * The wind on the islands (docs/ambient-life.md, "Wind"): what grows on a coast sways and flutters in gusts that roll across the island,
 * worked out in the vertex shader on the island's water clock (uOceanTime, so it stills with the water under Reduce Motion or a pause), with
 * no change to the coasts' geometry (they ship baked, bit for bit). Every coast's flat, vertex-coloured solid is drawn with one
 * material made here (createCoastMaterial), so that there are exactly two coast programs, one- and two-sided, whatever each coast's wind.
 *
 * What moves is told by height alone, and so is always continuous (a palm's crown never parts from its trunk): nothing below `from` (the
 * beaches, the jetty, the boat, the ground: a vertex there costs one compare), then more and more up to `to`, where it sways in full (the
 * weight is the square of a smoothstep, so the foot of the band barely moves). Where the ground rises (a hill: `rise`), the band rises with
 * it. In a calm circle (the lighthouse, the wreck's funnel and mast) nothing moves at all.
 */
export type CoastWind = {
  /** Heights (the mesh's own units) where the sway begins and where it is full. */
  from: number; to: number;
  /** How far the tallest crowns sway (units) at the height of a gust; 0 for a coast with nothing that sways. */
  amp: number;
  /** Where the ground rises under the band (a hill), lifting it: its middle (x, z), its height and how far it reaches; the rise is (1 - d / reach)^1.4. */
  rise?: { x: number; z: number; height: number; reach: number };
  /** Circles (x, z, radius) where nothing moves: what is built, standing taller than the band's foot. At most COAST_CALM. */
  calm?: readonly (readonly [number, number, number])[];
  /** Added to a vertex's position for its place on the island (a mesh made about its own foot, as the reef's level-4 palm is). */
  offset?: readonly [number, number];
};

/** How many calm circles a coast may have. */
export const COAST_CALM = 4;
/**
 * The wind (OCEAN-independent: the shore's own): the way it blows over the islands (a unit vector in x, z), the same way the volcano's steam
 * drifts (volcanic-coast.tsx STEAM.drift); how fast its gusts roll across (radians a second, and radians a unit along it); how fast each crown
 * swings, and its leaflets flutter (radians a second).
 */
export const WIND = {
  way: [.942, -.336] as const,
  gust: { rate: 1.6, wave: 1.9, slow: .45, slowWave: .6 },
  swing: { rate: 2.3, wave: [2.1, 1.7] as const },
  flutter: { rate: 7.3, wave: [17, 13, 19] as const, share: .12 },
};
/** A coast with nothing that sways: every vertex exits at the first compare. */
export const STILL: CoastWind = { from: 1e4, to: 1e4 + 1, amp: 0 };

/** The sway's uniforms on a material (shared with an islet's rising copy, islet-material.ts, so it sways as the coast does). */
type SwayUniforms = {
  uCoastTime: { value: number };
  uCoastBand: { value: Vector4 }; uCoastRise: { value: Vector4 }; uCoastCalm: { value: Vector4[] }; uCoastOffset: { value: Vector3 };
};
const swayOf = new WeakMap<Material, (shader: WebGLProgramParametersWithUniforms) => void>();

const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);
const way = `vec2(${f(WIND.way[0])}, ${f(WIND.way[1])})`, cross = `vec2(${f(-WIND.way[1])}, ${f(WIND.way[0])})`;

/** The vertex GLSL, after `#include <begin_vertex>`: `transformed` swayed. Mirrored in JavaScript by coastSwayAt, for the tests. */
export const COAST_SWAY_GLSL = /* glsl */ `
  // The wind (coast-material.ts): nothing moves below the band's foot.
  if (transformed.y > uCoastBand.x) {
    vec2 coastAt = transformed.xz + uCoastOffset.xz;
    // (only a coast with a hill lifts its band, the Kelp Forest's: no other pays for the lift)
    float coastLift = 0.0;
    if (uCoastRise.z > 0.0) coastLift = uCoastRise.z * pow(max(0.0, 1.0 - distance(coastAt, uCoastRise.xy) / uCoastRise.w), 1.4);
    float coastW = smoothstep(uCoastBand.x + coastLift, uCoastBand.y + coastLift, transformed.y);
    coastW *= coastW * uCoastBand.z;
    // (as many calm circles as the coast has, uCoastBand.w: the Shipwreck's alone has any)
    for (int i = 0; i < ${COAST_CALM}; i++) {
      if (float(i) >= uCoastBand.w) break;
      coastW *= smoothstep(uCoastCalm[i].z * .7, uCoastCalm[i].z, distance(coastAt, uCoastCalm[i].xy));
    }
    if (coastW > 0.0) {
      // Gusts rolling across the island with the wind, each crown's own swing in them, and its leaflets' flutter at the tips.
      float coastAlong = dot(coastAt, ${way});
      float coastGust = (.5 + .5 * sin(coastAlong * ${f(WIND.gust.wave)} - uCoastTime * ${f(WIND.gust.rate)})) * (.6 + .4 * sin(coastAlong * ${f(WIND.gust.slowWave)} - uCoastTime * ${f(WIND.gust.slow)} + 1.3));
      float coastSwing = sin(uCoastTime * ${f(WIND.swing.rate)} + dot(coastAt, vec2(${f(WIND.swing.wave[0])}, ${f(WIND.swing.wave[1])})));
      float coastFlutter = sin(uCoastTime * ${f(WIND.flutter.rate)} + dot(vec3(coastAt.x, transformed.y, coastAt.y), vec3(${f(WIND.flutter.wave[0])}, ${f(WIND.flutter.wave[1])}, ${f(WIND.flutter.wave[2])})));
      transformed.xz += (${way} * (coastGust * (.55 + .45 * coastSwing)) + ${cross} * (.3 * coastSwing * coastGust + ${f(WIND.flutter.share)} * coastFlutter * coastW / max(uCoastBand.z, 1e-6))) * coastW;
    }
  }`;

/** The JavaScript twin of COAST_SWAY_GLSL (for the tests and measures): how far (x, z) a vertex at (x, y, z) of a coast with this wind is moved at `time`. */
export function coastSwayAt(wind: CoastWind, x: number, y: number, z: number, time: number, out = { x: 0, z: 0 }) {
  out.x = 0; out.z = 0;
  if (!(y > wind.from)) return out;
  const ax = x + (wind.offset?.[0] ?? 0), az = z + (wind.offset?.[1] ?? 0);
  const rise = wind.rise, lift = rise ? rise.height * Math.max(0, 1 - Math.hypot(ax - rise.x, az - rise.z) / rise.reach) ** 1.4 : 0;
  const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let w = smooth(wind.from + lift, wind.to + lift, y);
  w *= w * wind.amp;
  for (const [cx, cz, r] of wind.calm ?? []) w *= smooth(r * .7, r, Math.hypot(ax - cx, az - cz));
  if (!(w > 0)) return out;
  const along = ax * WIND.way[0] + az * WIND.way[1];
  const gust = (.5 + .5 * Math.sin(along * WIND.gust.wave - time * WIND.gust.rate)) * (.6 + .4 * Math.sin(along * WIND.gust.slowWave - time * WIND.gust.slow + 1.3));
  const swing = Math.sin(time * WIND.swing.rate + ax * WIND.swing.wave[0] + az * WIND.swing.wave[1]);
  const flutter = Math.sin(time * WIND.flutter.rate + ax * WIND.flutter.wave[0] + y * WIND.flutter.wave[1] + az * WIND.flutter.wave[2]);
  const a = gust * (.55 + .45 * swing), c = .3 * swing * gust + WIND.flutter.share * flutter * w / Math.max(wind.amp, 1e-6);
  out.x = (WIND.way[0] * a - WIND.way[1] * c) * w;
  out.z = (WIND.way[1] * a + WIND.way[0] * c) * w;
  return out;
}

/** Give a coast's material the wind: shader only, and the same program for every coast (with the same three.js settings). Returns the material. */
export function coastSway<M extends Material>(material: M, ocean: Pick<OceanUniforms, 'uOceanTime'> | null | undefined, wind: CoastWind): M {
  const calm = Array.from({ length: COAST_CALM }, (_, i) => {
    const circle = wind.calm?.[i];
    // (an unused circle lies far off, where it calms nothing)
    return circle ? new Vector4(circle[0], circle[1], circle[2], 0) : new Vector4(1e4, 1e4, 1, 0);
  });
  if ((wind.calm?.length ?? 0) > COAST_CALM) throw new Error(`a coast has at most ${COAST_CALM} calm circles`);
  const rise = wind.rise;
  const uniforms: SwayUniforms = {
    // (the island's water clock itself, under a name of the coast's own: the islet's rising copy declares the ocean's)
    uCoastTime: ocean?.uOceanTime ?? { value: 0 },
    uCoastBand: { value: new Vector4(wind.from, wind.to, wind.amp, wind.calm?.length ?? 0) },
    uCoastRise: { value: rise ? new Vector4(rise.x, rise.z, rise.height, rise.reach) : new Vector4(0, 0, 0, 1) },
    uCoastCalm: { value: calm },
    uCoastOffset: { value: new Vector3(wind.offset?.[0] ?? 0, 0, wind.offset?.[1] ?? 0) },
  };
  const inject = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `uniform float uCoastTime;\nuniform vec4 uCoastBand;\nuniform vec4 uCoastRise;\nuniform vec4 uCoastCalm[${COAST_CALM}];\nuniform vec3 uCoastOffset;\n${shader.vertexShader}`
      // (still, under a measuring switch: cost-switches.ts)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${costOff('wind') ? '' : COAST_SWAY_GLSL}`);
  };
  swayOf.set(material, inject);
  material.onBeforeCompile = inject;
  material.customProgramCacheKey = () => COAST_KEY;
  return material;
}
/** The coasts' program's name (with three.js's own settings: one- or two-sided). */
export const COAST_KEY = 'coast-sway-v1';

/** What gives `material` its wind, for a copy of it that must sway the same (an islet's rising copy: islet-material.ts); null if it has none. */
export const coastSwayOf = (material: Material) => swayOf.get(material) ?? null;

/** A coast's flat-shaded, vertex-coloured solid, swaying in the wind (two-sided where the coast's parts are open: fronds, the wreck's plates). */
export function createCoastMaterial(ocean: Pick<OceanUniforms, 'uOceanTime'> | null | undefined, wind: CoastWind, twoSided: boolean) {
  return coastSway(new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: twoSided ? DoubleSide : FrontSide }), ocean, wind);
}
