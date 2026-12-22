import { Color, Matrix4, ShaderChunk, Vector3, Vector4 } from 'three';
import type { MacroSpecies } from '@/lib/macro-life';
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
 * glint that slides along it rather than a dot in its middle. The close-up (/inspect's stage, no water: `shadeCloseUp`) is keyed by it
 * too, with slow caustics of its own.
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

/** What is drawn with the animals' light: a swimming animal's model, or a small reef creature's (macro-life.ts). */
export type Drawn = MarineModel | MacroSpecies;
/**
 * Each species' sheen (strength, sharpness), where it differs from ANIMAL_LOOK's: glossy, wet-skinned mammals; silver,
 * mirror-scaled fish; a turtle's polished shell; the sharks' sandpaper skin a little duller; soft-bodied animals matte.
 */
const SHEEN: Partial<Record<Drawn, readonly [number, number]>> = {
  // The reef's small creatures: wet slugs, glazed shells, and the matte ones that match a coral.
  'anna-chromodoris': [.3, 26], 'pikachu-nudibranch': [.34, 28], 'spanish-dancer': [.2, 18], 'varicose-wart-slug': [.22, 24], 'harlequin-shrimp': [.35, 30], 'peacock-mantis-shrimp': [.4, 30], 'banded-coral-shrimp': [.25, 26], 'caribbean-spiny-lobster': [.25, 24],
  'pygmy-seahorse': [.06, 12], 'ornate-ghost-pipefish': [.08, 14], 'hairy-squat-lobster': [.08, 14], 'christmas-tree-worm': [.05, 12], 'giant-clam': [.12, 18],
  'bottlenose-dolphin': [.5, 36], 'common-dolphin': [.5, 36], 'spinner-dolphin': [.5, 36], orca: [.55, 40], 'short-finned-pilot-whale': [.55, 40], 'humpback-whale': [.38, 28], 'common-minke-whale': [.42, 30], 'sperm-whale': [.38, 28],
  'california-sea-lion': [.45, 32], 'harbor-seal': [.45, 32], dugong: [.3, 24], 'west-indian-manatee': [.28, 22], 'sea-otter': [.08, 10],
  'giant-trevally': [.55, 30], tarpon: [.6, 32], 'great-barracuda': [.5, 30], sailfish: [.45, 30], 'yellowfin-tuna': [.55, 32], 'dogtooth-tuna': [.55, 32], 'ribbon-eel': [.3, 24], 'garden-eel': [.12, 14], 'common-seahorse': [.08, 12],
  'chevron-barracuda': [.5, 30], 'epaulette-shark': [.1, 14], 'brownbanded-bamboo-shark': [.12, 16], 'bowmouth-guitarfish': [.08, 14], 'giant-grouper': [.2, 18], 'green-moray': [.3, 24], 'wolf-eel': [.14, 16], 'banded-sea-krait': [.4, 28],
  'green-turtle': [.3, 26], 'hawksbill-turtle': [.32, 26], 'loggerhead-turtle': [.3, 26], 'olive-ridley-turtle': [.3, 26], 'leatherback-turtle': [.35, 22],
  'golden-jellyfish': [.4, 30], 'marine-iguana': [.2, 20],
  'giant-pacific-octopus': [.08, 10], 'blue-ringed-octopus': [.12, 14], 'mimic-octopus': [.08, 10], 'coconut-octopus': [.12, 14], 'broadclub-cuttlefish': [.1, 12], 'flamboyant-cuttlefish': [.14, 14], 'bigfin-reef-squid': [.3, 24], 'bobtail-squid': [.35, 26], 'chambered-nautilus': [.35, 28],
  'day-octopus': [.08, 10], 'giant-cuttlefish': [.1, 12], 'giant-moray': [.3, 24], 'leafy-seadragon': [.06, 10], 'weedy-seadragon': [.06, 10],
  // A ray's broad back faces the light all at once: any more than this and a manta's black one turns grey.
  manta: [.05, 14], 'reef-manta': [.05, 14], 'oceanic-manta': [.05, 14], 'munks-devil-ray': [.07, 14], 'spotted-eagle-ray': [.07, 14], 'bat-ray': [.07, 14], 'bull-ray': [.08, 14], 'cownose-ray': [.08, 14],
  'southern-stingray': [.06, 12], 'marbled-ray': [.05, 12], 'bluespotted-ribbontail-ray': [.08, 14], 'marbled-electric-ray': [.06, 12],
  shark: [.12, 16], 'whale-shark': [.12, 14], 'tiger-shark': [.12, 16], 'great-white-shark': [.14, 16], 'basking-shark': [.12, 14], 'giant-sea-bass': [.25, 20], 'silvertip-shark': [.12, 16], 'shortfin-mako': [.3, 30], 'great-hammerhead': [.12, 16], 'scalloped-hammerhead': [.12, 16],
};

/**
 * A model's grade in the water: its saturation, its contrast about its own average shade, its brightness, and how much of the water's
 * own colour it takes on with depth (underwaterTintGLSL; 1, 1, 1, 1: as painted, and all of the water's, as the kelp takes).
 * A grade only, never a recolour, so the field guide's markings stay true: the sharks, whales and dolphins take a good deal of contrast (a
 * tiger shark's bars and a whale shark's spots read across the screen), a little more of their own colour, which the water drains as it
 * veils them, and less of the water's; the slate-backed ones, whose backs are no paler than the deep water, more light too, so that they
 * stand clear of it as the paler grey ones do, and the whale shark the most of all, short of paling the back its spots are seen against.
 * The colourful fish and turtles take more of their own colour and half of the water's, so theirs keeps its hue.
 */
export type AnimalGrade = readonly [saturation: number, contrast: number, brightness: number, water: number];
/** As painted. */
export const NO_GRADE: AnimalGrade = [1, 1, 1, 1];
const GREY: AnimalGrade = [1.25, 1.55, 1.05, .7], SLATE: AnimalGrade = [1.3, 1.45, 1.3, .7], DARK: AnimalGrade = [1.2, 1.4, 1.1, .7];
const WHALE_SHARK: AnimalGrade = [1.3, 1.6, 2.2, .7];
/** A colourful fish or turtle: `saturation` more of its own colour, and less of the water's (COLOURFUL_WATER). */
const COLOURFUL_WATER = .5;
const BRIGHT = (saturation: number, contrast = 1, brightness = 1): AnimalGrade => [saturation, contrast, brightness, COLOURFUL_WATER];
const GRADE: Partial<Record<Drawn, AnimalGrade>> = {
  'anna-chromodoris': BRIGHT(1.15), 'pikachu-nudibranch': BRIGHT(1.15), 'spanish-dancer': BRIGHT(1.15), 'varicose-wart-slug': BRIGHT(1.1), 'pygmy-seahorse': BRIGHT(1.15), 'ornate-ghost-pipefish': BRIGHT(1.15), 'harlequin-shrimp': BRIGHT(1.1),
  'peacock-mantis-shrimp': BRIGHT(1.15), 'banded-coral-shrimp': BRIGHT(1.1), 'hairy-squat-lobster': BRIGHT(1.15), 'caribbean-spiny-lobster': BRIGHT(1.15), 'christmas-tree-worm': BRIGHT(1.15), 'giant-clam': BRIGHT(1.15),
  shark: GREY, 'grey-reef-shark': GREY, 'blacktip-reef-shark': GREY, 'lemon-shark': GREY, 'sand-tiger-shark': GREY, 'thresher-shark': GREY,
  'oceanic-whitetip': SLATE, 'great-white-shark': SLATE, 'bull-shark': SLATE, 'galapagos-shark': SLATE, 'whitetip-reef-shark': SLATE, 'blue-shark': SLATE, 'basking-shark': SLATE, 'great-hammerhead': SLATE, 'silvertip-shark': GREY, 'silky-shark': SLATE, 'queen-angelfish': BRIGHT(1.25), 'emperor-angelfish': BRIGHT(1.25), 'moorish-idol': BRIGHT(1.15), 'french-angelfish': DARK, 'blue-tang': BRIGHT(1.2), 'yellow-boxfish': BRIGHT(1.15), 'stoplight-parrotfish': BRIGHT(1.2), 'queen-triggerfish': BRIGHT(1.15), 'masked-butterflyfish': BRIGHT(1.15), 'sea-goldie': BRIGHT(1.15), 'yellowhead-jawfish': BRIGHT(1.15), 'mandarinfish': BRIGHT(1.2), 'stonefish': GREY, 'leaf-scorpionfish': BRIGHT(1.15), 'giant-frogfish': BRIGHT(1.15), 'crocodilefish': GREY, 'flying-gurnard': BRIGHT(1.1), 'munks-devil-ray': DARK, 'marbled-ray': DARK, 'giant-guitarfish': SLATE, 'marbled-electric-ray': SLATE, 'lingcod': SLATE, 'pygmy-sweeper': BRIGHT(1.15), 'longnose-hawkfish': BRIGHT(1.15), 'trumpetfish': BRIGHT(1.1), 'titan-triggerfish': BRIGHT(1.1), 'picasso-triggerfish': BRIGHT(1.15), 'raccoon-butterflyfish': BRIGHT(1.15), 'bluestreak-cleaner-wrasse': BRIGHT(1.15),
  'scalloped-hammerhead': SLATE, 'tiger-shark': SLATE, 'nurse-shark': SLATE, sawfish: SLATE,
  'whale-shark': WHALE_SHARK, 'humpback-whale': GREY, 'common-minke-whale': GREY, orca: GREY, 'short-finned-pilot-whale': GREY, 'sperm-whale': DARK,
  'bottlenose-dolphin': GREY, 'common-dolphin': GREY, 'spinner-dolphin': GREY, 'california-sea-lion': GREY, 'harbor-seal': GREY, dugong: GREY, 'west-indian-manatee': GREY,
  manta: DARK, 'reef-manta': DARK, 'oceanic-manta': DARK,
  garibaldi: BRIGHT(1.15), clownfish: BRIGHT(1.2), 'king-angelfish': BRIGHT(1.25), lionfish: BRIGHT(1.2), 'reef-fish': BRIGHT(1.2),
  'napoleon-wrasse': BRIGHT(1.2), 'bumphead-parrotfish': BRIGHT(1.2), 'golden-jellyfish': BRIGHT(1.15),
  'giant-pacific-octopus': BRIGHT(1.15), 'blue-ringed-octopus': BRIGHT(1.25), 'mimic-octopus': BRIGHT(1.1, 1.1), 'coconut-octopus': BRIGHT(1.15), 'broadclub-cuttlefish': BRIGHT(1.15), 'flamboyant-cuttlefish': BRIGHT(1.25), 'bigfin-reef-squid': BRIGHT(1.15), 'bobtail-squid': BRIGHT(1.15), 'chambered-nautilus': BRIGHT(1.15),
  'leafy-seadragon': BRIGHT(1.2), 'weedy-seadragon': BRIGHT(1.2), sailfish: BRIGHT(1.2), 'giant-trevally': BRIGHT(1.15, 1.1, 1.04), tarpon: BRIGHT(1.15, 1.1, 1.04),
  'yellowfin-tuna': BRIGHT(1.2, 1.1, 1.04), 'dogtooth-tuna': BRIGHT(1.15, 1.1, 1.04), 'ribbon-eel': BRIGHT(1.2), 'common-seahorse': BRIGHT(1.2),
  'epaulette-shark': BRIGHT(1.15, 1.1), 'brownbanded-bamboo-shark': BRIGHT(1.15, 1.1), 'bowmouth-guitarfish': BRIGHT(1.2, 1.25, 1.1), 'giant-grouper': BRIGHT(1.2, 1.15, 1.1), 'circular-batfish': BRIGHT(1.15), 'green-moray': BRIGHT(1.2), 'banded-sea-krait': BRIGHT(1.15, 1.1),
  'green-turtle': BRIGHT(1.2), 'hawksbill-turtle': BRIGHT(1.2), 'loggerhead-turtle': BRIGHT(1.2), 'olive-ridley-turtle': BRIGHT(1.2), 'leatherback-turtle': BRIGHT(1.15, 1.15, 1.04),
};

/** Each model's look, made once, so the look a material carries also says whose grade it is (gradeOf). */
const looks = new Map<Drawn, AnimalLook>();
const grades = new WeakMap<AnimalLook, AnimalGrade>();

/** The look an animal of this model is drawn with (`undefined`: a model with nothing of its own). */
export function animalLook(model?: Drawn): AnimalLook {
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
export const animalGrade = (model?: Drawn): AnimalGrade => (model && GRADE[model]) || NO_GRADE;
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

/**
 * The close-up's stage (/inspect: CloseUpStage, close-up-stage.tsx, draws its water and sand in one pass; the animal's own program is the
 * close-up's, marine-animal-v2, `shadeCloseUp`). A small diorama rather than a flat backdrop:
 * - `sunlit` at the top of the view, the `water` round the animal (pale enough that a grey shark, a dark manta or an orange clownfish
 *   stands well clear of it), fading to `deep` blue at the foot of the view, where a disc of `sand` lies under the animal with its soft
 *   shadow, its far edge fading into the blue;
 * - the animal lit as in the water, by ANIMAL_KEY: the sheen and the rim keyed off the camera's axis (the rim in `rimTint`, a pale tint of
 *   the sunlit water, `rim` of the water's strength: seen from a little above, a broad back or shell catches it all over, and at full
 *   strength it greyed a manta's black back and a turtle's olive shell), its back keeping all its light (so a manta's black back reads as
 *   a dark, rounded form, not a cut-out);
 * - slow caustics on what faces up, on the animal and the sand alike (`caustics`: strength, scale (1/unit) and speed of OCEAN.caustics's
 *   pattern, slower here: the surface is far above), on the stage's own clock (`uStageTime`), still while the scene is.
 */
export const CLOSE_UP = {
  sunlit: '#D3F3F1', water: '#A6DDE2', deep: '#2F6E96', sand: '#E6D8B4', rimTint: '#EEFAF8',
  caustics: [.3, 2.4, .22] as const, rim: .5,
};
/**
 * The close-up's shared uniforms, made on first use (every close-up material shares them, and the stage's sand too):
 * - `uStageTime`, the stage's clock (s): CloseUpStage moves it on while the scene is active, so it is still under Reduced Motion;
 * - `uStageKey`, the key light in its view space (as uOceanKey is the water's: animalKeyInView), set by CloseUpStage from its camera each
 *   frame, and until then as /inspect's camera first looks (from (0, 3.8, 9) at (0, .2, 0));
 * - `uStageRim`, the rim's tint (CLOSE_UP.rimTint, as linear light), and `uStageCaustics` the caustics' (CLOSE_UP.caustics: strength, scale,
 *   speed, as the ocean's uOceanCaustics);
 * - `uStageMood`, the animal's colour state in a special move (acts.ts toneOf: brightness, saturation, contrast; 1, 1, 1 its own) and how strong
 *   the dark bands running over it are, and `uStageBands`, how many have gone by, and its body's tail and length along z, bind pose (AnimatedMarine).
 */
let stage: { uStageTime: { value: number }; uStageKey: { value: Vector3 }; uStageRim: { value: Color }; uStageCaustics: { value: Vector4 }; uStageMood: { value: Vector4 }; uStageBands: { value: Vector3 } } | null = null;
export function closeUpUniforms() {
  return stage ??= {
    uStageTime: { value: 0 },
    uStageKey: { value: animalKeyInView(new Matrix4().lookAt(new Vector3(0, 3.8, 9), new Vector3(0, .2, 0), new Vector3(0, 1, 0)).transpose(), new Vector3()) },
    uStageRim: { value: new Color(CLOSE_UP.rimTint) },
    uStageCaustics: { value: new Vector4(CLOSE_UP.caustics[0], CLOSE_UP.caustics[1], CLOSE_UP.caustics[2], 1) },
    uStageMood: { value: new Vector4(1, 1, 1, 0) }, uStageBands: { value: new Vector3(0, -.5, 1) },
  };
}

/** How far past a body's shoulder the sun reaches (in the cosine of its angle: 0 is plain Lambert's edge), and where it is full. */
const WRAP = .1, STEP = .75;

/**
 * The light on an animal from where it is looked at (a share of its own colour, where it faces the viewer): an underwater photographer's
 * strobe, without which a flank, under a sun straight above, shows at half its colour and every bright fish looks muddy. Less in the
 * water, whose grade already lifts each model (AnimalGrade).
 */
export const STROBE = { closeUp: .5, water: .22 };

/** Declarations the animals' fragment shader needs (once, at its top). */
export const ANIMAL_PARS = 'uniform vec4 animalLook;\n';
/** In the water only: the define the water's chunks are written for, and the key light in view space (ANIMAL_KEY, as uOceanKey: animalKeyInView). */
const WATER_PARS = '#define ANIMAL_WATER\nuniform vec3 uOceanKey;\n#define ANIMAL_KEY uOceanKey\n';
/** In the close-up only: its define, its key light in view space (uStageKey), its rim's tint, its clock and where each pixel is in the world. */
const STAGE_PARS = '#define ANIMAL_STAGE\nuniform vec3 uStageKey;\n#define ANIMAL_KEY uStageKey\nuniform vec3 uStageRim;\nuniform float uStageTime;\nuniform vec4 uStageMood;\nuniform vec3 uStageBands;\nvarying vec3 vStageWorld;\nvarying float vStageAlong;\n';

/**
 * The renderer's direct light with its terminator wrapped (Lambert's and Phong's chunks share the line), weighted by the look's
 * amount so a prop keeps plain Lambert.
 */
function wrappedLights(chunk: 'lights_lambert_pars_fragment' | 'lights_phong_pars_fragment', keyed: boolean) {
  const plain = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  const source = ShaderChunk[chunk];
  if (!source.includes(plain)) throw new Error(`animal-shading: ${chunk} no longer has the line it wraps`);
  const wrapped = source.replace(plain, `float dotNL = dot( geometryNormal, directLight.direction );
	// A soft, wrapped step: the sun reaches a little past the shoulder, then the shade falls off over a short band, as a brush lays it.
	dotNL = mix( saturate( dotNL ), smoothstep( ${(-WRAP).toFixed(2)}, ${STEP.toFixed(2)}, dotNL ), .5 * animalLook.x );`);
  if (chunk !== 'lights_phong_pars_fragment' || !keyed) return wrapped;
  // (Phong, the tuna, in the water: the glint is the key light's, so it flashes along a fish's flank as it banks into a turn)
  const glint = 'BRDF_BlinnPhong( directLight.direction,';
  if (!wrapped.includes(glint)) throw new Error(`animal-shading: ${chunk} no longer has the glint it keys`);
  return wrapped.replace(glint, 'BRDF_BlinnPhong( ANIMAL_KEY,');
}

/**
 * GLSL after the lights are summed (`reflectedLight`, `normal` and `geometryViewDir` in scope): counter-shading on the summed light,
 * then the sheen added on top. Declares `animalUp` (world up, in view space) for what follows, and keyed by ANIMAL_KEY (`keyed`: in the
 * water, or on the close-up's stage) `animalKey` (the key light, view space). Keyed, the back keeps all its light: the key light's edges
 * model it (and in the water, the water darkens it enough).
 */
const afterLights = (keyed: boolean) => /* glsl */ `
	// The strobe: its own colour, shown to whoever looks at it (STROBE).
	#ifdef ANIMAL_WATER
		const float strobe = ${STROBE.water.toFixed(2)};
	#else
		const float strobe = ${STROBE.closeUp.toFixed(2)};
	#endif
	reflectedLight.indirectDiffuse += material.diffuseColor * ( strobe * animalLook.x * smoothstep( 0.0, .9, dot( normal, geometryViewDir ) ) );
	vec3 animalUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
	float animalUpness = dot( normal, animalUp );
	// Counter-shading: the belly paler (light bounced up off the sand), the back a touch darker.
	reflectedLight.indirectDiffuse *= 1.0 + .35 * animalLook.x * smoothstep( .1, -.7, animalUpness );${keyed ? `
	vec3 animalKey = ANIMAL_KEY;` : `
	reflectedLight.directDiffuse *= 1.0 - .12 * animalLook.x * smoothstep( .3, 1.0, animalUpness );`}`;

/** The narrow highlight on wet skin: the sun's, or keyed (in the water, on the close-up's stage) the key light's. */
const sheenGLSL = (keyed: boolean) => /* glsl */ `
	#if NUM_DIR_LIGHTS > 0
		// The sun's narrow highlight on wet skin${keyed ? ' (at the key light)' : ''}.
		vec3 animalHalf = normalize( ${keyed ? 'animalKey' : 'directionalLights[ 0 ].direction'} + geometryViewDir );
		outgoingLight += directionalLights[ 0 ].color * ( animalLook.y * pow( saturate( dot( normal, animalHalf ) ), animalLook.z ) * RECIPROCAL_PI );
	#endif`;

/**
 * GLSL for the rim, given the colour it takes on (a GLSL vec3) and how much of it is left (a GLSL float: less of it deep down or
 * fading out of sight). Mixed toward a pale tint of the water rather than added, so an edge lightens but never glows.
 */
export const animalRimGLSL = (color: string, keep = '1.0') => /* glsl */ `
	// The silhouette's edge: catching the key light in a pale tint of the water on the side toward it, darker on the side away from it,
	// so the body stands out from the blue behind it as a rounded form lit from one side (keyed: in the water, and on the close-up's stage).
	float animalRim = 1.0 - saturate( dot( normal, geometryViewDir ) );
	animalRim *= animalRim * animalLook.w * (${keep});
	#if !defined( ANIMAL_WATER ) && !defined( ANIMAL_STAGE )
		// (with no key light, the rim is lit from above)
		vec3 animalKey = animalUp;
	#endif
	float animalSunward = dot( normal, animalKey );
	outgoingLight = mix( outgoingLight, ${color}, animalRim * smoothstep( -.15, .55, animalSunward ) );
	outgoingLight *= 1.0 - .55 * animalRim * smoothstep( .05, -.6, animalSunward );`;

/**
 * Give a Lambert (or, for the tuna school, Phong) shader the animals' light: wrapped diffuse, counter-shading and the sheen. `look` is
 * the uniform holding its AnimalLook. The rim is placed by the caller (animalRimGLSL: the water's after its tint; the close-up's, its own:
 * `shadeCloseUp`). `water`: an animal in the water, keyed by ANIMAL_KEY, whose shader's uniforms hold the ocean's (createOceanUniforms:
 * uOceanKey).
 */
export function shadeAnimal(shader: { uniforms: Record<string, { value: unknown }>; fragmentShader: string }, look: { value: Vector4 }, phong = false, water = false) {
  light(shader, look, phong, water, water ? WATER_PARS : '');
}
/** The animals' light, keyed by ANIMAL_KEY or not, after `pars` (the declarations its key light and what the caller adds need). */
function light(shader: { uniforms: Record<string, { value: unknown }>; fragmentShader: string }, look: { value: Vector4 }, phong: boolean, keyed: boolean, pars: string) {
  const chunk = phong ? 'lights_phong_pars_fragment' : 'lights_lambert_pars_fragment';
  shader.uniforms.animalLook = look;
  shader.fragmentShader = `${ANIMAL_PARS}${pars}${shader.fragmentShader}`
    .replace(`#include <${chunk}>`, wrappedLights(chunk, keyed))
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${afterLights(keyed)}`)
    .replace('#include <envmap_fragment>', `${sheenGLSL(keyed)}\n\t#include <envmap_fragment>`);
}

/**
 * The stage's caustics (`stageCaustics(xz, time)`, 0 to 1): the web of bright lines the sunlit surface far above focuses onto what lies
 * under it, as the ocean's (ocean-mesh.ts, oceanCaustics: two crossing, gently warped wave patterns, bright where they cancel), at the
 * stage's own scale and pace (uStageCaustics: CLOSE_UP.caustics). Shared by the close-up's animal and its sand (CloseUpStage).
 */
export const STAGE_CAUSTICS_GLSL = /* glsl */ `
uniform vec4 uStageCaustics;
float stageCaustics( vec2 xz, float time ) {
	vec2 p = xz * uStageCaustics.y;
	float t = time * uStageCaustics.z;
	vec2 w = p + .55 * vec2( sin( p.y * .9 + t * .5 ), sin( p.x * .8 - t * .4 ) );
	float a = sin( w.x * 2.1 + t * .7 ) + sin( w.y * 2.3 - t * .6 );
	vec2 r = mat2( .8, .6, -.6, .8 ) * w;
	float b = sin( r.x * 2.6 - t * .5 ) + sin( r.y * 1.9 + t * .8 );
	float c = clamp( 1.0 - abs( a + b ) * .3, 0.0, 1.0 );
	c *= c; c *= c;
	return c * c;
}`;
/** GLSL before the close-up's rim (`normal`, `animalUp` and `diffuseColor` in scope): the stage's slow caustics on what faces up. */
const STAGE_GLSL = /* glsl */ `
	// Slow caustics: the light of the sunlit surface far above drifting over what faces up, lighting its own colour.
	float stageCaustic = stageCaustics( vStageWorld.xz, uStageTime ) * smoothstep( -.2, .7, dot( normal, animalUp ) );
	outgoingLight += diffuseColor.rgb * ( uStageCaustics.x * stageCaustic );`;
/** GLSL for an animal's colour state in the close-up, as the water's (underwater-material.ts: dark bands running from tail to head, then saturation, contrast and brightness). */
const MOOD_GLSL = /* glsl */ `
	diffuseColor.rgb *= 1.0 + uStageMood.w * ( .18 - .8 * smoothstep( .62, .3, abs( fract( vStageAlong * 1.5 - uStageBands.x ) - .5 ) * 2.0 ) );
	float moodLuma = dot( diffuseColor.rgb, vec3( .2126, .7152, .0722 ) );
	diffuseColor.rgb = max( vec3( 0.0 ), ( mix( vec3( moodLuma ), diffuseColor.rgb, uStageMood.y ) - .25 ) * uStageMood.z + .25 ) * uStageMood.x;`;
/**
 * The close-up's own light (marine-animal-v2: animalMaterial, out of the water, on /inspect's stage: CLOSE_UP), on a Lambert shader: the
 * animals' light keyed by ANIMAL_KEY as in the water (the sheen at the key light, the back keeping all its light: uStageKey, worked out
 * once a frame), slow caustics on what faces up (CLOSE_UP.caustics on the stage's clock, by world x and z), then the rim (animalRimGLSL,
 * in CLOSE_UP.rimTint, CLOSE_UP.rim of its strength). Nothing of the water's tint, haze, grade or unveil: the stage's water is behind the
 * animal, not over it.
 */
export function shadeCloseUp(shader: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }, look: { value: Vector4 }) {
  light(shader, look, false, true, `${STAGE_PARS}${STAGE_CAUSTICS_GLSL}\n`);
  Object.assign(shader.uniforms, closeUpUniforms());
  shader.vertexShader = `varying vec3 vStageWorld;\nvarying float vStageAlong;\nuniform vec3 uStageBands;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
	vStageWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
	vStageAlong = ( position.z - uStageBands.y ) / uStageBands.z;`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>${MOOD_GLSL}`).replace('#include <opaque_fragment>', `${STAGE_GLSL}${animalRimGLSL('uStageRim', CLOSE_UP.rim.toFixed(2))}
	#include <opaque_fragment>`);
}

/** The uniform for a material's look: its own (userData.animalLook, set by animalMaterial) or, for anything else, a prop's. */
export function lookUniform(userData: { animalLook?: AnimalLook } | undefined) {
  return { value: new Vector4(...(userData?.animalLook ?? PROP_LOOK)) };
}
