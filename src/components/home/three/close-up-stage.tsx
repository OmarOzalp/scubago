import { useEffect, useLayoutEffect, useMemo, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { CircleGeometry, Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector4, type Object3D } from 'three';
import { animalKeyInView, CLOSE_UP, closeUpUniforms, STAGE_CAUSTICS_GLSL } from './animal-shading';
import { CLOSE_UP_POSE, INSPECT_FRAME, type CloseUpFrame } from './scene-camera';

/**
 * The close-up's floor (/inspect, CloseUpStage): a disc of sand `radius` units across (in a frame `span` units across, and in proportion to
 * its animal's frame otherwise, so every animal's stage looks the same on the screen), `y` (world) below the animal (which swims at .2),
 * under the middle of its body as it lies at rest, fading out from `fade` of its radius to its edge; the animal's soft shadow on it, an
 * ellipse under its body as it turns (`shadow` of its half length along it and of its half width across it, `least` units at the least),
 * thrown a little away from the key light (`slant`, x and z), and as dark as `shade` at its middle.
 */
export const CLOSE_UP_FLOOR = { y: -1.25, radius: 2.7, span: 5.3, fade: .42, shadow: [.65, .7] as const, least: .3, slant: [.22, .3] as const, shade: .38 };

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
varying vec2 vFloor; varying vec2 vDisc;
void main() {
  vFloor = ( modelMatrix * vec4( position, 1.0 ) ).xz;
  vDisc = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;
const FLOOR_FRAGMENT = /* glsl */ `
uniform vec3 uSand; uniform float uStageTime; uniform vec4 uShadow; uniform vec2 uShadowAxis; uniform vec2 uFade;
varying vec2 vFloor; varying vec2 vDisc;
${STAGE_CAUSTICS_GLSL}
void main() {
  // The sand, under the stage's slow caustics (the animal's own: animal-shading.ts), with the animal's soft shadow on it, fading out to its edge.
  vec3 c = uSand * ( 1.0 + uStageCaustics.x * 1.3 * stageCaustics( vFloor, uStageTime ) );
  vec2 d = vFloor - uShadow.xy, q = vec2( dot( d, vec2( uShadowAxis.y, -uShadowAxis.x ) ), dot( d, uShadowAxis ) ) / uShadow.zw;
  c *= 1.0 - ${CLOSE_UP_FLOOR.shade.toFixed(2)} * exp( -2.0 * dot( q, q ) );
  gl_FragColor = vec4( c, 1.0 - smoothstep( uFade.x, uFade.y, length( vDisc ) ) );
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
  const { y, radius, fade } = CLOSE_UP_FLOOR;
  const shadow = new Vector4(), axis = new Vector2();
  const floor = new Mesh(new CircleGeometry(radius, 48), new ShaderMaterial({
    vertexShader: FLOOR_VERTEX, fragmentShader: FLOOR_FRAGMENT, transparent: true, depthWrite: false,
    uniforms: {
      uSand: { value: new Color(CLOSE_UP.sand) }, uStageTime: stage.uStageTime, uStageCaustics: stage.uStageCaustics,
      uShadow: { value: shadow }, uShadowAxis: { value: axis }, uFade: { value: new Vector2(fade * radius, radius) },
    },
  }));
  floor.name = 'close-up-sand';
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  for (const mesh of [backdrop, floor]) mesh.raycast = () => {};
  return { backdrop, floor, shadow, axis };
}

/** Where the middle of the animal's body (`frame`, scene-camera.tsx) is over the floor, turned `yaw` and drawn `scale` times its size: x, z. */
function middleAt(frame: CloseUpFrame, yaw: number, scale: number, out: Vector2) {
  const s = Math.sin(yaw), c = Math.cos(yaw), [mx, mz] = frame.middle;
  return out.set(scale * (mx * c + mz * s), scale * (-mx * s + mz * c));
}

/**
 * Lay the animal's shadow under its body (`frame`: its middle and size at rest, scene-camera.tsx) as it is turned now (`yaw`, `scale`): its
 * middle where the turn puts it, thrown a little away from the key light, along its heading. No allocation: it runs every frame.
 */
export function layShadow(frame: CloseUpFrame, yaw: number, scale: number, shadow: Vector4, axis: Vector2) {
  const { slant, shadow: share, least } = CLOSE_UP_FLOOR, middle = middleAt(frame, yaw, scale, axis);
  shadow.set(middle.x + slant[0], middle.y + slant[1], Math.max(least, share[1] * scale * frame.half[0]), Math.max(least, share[0] * scale * frame.half[1]));
  axis.set(Math.sin(yaw), Math.cos(yaw));
}

/**
 * The close-up's stage (/inspect: CLOSE_UP, animal-shading.ts): sunlit water fading to deep blue behind the animal, and a disc of sand under
 * it with its soft shadow, under the same slow caustics as its body. Moves the stage's clock on while the scene is active (still under
 * Reduced Motion, and with it the caustics), keeps the close-up's key light in view space for its camera, and lays the shadow along the animal
 * as it turns (`subject`: what holds AnimatedMarine, whose own group, its first child, the close-up turns; `frame`: its body, closeUpFrame).
 * /inspect draws it inside its canvas, after its animal, beside SanctuaryEnvironment's lights (its water covers the scene's background colour).
 */
export function CloseUpStage({ active, frame = INSPECT_FRAME, subject }: { active: boolean; frame?: CloseUpFrame; subject?: RefObject<Object3D | null> }) {
  const { backdrop, floor, shadow, axis } = useMemo(() => makeCloseUpStage(), []);
  useEffect(() => () => {
    for (const mesh of [backdrop, floor]) { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); }
  }, [backdrop, floor]);
  // The sand under the middle of the animal's body as it lies at rest (which the camera frames in the middle of the view: closeUpFrame), as
  // big as its frame.
  useLayoutEffect(() => {
    const middle = middleAt(frame, CLOSE_UP_POSE.yaw, CLOSE_UP_POSE.scale, new Vector2());
    floor.position.set(middle.x, CLOSE_UP_FLOOR.y, middle.y);
    floor.scale.setScalar(frame.across / CLOSE_UP_FLOOR.span);
  }, [floor, frame]);
  useFrame(({ camera }, delta) => {
    const stage = closeUpUniforms();
    if (active) stage.uStageTime.value += Math.min(Math.max(delta, 0), .1);
    animalKeyInView(camera.matrixWorldInverse, stage.uStageKey.value);
    const body = subject?.current?.children[0];
    layShadow(frame, body ? body.rotation.y : CLOSE_UP_POSE.yaw, body ? body.scale.x : CLOSE_UP_POSE.scale, shadow, axis);
  });
  return <>
    <primitive object={backdrop} />
    <primitive object={floor} />
  </>;
}
