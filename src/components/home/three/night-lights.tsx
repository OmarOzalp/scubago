import { useContext, useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Sphere, Vector3 } from 'three';
import type { IslandShape } from '@/lib/island-outline';
import { OceanContext } from './ocean-context';
import { createOceanUniforms, type OceanUniforms } from './ocean-mesh';
import { holdStill } from './static-matrix';

/**
 * The islands' own lights, lit at dusk and bright at night: the lantern on the Coral Reef's landing, its dive hut, its boat and its fire on the beach,
 * the lookout's windows, the landing among the mangroves, the glow over the lava, and the Shipwreck's lighthouse, its beam sweeping round over the
 * sea. One draw an island, on its water clock; by day nothing of it reaches the screen.
 */
type Glow = { /** Where (the land's own units). */ at: readonly [number, number, number]; size: number; color: string; /** How much it wavers, as a flame does. */ flicker: number; strength: number };
const LANTERN = '#FFC76B', FIRE = '#FF8A3C', LAVA = '#FF5A1F', LAMP = '#FFF0C2';
export const NIGHT_LIGHTS: Record<IslandShape, { glows: readonly Glow[]; /** Where the lighthouse's lamp is, how far its beam reaches, how wide it is at its end, and how long it takes to go round (s). */ beam?: { at: readonly [number, number, number]; reach: number; width: number; period: number } }> = {
  reef: { glows: [
    { at: [.33, -.06, -1.85], size: .34, color: LANTERN, flicker: .06, strength: .8 }, { at: [.42, .1, -.62], size: .42, color: LANTERN, flicker: .05, strength: .85 },
    { at: [.38, -.06, -2.16], size: .22, color: LANTERN, flicker: .04, strength: .6 }, { at: [.3, 0, 1.02], size: .38, color: FIRE, flicker: .3, strength: .95 },
  ] },
  kelp: { glows: [{ at: [.28, .16, -.12], size: .44, color: LANTERN, flicker: .04, strength: .85 }] },
  volcanic: { glows: [
    { at: [-.06, 1.0, .02], size: .62, color: LAVA, flicker: .12, strength: .8 }, { at: [.3, .64, .35], size: .34, color: LAVA, flicker: .1, strength: .5 },
    { at: [.6, .22, .62], size: .32, color: LAVA, flicker: .1, strength: .5 }, { at: [1.1, -.14, .97], size: .5, color: LAVA, flicker: .16, strength: .65 },
  ] },
  mangrove: { glows: [{ at: [-.06, 0, -.14], size: .42, color: LANTERN, flicker: .05, strength: .85 }] },
  wreck: {
    glows: [{ at: [-.55, .67, -.27], size: .46, color: LAMP, flicker: 0, strength: 1 }, { at: [-.17, .04, -.14], size: .26, color: LANTERN, flicker: .04, strength: .75 }],
    beam: { at: [-.55, .67, -.27], reach: 5.2, width: .62, period: 14 },
  },
};

/** The lights of an island as one mesh: a square facing the camera for each glow, a long triangle for each half of the beam. */
export function createNightLights(shape: IslandShape, ocean: OceanUniforms) {
  const { glows, beam } = NIGHT_LIGHTS[shape], position: number[] = [], corner: number[] = [], look: number[] = [], color: number[] = [], shade = new Color();
  const put = (at: readonly number[], x: number, y: number, kind: readonly [number, number, number, number], hex: string) => {
    // (the very colours on the screen, added to what is there)
    shade.set(hex).convertLinearToSRGB();
    position.push(...at); corner.push(x, y); look.push(...kind); color.push(shade.r, shade.g, shade.b);
  };
  for (const { at, size, color: hex, flicker, strength } of glows) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) put(at, x, y, [size, flicker, strength, 0], hex);
  if (beam) for (const way of [1, 2]) for (const [x, y] of [[0, 0], [-1, 1], [1, 1]]) put(beam.at, x, y, [beam.reach, beam.width, Math.PI * 2 / beam.period, way], LAMP);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('aCorner', new Float32BufferAttribute(corner, 2));
  geometry.setAttribute('aLook', new Float32BufferAttribute(look, 4));
  geometry.setAttribute('aColor', new Float32BufferAttribute(color, 3));
  geometry.boundingSphere = new Sphere(new Vector3(), beam ? 6.5 : 3);
  const material = new ShaderMaterial({
    uniforms: { uOceanTime: ocean.uOceanTime, uOceanLight: ocean.uOceanLight }, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: /* glsl */ `
uniform float uOceanTime; uniform vec3 uOceanLight;
attribute vec2 aCorner; attribute vec4 aLook; attribute vec3 aColor;
varying vec2 vCorner; varying vec4 vLight;
void main() {
  // Lit at dusk, bright at night; by day every corner is in one place, and nothing is drawn.
  float lit = clamp(uOceanLight.z + .5 * uOceanLight.y, 0.0, 1.0), beam = step(.5, aLook.w), on = step(.02, lit);
  vCorner = aCorner;
  float waver = 1.0 - aLook.y * (.5 + .5 * sin(uOceanTime * 7.3 + position.x * 31.0) * sin(uOceanTime * 4.1 + position.z * 17.0));
  vLight = vec4(aColor, beam > .5 ? -lit * .42 : lit * aLook.z * waver);
  float turn = uOceanTime * aLook.z + aLook.w * 3.14159265;
  vec2 way = vec2(cos(turn), sin(turn));
  vec3 thrown = position + on * aCorner.y * vec3(way.x * aLook.x, -.6, way.y * aLook.x) + on * aCorner.x * aLook.y * vec3(-way.y, 0.0, way.x);
  vec4 view = modelViewMatrix * vec4(beam > .5 ? thrown : position, 1.0);
  view.xy += (1.0 - beam) * on * aCorner * aLook.x;
  gl_Position = projectionMatrix * view;
}`,
    fragmentShader: /* glsl */ `
varying vec2 vCorner; varying vec4 vLight;
void main() {
  float glow = max(0.0, 1.0 - dot(vCorner, vCorner)), across = vCorner.x / max(vCorner.y, .001);
  float spread = vLight.w > 0.0 ? glow * glow * (.36 + .4 * glow * glow * glow) : pow(max(0.0, 1.0 - across * across), 2.0) * pow(max(0.0, 1.0 - vCorner.y), 1.5);
  gl_FragColor = vec4(vLight.rgb, abs(vLight.w) * spread);
}`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'night-lights';
  mesh.renderOrder = 7;
  mesh.raycast = () => {};
  mesh.userData.hideInPicture = true;
  return { mesh: holdStill(mesh), geometry, material };
}

export function NightLights({ shape }: { shape: IslandShape }) {
  const ocean = useContext(OceanContext), lights = useMemo(() => createNightLights(shape, ocean ?? createOceanUniforms()), [shape, ocean]);
  useEffect(() => () => { lights.geometry.dispose(); lights.material.dispose(); }, [lights]);
  return <primitive object={lights.mesh} />;
}
