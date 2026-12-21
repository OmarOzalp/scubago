import { ShaderMaterial } from 'three';
import type { OceanUniforms } from '../ocean-mesh';

/** What flows on the islands: the volcano's lava and the mangroves' creek. Both on the island's water clock, so they still when the scene does. */
type Water = Pick<OceanUniforms, 'uOceanTime' | 'uOceanGround' | 'uOceanRipples' | 'uOceanLight'>;

const VERTEX = /* glsl */ `
attribute vec4 color;
varying vec4 vFluid;
varying vec3 vFluidAt;
void main() {
  vFluid = color;
  vFluidAt = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/**
 * The lava: a dark crust broken by bright cracks, sliding down the river from the crater's lip and turning slowly in the lake (a corner's red says
 * how far down the river it is, 0 in the lake; its green, how near the middle). It gives its own light, by night as by day.
 */
export function createLavaMaterial(ocean: Water) {
  return new ShaderMaterial({
    uniforms: { uOceanTime: ocean.uOceanTime, uOceanGround: ocean.uOceanGround },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
uniform float uOceanTime; uniform sampler2D uOceanGround;
varying vec4 vFluid; varying vec3 vFluidAt;
void main() {
  float river = smoothstep(.06, .1, vFluid.r), t = uOceanTime;
  vec2 lake = vFluidAt.xz * 1.5 + .05 * vec2(sin(t * .13 + vFluidAt.z * 6.0), cos(t * .11 + vFluidAt.x * 6.0)) + vec2(.004, .003) * t;
  vec2 down = vec2(vFluid.r * 3.4 - t * .022, (vFluidAt.x - vFluidAt.z) * .9);
  vec2 uv = mix(lake, down, river);
  float plates = texture2D(uOceanGround, uv).b * .7 + texture2D(uOceanGround, uv * 2.3 + .3).a * .45;
  float heat = 1.0 - smoothstep(.34, .72, plates - .24 * (vFluid.g - .4) + .22 * vFluid.r);
  heat *= .86 + .14 * sin(t * .9 + vFluidAt.x * 9.0);
  vec3 c = mix(vec3(.10, .035, .03), vec3(.93, .22, .04), smoothstep(.08, .55, heat));
  c = mix(c, vec3(1., .79, .30), smoothstep(.55, .98, heat));
  gl_FragColor = vec4(c, 1.0);
}`,
  });
}

/** The creek: tea-dark water under the trees, a corner's red how deep it is and its alpha how much of it there is, the sky moving on its ripples. */
export function createCreekMaterial(ocean: Water) {
  return new ShaderMaterial({
    uniforms: { uOceanTime: ocean.uOceanTime, uOceanRipples: ocean.uOceanRipples, uOceanLight: ocean.uOceanLight }, transparent: true, depthWrite: false,
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
uniform float uOceanTime; uniform sampler2D uOceanRipples; uniform vec3 uOceanLight;
varying vec4 vFluid; varying vec3 vFluidAt;
void main() {
  vec4 a = texture2D(uOceanRipples, vFluidAt.xz * .42 - vec2(.004, .011) * uOceanTime), b = texture2D(uOceanRipples, vFluidAt.zx * .93 + a.rg * .04 + vec2(.009, -.006) * uOceanTime);
  float sky = smoothstep(.52, .86, .5 * a.g + .5 * b.g + .12 * (a.b - .4));
  vec3 c = mix(vec3(.36, .52, .36), vec3(.05, .24, .22), smoothstep(.0, .7, vFluid.r));
  c = mix(c, vec3(.62, .86, .84), sky * .42);
  c = uOceanLight.y > .5 ? c * vec3(1., .82, .7) + vec3(.06, .02, .02) : uOceanLight.z > .5 ? c * vec3(.16, .34, .55) + vec3(.008, .016, .066) : c;
  gl_FragColor = vec4(c, vFluid.a * mix(.55, .93, smoothstep(.0, .5, vFluid.r)));
}`,
  });
}
