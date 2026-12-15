import { useEffect, useLayoutEffect, useMemo, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, Vector2, Vector3, Vector4, type Camera, type Object3D } from 'three';
import { animalKeyInView, CLOSE_UP, closeUpUniforms, STAGE_CAUSTICS_GLSL } from './animal-shading';
import { CLOSE_UP_POSE, INSPECT_FRAME, type CloseUpFrame } from './scene-camera';

/**
 * The close-up's floor (/inspect, CloseUpStage): a disc of sand of `radius` units (in a frame `span` units across, and in proportion to its
 * animal's frame otherwise, so every animal's stage looks the same on the screen) on the plane `y` (world) below the animal (which swims at .2),
 * under the middle of its body as it lies at rest, fading out from `fade` of its radius to its edge; the animal's soft shadow on it, an
 * ellipse under its body as it turns (`shadow` of its half length along it and of its half width across it, `least` units at the least),
 * thrown a little away from the key light (`slant`, x and z), and as dark as `shade` at its middle.
 */
export const CLOSE_UP_FLOOR = { y: -1.25, radius: 2.7, span: 5.3, fade: .42, shadow: [.65, .7] as const, least: .3, slant: [.22, .3] as const, shade: .38 };

/**
 * The water behind the animal (the stage's one draw: the whole view): how many columns and rows of vertices carry its gradient. Worked out at each vertex
 * on the CPU, once, as the screen shows it, and only blended between them at each pixel: 33 rows keep it within one level of 255 of the
 * gradient worked out at every pixel.
 */
const BACKDROP_GRID = [5, 33] as const;
/**
 * The backdrop's colour at (x, y) of the view (-1 to 1 each way: `out`, in the screen's colour space): sunlit at the top of the view, a little
 * brighter toward the key light (above, to the left), the pale water round the animal through the middle, deep blue at the foot. Mixed as
 * light (linear), as the stage's first shader mixed it at every pixel, then converted once, here.
 */
export function backdropColour(x: number, y: number, out: Color) {
  const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const up = y * .5 + .5;
  out.copy(DEEP).lerp(WATER, smooth(.08, .5, up)).lerp(SUNLIT, smooth(.55, 1, up) * (.75 + .25 * smooth(1, -1, x)));
  return out.convertLinearToSRGB();
}
const SUNLIT = new Color(CLOSE_UP.sunlit), WATER = new Color(CLOSE_UP.water), DEEP = new Color(CLOSE_UP.deep);

/** The backdrop's mesh: a grid over the whole view, its colours the gradient's (backdropColour). */
function backdropGeometry() {
  const [columns, rows] = BACKDROP_GRID, position = new Float32Array(columns * rows * 3), colour = new Float32Array(columns * rows * 3);
  const index: number[] = [], c = new Color();
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const k = j * columns + i, x = -1 + 2 * i / (columns - 1), y = -1 + 2 * j / (rows - 1);
    position.set([x, y, 0], 3 * k);
    backdropColour(x, y, c);
    colour.set([c.r, c.g, c.b], 3 * k);
    if (i < columns - 1 && j < rows - 1) index.push(k, k + 1, k + columns, k + 1, k + columns + 1, k + columns);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('color', new BufferAttribute(colour, 3));
  geometry.setIndex(index);
  return geometry;
}

const STAGE_VERTEX = /* glsl */ `
uniform vec3 uFloorX; uniform vec3 uFloorZ;
varying vec3 vBackdrop; varying vec2 vFloor;
void main() {
  // (the whole view, whatever the camera: behind everything) The backdrop's colour, and where on the floor's plane this point of the view
  // looks (an orthographic camera's view of a plane is affine: worked out per vertex, exact at every pixel).
  vBackdrop = color;
  vFloor = vec2( dot( vec3( position.xy, 1.0 ), uFloorX ), dot( vec3( position.xy, 1.0 ), uFloorZ ) );
  gl_Position = vec4( position.xy, 1.0, 1.0 );
}`;
/**
 * The stage at each pixel, worked out as the screen shows it, so it needs no conversion: the backdrop its vertices' colour; where the view
 * meets the disc of sand (uDisc: its middle, where its fade begins and its edge, on the floor's plane), the sand (uSand, the sand's colour on
 * the screen) under the stage's slow caustics and with the animal's soft shadow, mixed over the water toward its edge. The caustics'
 * brightening and the shadow's darkening are the stage's light's (CLOSE_UP.caustics, CLOSE_UP_FLOOR.shade) as they read on the screen (the
 * caustics' 1.3 of their strength is .54 of it there, the shadow's .38 at its middle .195). Then a hair of noise, so so broad and smooth a
 * gradient never bands (interleaved gradient noise: a dot and two fracts).
 */
const STAGE_FRAGMENT = /* glsl */ `
uniform vec3 uSand; uniform float uStageTime; uniform vec4 uShadow; uniform vec2 uShadowAxis; uniform vec4 uDisc;
varying vec3 vBackdrop; varying vec2 vFloor;
${STAGE_CAUSTICS_GLSL}
void main() {
  vec3 c = vBackdrop;
  float r = length( vFloor - uDisc.xy );
  if ( r < uDisc.w ) {
    vec3 sand = uSand * ( 1.0 + uStageCaustics.x * .54 * stageCaustics( vFloor, uStageTime ) );
    vec2 d = vFloor - uShadow.xy, q = vec2( dot( d, vec2( uShadowAxis.y, -uShadowAxis.x ) ), dot( d, uShadowAxis ) ) / uShadow.zw;
    sand *= 1.0 - ${(1 - (1 - CLOSE_UP_FLOOR.shade) ** (1 / 2.2)).toFixed(3)} * exp( -2.0 * dot( q, q ) );
    c = mix( c, sand, 1.0 - smoothstep( uDisc.z, uDisc.w, r ) );
  }
  gl_FragColor = vec4( c + ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) - .5 ) / 255.0, 1.0 );
}`;

/**
 * The close-up's stage, drawn (made once): the water behind everything with the sand and the animal's shadow in it, one opaque draw over
 * the whole view (256 triangles) before anything else: the animal, above the sand, is drawn over it.
 */
function makeCloseUpStage() {
  const stage = closeUpUniforms();
  const uniforms = {
    uSand: { value: new Color(CLOSE_UP.sand).convertLinearToSRGB() }, uStageTime: stage.uStageTime, uStageCaustics: stage.uStageCaustics,
    uShadow: { value: new Vector4() }, uShadowAxis: { value: new Vector2() }, uDisc: { value: new Vector4() },
    uFloorX: { value: new Vector3() }, uFloorZ: { value: new Vector3() },
  };
  const mesh = new Mesh(backdropGeometry(), new ShaderMaterial({
    vertexShader: STAGE_VERTEX, fragmentShader: STAGE_FRAGMENT, vertexColors: true, depthTest: false, depthWrite: false, uniforms,
  }));
  mesh.name = 'close-up-stage';
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  return { mesh, uniforms };
}

/** (scratch, made once: where three points of the view meet the floor's plane) */
const corner = [new Vector3(), new Vector3(), new Vector3()], ahead = new Vector3();
/**
 * Where each point of `camera`'s view meets the floor's plane (y CLOSE_UP_FLOOR.y), as x and z of the view's x and y (-1 to 1): for an
 * orthographic camera, affine, so three points of the view say it all (`x`, `z`: their factors on the view's x and y, then the constant).
 */
export function floorOfView(camera: Camera, x: Vector3, z: Vector3) {
  camera.getWorldDirection(ahead);
  for (let i = 0; i < 3; i++) {
    const at = corner[i].set(i === 1 ? 1 : 0, i === 2 ? 1 : 0, -1).unproject(camera);
    at.addScaledVector(ahead, (CLOSE_UP_FLOOR.y - at.y) / ahead.y);
  }
  x.set(corner[1].x - corner[0].x, corner[2].x - corner[0].x, corner[0].x);
  z.set(corner[1].z - corner[0].z, corner[2].z - corner[0].z, corner[0].z);
}

/** Where the middle of the animal's body (`frame`, scene-camera.tsx) is over the floor, turned `yaw` and drawn `scale` times its size: x, z. */
function middleAt(frame: CloseUpFrame, yaw: number, scale: number, out: Vector2) {
  const s = Math.sin(yaw), c = Math.cos(yaw), [mx, mz] = frame.middle;
  return out.set(scale * (mx * c + mz * s), scale * (-mx * s + mz * c));
}

/**
 * Lay the animal's shadow under its body (`frame`: its middle and size at rest, scene-camera.tsx) as it is turned now (`yaw`, `scale`): its
 * middle where the turn puts it (and where it stands, `x`, `z`: the user's turn moves it about the pivot of its body), thrown a little away from the key light, along its heading. No allocation: it runs every frame.
 */
export function layShadow(frame: CloseUpFrame, yaw: number, scale: number, shadow: Vector4, axis: Vector2, x = 0, z = 0) {
  const { slant, shadow: share, least } = CLOSE_UP_FLOOR, middle = middleAt(frame, yaw, scale, axis);
  shadow.set(x + middle.x + slant[0], z + middle.y + slant[1], Math.max(least, share[1] * scale * frame.half[0]), Math.max(least, share[0] * scale * frame.half[1]));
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
  const { mesh, uniforms } = useMemo(() => makeCloseUpStage(), []);
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); }, [mesh]);
  // The sand under the middle of the animal's body as it lies at rest (which the camera frames in the middle of the view: closeUpFrame), as
  // big as its frame.
  useLayoutEffect(() => {
    const middle = middleAt(frame, CLOSE_UP_POSE.yaw, CLOSE_UP_POSE.scale, new Vector2()), size = frame.across / CLOSE_UP_FLOOR.span;
    uniforms.uDisc.value.set(middle.x, middle.y, CLOSE_UP_FLOOR.fade * CLOSE_UP_FLOOR.radius * size, CLOSE_UP_FLOOR.radius * size);
  }, [uniforms, frame]);
  useFrame(({ camera }, delta) => {
    const stage = closeUpUniforms();
    if (active) stage.uStageTime.value += Math.min(Math.max(delta, 0), .1);
    animalKeyInView(camera.matrixWorldInverse, stage.uStageKey.value);
    floorOfView(camera, uniforms.uFloorX.value, uniforms.uFloorZ.value);
    const body = subject?.current?.children[0];
    layShadow(frame, body ? body.rotation.y : CLOSE_UP_POSE.yaw, body ? body.scale.x : CLOSE_UP_POSE.scale, uniforms.uShadow.value, uniforms.uShadowAxis.value, body?.position.x, body?.position.z);
  });
  return <primitive object={mesh} />;
}
