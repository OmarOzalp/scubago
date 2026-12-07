import { ShaderChunk, Vector4 } from 'three';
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
 *   sun and darkens a shade on the side away from it, so a body separates from the blue behind it,
 *   deep down too. Mixed in, never added, so it never glows.
 *
 * Props drawn with the animals' program (the reef's rocks, coral and wreck: prepareUnderwater) have an
 * amount of 0, which leaves them exactly as they were.
 */

/** x: how much of the animals' look (0 none, as for the reef's rocks; 1 an animal), y: sheen strength, z: sheen sharpness, w: rim strength. */
export type AnimalLook = readonly [amount: number, sheen: number, shininess: number, rim: number];

/** The look of an animal with nothing of its own: a little wet sheen and a soft rim. */
export const ANIMAL_LOOK: AnimalLook = [1, .18, 18, .45];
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

/** The look an animal of this model is drawn with (`undefined`: a model with nothing of its own). */
export function animalLook(model?: MarineModel): AnimalLook {
  const sheen = model ? SHEEN[model] : undefined;
  return sheen ? [ANIMAL_LOOK[0], sheen[0], sheen[1], ANIMAL_LOOK[3]] : ANIMAL_LOOK;
}

/** How far past a body's shoulder the sun reaches (in the cosine of its angle: 0 is plain Lambert's edge), and where it is full. */
const WRAP = .1, STEP = .75;

/** Declarations the animals' fragment shader needs (once, at its top). */
export const ANIMAL_PARS = 'uniform vec4 animalLook;\n';

/**
 * The renderer's direct light with its terminator wrapped (Lambert's and Phong's chunks share the line), weighted by the look's
 * amount so a prop keeps plain Lambert.
 */
function wrappedLights(chunk: 'lights_lambert_pars_fragment' | 'lights_phong_pars_fragment') {
  const plain = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  const source = ShaderChunk[chunk];
  if (!source.includes(plain)) throw new Error(`animal-shading: ${chunk} no longer has the line it wraps`);
  return source.replace(plain, `float dotNL = dot( geometryNormal, directLight.direction );
	// A soft, wrapped step: the sun reaches a little past the shoulder, then the shade falls off over a short band, as a brush lays it.
	dotNL = mix( saturate( dotNL ), smoothstep( ${(-WRAP).toFixed(2)}, ${STEP.toFixed(2)}, dotNL ), .5 * animalLook.x );`);
}

/**
 * GLSL after the lights are summed (`reflectedLight`, `normal` and `geometryViewDir` in scope): counter-shading on the summed light,
 * then the sheen added on top. Declares `animalUp` (world up, in view space) for what follows.
 */
const AFTER_LIGHTS = /* glsl */ `
	vec3 animalUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
	float animalUpness = dot( normal, animalUp );
	// Counter-shading: the belly paler (light bounced up off the sand), the back a touch darker.
	reflectedLight.indirectDiffuse *= 1.0 + .35 * animalLook.x * smoothstep( .1, -.7, animalUpness );
	reflectedLight.directDiffuse *= 1.0 - .12 * animalLook.x * smoothstep( .3, 1.0, animalUpness );`;

const SHEEN_GLSL = /* glsl */ `
	#if NUM_DIR_LIGHTS > 0
		// The sun's narrow highlight on wet skin.
		vec3 animalHalf = normalize( directionalLights[ 0 ].direction + geometryViewDir );
		outgoingLight += directionalLights[ 0 ].color * ( animalLook.y * pow( saturate( dot( normal, animalHalf ) ), animalLook.z ) * RECIPROCAL_PI );
	#endif`;

/**
 * GLSL for the rim, given the colour it takes on (a GLSL vec3) and how much of it is left (a GLSL float: less of it deep down or
 * fading out of sight). Mixed toward a pale tint of the water rather than added, so an edge lightens but never glows.
 */
export const animalRimGLSL = (color: string, keep = '1.0') => /* glsl */ `
	// The silhouette's edge: catching the light in a pale tint of the water on the side toward the sun, a shade darker on the side away
	// from it, so the body stands out from the blue behind it as a rounded form.
	float animalRim = 1.0 - saturate( dot( normal, geometryViewDir ) );
	animalRim *= animalRim * animalRim * animalLook.w * (${keep});
	#if NUM_DIR_LIGHTS > 0
		float animalSunward = dot( normal, directionalLights[ 0 ].direction );
	#else
		float animalSunward = dot( normal, animalUp );
	#endif
	outgoingLight = mix( outgoingLight, ${color}, animalRim * smoothstep( -.15, .55, animalSunward ) );
	outgoingLight *= 1.0 - .4 * animalRim * smoothstep( .05, -.6, animalSunward );`;

/**
 * Give a Lambert (or, for the tuna school, Phong) shader the animals' light: wrapped diffuse, counter-shading and the sheen. `look` is
 * the uniform holding its AnimalLook. The rim is the water's (animalRimGLSL, placed by the caller after its tint): the close-up, out of
 * the water and seen from the side across broad surfaces, has none (there it only greyed a turtle's shell or a manta's back).
 */
export function shadeAnimal(shader: { uniforms: Record<string, { value: unknown }>; fragmentShader: string }, look: { value: Vector4 }, phong = false) {
  const chunk = phong ? 'lights_phong_pars_fragment' : 'lights_lambert_pars_fragment';
  shader.uniforms.animalLook = look;
  shader.fragmentShader = `${ANIMAL_PARS}${shader.fragmentShader}`
    .replace(`#include <${chunk}>`, wrappedLights(chunk))
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${AFTER_LIGHTS}`)
    .replace('#include <envmap_fragment>', `${SHEEN_GLSL}\n\t#include <envmap_fragment>`);
}

/** The uniform for a material's look: its own (userData.animalLook, set by animalMaterial) or, for anything else, a prop's. */
export function lookUniform(userData: { animalLook?: AnimalLook } | undefined) {
  return { value: new Vector4(...(userData?.animalLook ?? PROP_LOOK)) };
}
