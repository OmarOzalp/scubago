import { ShaderChunk, Vector4, type Matrix4, type Vector3 } from 'three';
import type { MarineModel } from '@/lib/swimming';

/**
 * The animals' own light: a field guide's painted look rather than plain matte diffuse, on top of the
 * same hemisphere and sun as the island (sanctuary-environment.tsx). Four terms, all per pixel, no
 * textures, no extra draw calls:
 *
 * - **Wrapped diffuse.** The sun reaches a little past each body's shoulder, then the shade falls off over a
 *   short, soft band (a smooth step, not Lambert's long ramp), so a flank reads as a rounded form with a
 *   painted shadow shape rather than a flat grey cut-out.
 * - **Counter-shading.** World up decides it: the back a touch darker, the belly paler (light bounced
 *   up off the sand), as fish are coloured and lit in the water.
 * - **Sheen.** A narrow highlight of the sun on wet skin (Blinn), per species: strong on a dolphin,
 *   an orca or a silver trevally, faint on a shark's matte hide, all but none on an octopus.
 * - **Rim.** The silhouette's edge catches the light in a pale tint of the water on the side toward the
 *   key light and darkens on the side away from it, so a body separates from the blue behind it,
 *   deep down too. Mixed in, never added, so it never glows.
 *
 * In the water (`shadeAnimal`'s `water`: the water's copy of an animal, and the tuna) the sheen and the rim
 * follow a key light of their own (ANIMAL_KEY), high and off to the back left, rather than the island's sun,
 * which shines from almost behind the camera, so every back has one bright edge and one dark edge and a
 * glint that slides along it rather than a dot in its middle. The close-up (no water) is lit as it always was.
 *
 * Props drawn with the animals' program (the reef's rocks, coral and wreck: prepareUnderwater) have an
 * amount of 0, which leaves them exactly as they were.
 */

/** x: how much of the animals' look (0 none, as for the reef's rocks; 1 an animal), y: sheen strength, z: sheen sharpness, w: rim strength. */
export type AnimalLook = readonly [amount: number, sheen: number, shininess: number, rim: number];

/** The look of an animal with nothing of its own: a little wet sheen and a soft rim. */
export const ANIMAL_LOOK: AnimalLook = [1, .18, 18, .55];
/** Not an animal (a rock, coral or the wreck sharing the animals' program): plain diffuse, as before. */
export const PROP_LOOK: AnimalLook = [0, 0, 1, 0];

/**
 * Each species' sheen (strength, sharpness), where it differs from ANIMAL_LOOK's: glossy, wet-skinned mammals; silver,
 * mirror-scaled fish; a turtle's polished shell; the sharks' sandpaper skin a little duller; soft-bodied animals matte.
 */
const SHEEN: Partial<Record<MarineModel, readonly [number, number]>> = {
  'bottlenose-dolphin': [.5, 36], orca: [.55, 40], 'humpback-whale': [.38, 28], 'sperm-whale': [.38, 28],
  'california-sea-lion': [.45, 32], 'harbor-seal': [.45, 32], dugong: [.3, 24], 'sea-otter': [.08, 10],
  'giant-trevally': [.55, 30], tarpon: [.6, 32], 'great-barracuda': [.5, 30], sailfish: [.45, 30],
  'green-turtle': [.3, 26], 'hawksbill-turtle': [.32, 26], 'loggerhead-turtle': [.3, 26], 'leatherback-turtle': [.35, 22],
  'golden-jellyfish': [.4, 30], 'marine-iguana': [.2, 20],
  'day-octopus': [.08, 10], 'giant-cuttlefish': [.1, 12], 'giant-moray': [.3, 24], 'leafy-seadragon': [.06, 10],
  shark: [.12, 16], 'whale-shark': [.12, 14], 'tiger-shark': [.12, 16], 'great-white-shark': [.14, 16], 'scalloped-hammerhead': [.12, 16],
};

/**
 * A model's grade in the water: its saturation, its contrast about its own average shade, its brightness, and how much of the water's
 * own colour it takes on with depth (underwaterTintGLSL; 1, 1, 1, 1: as painted, and all of the water's, as the kelp takes).
 * A grade only, never a recolour, so the field guide's markings stay true: grey sharks and the whales take more contrast (their pale
 * and dark markings apart) and more light (the slate-backed ones, whose backs are no paler than the deep water, the most, so that they
 * stand clear of it as the paler grey ones do), the dark-backed manta and sperm whale more light too, and the colourful fish and
 * turtles a little more of their own colour, which the water drains as it veils them, and less of the water's, so it keeps its hue.
 * The whale shark, whose slate back seen from above (its many white spots apart) is as dark as the deep water, takes the most light of
 * all, so that its body reads clear of the water as the other sharks' do, its spots still the brightest of it. (Taking less of the water's
 * tint does not part it from the water: at its depth the tint is a paler blue than the deep water seen from above, so less of it only
 * darkens its back toward the deep water's shade.)
 */
export type AnimalGrade = readonly [saturation: number, contrast: number, brightness: number, water: number];
/** As painted. */
export const NO_GRADE: AnimalGrade = [1, 1, 1, 1];
const GREY: AnimalGrade = [1, 1.25, 1.12, 1], SLATE: AnimalGrade = [1, 1.1, 1.5, 1], DARK: AnimalGrade = [1, 1.25, 1.15, 1];
const WHALE_SHARK: AnimalGrade = [1, 1.1, 2.7, 1];
/** A colourful fish or turtle: `saturation` more of its own colour, and less of the water's (COLOURFUL_WATER). */
const COLOURFUL_WATER = .7;
const BRIGHT = (saturation: number, contrast = 1, brightness = 1): AnimalGrade => [saturation, contrast, brightness, COLOURFUL_WATER];
const GRADE: Partial<Record<MarineModel, AnimalGrade>> = {
  shark: GREY, 'grey-reef-shark': GREY, 'blacktip-reef-shark': GREY, 'lemon-shark': GREY, 'sand-tiger-shark': GREY, 'thresher-shark': GREY,
  'oceanic-whitetip': SLATE, 'great-white-shark': SLATE, 'bull-shark': SLATE, 'galapagos-shark': SLATE, 'whitetip-reef-shark': SLATE,
  'scalloped-hammerhead': SLATE, 'tiger-shark': SLATE, 'nurse-shark': SLATE, sawfish: SLATE,
  'whale-shark': WHALE_SHARK, 'humpback-whale': GREY, orca: GREY, 'sperm-whale': DARK,
  manta: DARK, 'reef-manta': DARK, 'oceanic-manta': DARK,
  garibaldi: BRIGHT(1.15), clownfish: BRIGHT(1.2), 'king-angelfish': BRIGHT(1.25), lionfish: BRIGHT(1.2), 'reef-fish': BRIGHT(1.2),
  'napoleon-wrasse': BRIGHT(1.2), 'bumphead-parrotfish': BRIGHT(1.2), batfish: BRIGHT(1.15), 'golden-jellyfish': BRIGHT(1.15),
  'leafy-seadragon': BRIGHT(1.2), sailfish: BRIGHT(1.2), 'giant-trevally': BRIGHT(1.15, 1.1, 1.04), tarpon: BRIGHT(1.15, 1.1, 1.04),
  'green-turtle': BRIGHT(1.2), 'hawksbill-turtle': BRIGHT(1.2), 'loggerhead-turtle': BRIGHT(1.2), 'leatherback-turtle': BRIGHT(1.15, 1.15, 1.04),
};

/** Each model's look, made once, so the look a material carries also says whose grade it is (gradeOf). */
const looks = new Map<MarineModel, AnimalLook>();
const grades = new WeakMap<AnimalLook, AnimalGrade>();

/** The look an animal of this model is drawn with (`undefined`: a model with nothing of its own). */
export function animalLook(model?: MarineModel): AnimalLook {
  if (!model) return ANIMAL_LOOK;
  let look = looks.get(model);
  if (!look) {
    const sheen = SHEEN[model];
    look = Object.freeze(sheen ? [ANIMAL_LOOK[0], sheen[0], sheen[1], ANIMAL_LOOK[3]] : [...ANIMAL_LOOK]) as unknown as AnimalLook;
    looks.set(model, look);
    grades.set(look, animalGrade(model));
  }
  return look;
}

/** A model's grade in the water (AnimalGrade). */
export const animalGrade = (model?: MarineModel): AnimalGrade => (model && GRADE[model]) || NO_GRADE;
/**
 * The grade for an animal's material, from the look it carries (animalMaterial keeps animalLook(model) in its userData; marine-loader.ts):
 * none for a look that is not a model's own (a prop's, the warm-up's stand-in).
 */
export const gradeOf = (look: AnimalLook | undefined): AnimalGrade => (look && grades.get(look)) || NO_GRADE;

/**
 * The key light the animals in the water are modelled by (toward it, world space): high and off to the back left, well off the
 * camera's axis, where the island's sun is almost behind the camera (18.6° off it, so its rim and sheen fell flat in the middle of every back).
 */
export const ANIMAL_KEY = [-.5, .6, -.62] as const;
/**
 * The key light in view space, for a camera's view matrix (its matrixWorldInverse), into `out`: what the water's shaders take it as
 * (uOceanKey, one of the ocean's uniforms: ocean-mesh.ts works it out once a frame, not every pixel). Makes nothing.
 */
export const animalKeyInView = (view: Matrix4, out: Vector3) => out.set(ANIMAL_KEY[0], ANIMAL_KEY[1], ANIMAL_KEY[2]).transformDirection(view);

/** How far past a body's shoulder the sun reaches (in the cosine of its angle: 0 is plain Lambert's edge), and where it is full. */
const WRAP = .1, STEP = .75;

/** Declarations the animals' fragment shader needs (once, at its top). */
export const ANIMAL_PARS = 'uniform vec4 animalLook;\n';
/** In the water only: the define the water's chunks are written for, and the key light in view space (ANIMAL_KEY, as uOceanKey: animalKeyInView). */
const WATER_PARS = '#define ANIMAL_WATER\nuniform vec3 uOceanKey;\n#define ANIMAL_KEY uOceanKey\n';

/**
 * The renderer's direct light with its terminator wrapped (Lambert's and Phong's chunks share the line), weighted by the look's
 * amount so a prop keeps plain Lambert.
 */
function wrappedLights(chunk: 'lights_lambert_pars_fragment' | 'lights_phong_pars_fragment', water: boolean) {
  const plain = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  const source = ShaderChunk[chunk];
  if (!source.includes(plain)) throw new Error(`animal-shading: ${chunk} no longer has the line it wraps`);
  const wrapped = source.replace(plain, `float dotNL = dot( geometryNormal, directLight.direction );
	// A soft, wrapped step: the sun reaches a little past the shoulder, then the shade falls off over a short band, as a brush lays it.
	dotNL = mix( saturate( dotNL ), smoothstep( ${(-WRAP).toFixed(2)}, ${STEP.toFixed(2)}, dotNL ), .5 * animalLook.x );`);
  if (chunk !== 'lights_phong_pars_fragment' || !water) return wrapped;
  // (Phong, the tuna, in the water: the glint is the key light's, so it flashes along a fish's flank as it banks into a turn)
  const glint = 'BRDF_BlinnPhong( directLight.direction,';
  if (!wrapped.includes(glint)) throw new Error(`animal-shading: ${chunk} no longer has the glint it keys`);
  return wrapped.replace(glint, 'BRDF_BlinnPhong( ANIMAL_KEY,');
}

/**
 * GLSL after the lights are summed (`reflectedLight`, `normal` and `geometryViewDir` in scope): counter-shading on the summed light,
 * then the sheen added on top. Declares `animalUp` (world up, in view space) for what follows, and in the water `animalKey` (the key
 * light, view space). In the water the back keeps all its light: the key light's edges model it, and the water darkens it enough.
 */
const afterLights = (water: boolean) => /* glsl */ `
	vec3 animalUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
	float animalUpness = dot( normal, animalUp );
	// Counter-shading: the belly paler (light bounced up off the sand), the back a touch darker.
	reflectedLight.indirectDiffuse *= 1.0 + .35 * animalLook.x * smoothstep( .1, -.7, animalUpness );${water ? `
	vec3 animalKey = ANIMAL_KEY;` : `
	reflectedLight.directDiffuse *= 1.0 - .12 * animalLook.x * smoothstep( .3, 1.0, animalUpness );`}`;

/** The narrow highlight on wet skin: the sun's in the close-up, the key light's in the water. */
const sheenGLSL = (water: boolean) => /* glsl */ `
	#if NUM_DIR_LIGHTS > 0
		// The sun's narrow highlight on wet skin${water ? ' (in the water, at the key light)' : ''}.
		vec3 animalHalf = normalize( ${water ? 'animalKey' : 'directionalLights[ 0 ].direction'} + geometryViewDir );
		outgoingLight += directionalLights[ 0 ].color * ( animalLook.y * pow( saturate( dot( normal, animalHalf ) ), animalLook.z ) * RECIPROCAL_PI );
	#endif`;

/**
 * GLSL for the rim, given the colour it takes on (a GLSL vec3) and how much of it is left (a GLSL float: less of it deep down or
 * fading out of sight). Mixed toward a pale tint of the water rather than added, so an edge lightens but never glows.
 */
export const animalRimGLSL = (color: string, keep = '1.0') => /* glsl */ `
	// The silhouette's edge: catching the key light in a pale tint of the water on the side toward it, darker on the side away from it,
	// so the body stands out from the blue behind it as a rounded form lit from one side (in the water only: shadeAnimal's water).
	float animalRim = 1.0 - saturate( dot( normal, geometryViewDir ) );
	animalRim *= animalRim * animalLook.w * (${keep});
	#ifndef ANIMAL_WATER
		// (out of the water there is no key light of the water's: the rim is lit from above)
		vec3 animalKey = animalUp;
	#endif
	float animalSunward = dot( normal, animalKey );
	outgoingLight = mix( outgoingLight, ${color}, animalRim * smoothstep( -.15, .55, animalSunward ) );
	outgoingLight *= 1.0 - .55 * animalRim * smoothstep( .05, -.6, animalSunward );`;

/**
 * Give a Lambert (or, for the tuna school, Phong) shader the animals' light: wrapped diffuse, counter-shading and the sheen. `look` is
 * the uniform holding its AnimalLook. The rim is the water's (animalRimGLSL, placed by the caller after its tint): the close-up, out of
 * the water and seen from the side across broad surfaces, has none (there it only greyed a turtle's shell or a manta's back). `water`:
 * an animal in the water, keyed by ANIMAL_KEY (the close-up's program, marine-animal-v1, is left exactly as it was), whose shader's uniforms
 * hold the ocean's (createOceanUniforms: uOceanKey).
 */
export function shadeAnimal(shader: { uniforms: Record<string, { value: unknown }>; fragmentShader: string }, look: { value: Vector4 }, phong = false, water = false) {
  const chunk = phong ? 'lights_phong_pars_fragment' : 'lights_lambert_pars_fragment';
  shader.uniforms.animalLook = look;
  shader.fragmentShader = `${ANIMAL_PARS}${water ? WATER_PARS : ''}${shader.fragmentShader}`
    .replace(`#include <${chunk}>`, wrappedLights(chunk, water))
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${afterLights(water)}`)
    .replace('#include <envmap_fragment>', `${sheenGLSL(water)}\n\t#include <envmap_fragment>`);
}

/** The uniform for a material's look: its own (userData.animalLook, set by animalMaterial) or, for anything else, a prop's. */
export function lookUniform(userData: { animalLook?: AnimalLook } | undefined) {
  return { value: new Vector4(...(userData?.animalLook ?? PROP_LOOK)) };
}
