import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { CircleGeometry, Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector4 } from 'three';
import { animalKeyInView, CLOSE_UP, closeUpUniforms, STAGE_CAUSTICS_GLSL } from './animal-shading';

/**
 * The close-up's floor (/inspect, CloseUpStage): a disc of sand `radius` units across the middle, `y` (world) below the animal (which swims
 * at .2), fading out from `fade` of its radius to its edge; the animal's soft shadow on it, an ellipse `shadow` units (along its body, across
 * it) under it, thrown a little away from the key light (`slant`, x and z), and as dark as `shade` at its middle.
 */
export const CLOSE_UP_FLOOR = { y: -1.25, radius: 2.7, fade: .42, shadow: [1.5, .8] as const, slant: [.22, .3] as const, shade: .38 };
/** The animal's heading in the close-up (animated-marine.tsx turns it about this): its shadow is laid along it. */
const CLOSE_UP_YAW = -1.05;

const BACKDROP_VERTEX = /* glsl */ `
varying vec2 vScreen;
void main() {
  // (the whole view, whatever the camera: behind everything)
  vScreen = position.xy;
  gl_Position = vec4( position.xy, 1.0, 1.0 );
}`;
const BACKDROP_FRAGMENT = /* glsl */ `
uniform vec3 uSunlit; uniform vec3 uWater; uniform vec3 uDeep;
varying vec2 vScreen;
void main() {
  // Sunlit at the top of the view, the pale water round the animal through the middle, deep blue at the foot; a little brighter toward the
  // key light (above, to the left).
  float up = vScreen.y * .5 + .5;
  vec3 c = mix( uDeep, uWater, smoothstep( .08, .5, up ) );
  c = mix( c, uSunlit, smoothstep( .55, 1.0, up ) * ( .75 + .25 * smoothstep( 1.0, -1.0, vScreen.x ) ) );
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
  // (a hair of noise: no bands in so broad and smooth a gradient)
  gl_FragColor.rgb += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - .5 ) / 255.0;
}`;
const FLOOR_VERTEX = /* glsl */ `
varying vec2 vFloor;
void main() {
  vFloor = ( modelMatrix * vec4( position, 1.0 ) ).xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;
const FLOOR_FRAGMENT = /* glsl */ `
uniform vec3 uSand; uniform float uStageTime; uniform vec4 uShadow; uniform vec2 uShadowAxis; uniform vec2 uFade;
varying vec2 vFloor;
${STAGE_CAUSTICS_GLSL}
void main() {
  // The sand, under the stage's slow caustics (the animal's own: animal-shading.ts), with the animal's soft shadow on it, fading out to its edge.
  vec3 c = uSand * ( 1.0 + uStageCaustics.x * 1.3 * stageCaustics( vFloor, uStageTime ) );
  vec2 d = vFloor - uShadow.xy, q = vec2( dot( d, uShadowAxis ), dot( d, vec2( -uShadowAxis.y, uShadowAxis.x ) ) ) / uShadow.zw;
  c *= 1.0 - ${CLOSE_UP_FLOOR.shade.toFixed(2)} * exp( -2.0 * dot( q, q ) );
  gl_FragColor = vec4( c, 1.0 - smoothstep( uFade.x, uFade.y, length( vFloor ) ) );
  #include <colorspace_fragment>
}`;

/** The close-up's stage, drawn (made once): the water behind everything, and the sand with the animal's shadow. Two draws, 50 triangles. */
function makeCloseUpStage() {
  const stage = closeUpUniforms();
  const backdrop = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT, depthTest: false, depthWrite: false,
    uniforms: { uSunlit: { value: new Color(CLOSE_UP.sunlit) }, uWater: { value: new Color(CLOSE_UP.water) }, uDeep: { value: new Color(CLOSE_UP.deep) } },
  }));
  backdrop.name = 'close-up-water';
  backdrop.renderOrder = -1;
  backdrop.frustumCulled = false;
  const { y, radius, fade, shadow, slant } = CLOSE_UP_FLOOR;
  const floor = new Mesh(new CircleGeometry(radius, 48), new ShaderMaterial({
    vertexShader: FLOOR_VERTEX, fragmentShader: FLOOR_FRAGMENT, transparent: true, depthWrite: false,
    uniforms: {
      uSand: { value: new Color(CLOSE_UP.sand) }, uStageTime: stage.uStageTime, uStageCaustics: stage.uStageCaustics,
      uShadow: { value: new Vector4(slant[0], slant[1], shadow[0], shadow[1]) }, uShadowAxis: { value: new Vector2(Math.sin(CLOSE_UP_YAW), Math.cos(CLOSE_UP_YAW)) },
      uFade: { value: new Vector2(fade * radius, radius) },
    },
  }));
  floor.name = 'close-up-sand';
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  for (const mesh of [backdrop, floor]) mesh.raycast = () => {};
  return { backdrop, floor };
}

/**
 * The close-up's stage (/inspect: CLOSE_UP, animal-shading.ts): sunlit water fading to deep blue behind the animal, and a disc of sand under
 * it with its soft shadow, under the same slow caustics as its body. Moves the stage's clock on while the scene is active (still under
 * Reduced Motion, and with it the caustics), and keeps the close-up's key light in view space for its camera. /inspect draws it inside its
 * canvas, beside SanctuaryEnvironment's lights (its water quad covers the scene's background colour).
 */
export function CloseUpStage({ active }: { active: boolean }) {
  const { backdrop, floor } = useMemo(() => makeCloseUpStage(), []);
  useEffect(() => () => {
    for (const mesh of [backdrop, floor]) { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); }
  }, [backdrop, floor]);
  useFrame(({ camera }, delta) => {
    const stage = closeUpUniforms();
    if (active) stage.uStageTime.value += Math.min(Math.max(delta, 0), .1);
    animalKeyInView(camera.matrixWorldInverse, stage.uStageKey.value);
  });
  return <>
    <primitive object={backdrop} />
    <primitive object={floor} />
  </>;
}
