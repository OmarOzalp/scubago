import { useEffect, useLayoutEffect, useMemo } from 'react';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, Points, ShaderMaterial, Vector2 } from 'three';
import type { DepthField, OceanUniforms } from './ocean-mesh';
import type { Ocean } from './water-surface';
import { useSceneQuality } from './scene-quality';
import { useGovernor } from './governor';
import { islandScale } from './island-shape';

// All the islands share one particle buffer. The first quarter includes every island, so
// a busy GPU can draw just that prefix without reallocating or uploading any attributes.
export function driftGeometry(field: DepthField, lite: boolean) {
  const positions: number[] = [], traits: number[] = [];
  const { columns, rows, area, islands } = field;
  const depth = field.texture.image.data as Uint8Array;
  const scale = islandScale(field.level);
  let seed = 173;
  const next = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  for (let k = 0; k < (lite ? 1 : 4); k++) {
    for (const island of islands) {
      for (let i = 0; i < 52; i++) {
        const a = next() * Math.PI * 2, r = (1.8 + 3.65 * next()) * scale;
        const x = island.x + r * Math.cos(a), z = island.z + .79 * r * Math.sin(a);
        const col = Math.floor((x - area.x0) * columns / area.width), row = Math.floor((z - area.z0) * rows / area.depth);
        const wet = depth[(row * columns + col) * 4] / 255;
        if (wet < .25) continue;
        const bubbles = i === 0 || i === 1;
        for (let j = 0; j < (bubbles ? 4 : 1); j++) {
          positions.push(x, Math.min(.74, wet * wet * 3.2), z);
          traits.push(next(), bubbles ? 1 : 0, next(), next());
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aDrift', new Float32BufferAttribute(traits, 4));
  return geometry;
}

function drift(field: DepthField, ocean: OceanUniforms, lite: boolean) {
  const material = new ShaderMaterial({
    uniforms: { uOceanTime: ocean.uOceanTime, uOceanLight: ocean.uOceanLight, uOceanSurface: ocean.uOceanSurface, uPixels: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uOceanTime, uOceanSurface, uPixels;
      uniform vec3 uOceanLight;
      attribute vec4 aDrift;
      varying vec3 vGlow;
      void main() {
        float t = uOceanTime, phase = aDrift.x * 6.283, bubble = aDrift.y;
        float life = fract(aDrift.x + t * (.18 + .08 * aDrift.w));
        float angle = phase + t * (.29 + .16 * aDrift.z);
        vec2 sway = vec2(sin(angle), cos(angle * .79)) * mix(.18, .033, bubble);
        float h = mix(.15 + .28 * aDrift.z, 1.0 - life, bubble);
        vec3 p = vec3(position.x + sway.x, uOceanSurface - position.y * h, position.z + sway.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        float glow = .5 + .5 * sin(t * (.72 + aDrift.z) + phase);
        float alpha = mix(.16 + .2 * glow, .64, bubble);
        float night = uOceanLight.z * (1. - bubble);
        alpha += night * (.23 + .4 * glow);
        alpha *= mix(1., smoothstep(.0,.16,life) * (1. - smoothstep(.83,1.,life)), bubble);
        float pixels = .5 * uPixels * projectionMatrix[1][1];
        gl_PointSize = clamp(pixels * (.024 + .024 * aDrift.w + .052 * bubble + .118 * night), 2., 38.);
        vGlow = vec3(alpha * smoothstep(14., 48., pixels), bubble, night);
      }`,
    fragmentShader: `
      varying vec3 vGlow;
      uniform vec3 uOceanLight;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float d = dot(p,p);
        float halo = (1.-smoothstep(.0,1.,d)) * .28 + (1.-smoothstep(.0,.09,d)) * .72;
        float rim = smoothstep(.28,.52,d) * (1.-smoothstep(.62,1.,d)) * (.68 - p.x * .28);
        float opacity = mix(mix(1.-smoothstep(.04,1.,d), halo, vGlow.z), rim, vGlow.y);
        vec3 tint = mix(vec3(.87,1.,.94), vec3(1.,.8,.49), uOceanLight.y);
        gl_FragColor = vec4(mix(tint, vec3(.18,1.,.96), vGlow.z), vGlow.x * opacity);
      }`,
  });
  const points = new Points(driftGeometry(field, lite), material);
  points.name = 'ocean-drift';
  points.renderOrder = 3;
  points.raycast = () => {};
  const size = new Vector2();
  points.onBeforeRender = (renderer) => { material.uniforms.uPixels.value = renderer.getDrawingBufferSize(size).y; };
  return points;
}

// A tapered body, tail and two articulated wings. One batch, with a shared orbital path for
// companions and a slower, gliding beat on the outer wing. Small butterflies stay over land.
function coastLife(field: DepthField, ocean: OceanUniforms) {
  const positions: number[] = [], traits: number[] = [];
  for (const { x, z, habitat } of field.islands) {
    const tropical = habitat === 'mangrove' || habitat === 'island';
    for (let i = 0; i < (tropical ? 4 : 2); i++) {
      const insect = i >= 2;
      const vertex = (side: number, forward: number, shade: number) => {
        positions.push(side, forward, shade);
        traits.push(x, z, i, insect ? 1 : 0);
      };
      vertex(0, .62, 1); vertex(-.13, -.43, .8); vertex(.13, -.43, .8);
      for (const sign of [-1, 1]) {
        vertex(0, .26, 1); vertex(sign * .56, .32, 1); vertex(0, -.19, .8);
        vertex(0, -.19, .8); vertex(sign * .56, .32, 1); vertex(sign * .61, -.1, .78);
        vertex(sign * .56, .32, 1); vertex(sign * 1.1, insect ? .3 : -.27, .18); vertex(sign * .61, -.1, .78);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aFlight', new Float32BufferAttribute(traits, 4));
  const material = new ShaderMaterial({
    uniforms: { uOceanTime: ocean.uOceanTime, uOceanLight: ocean.uOceanLight },
    side: DoubleSide,
    vertexShader: `
      uniform float uOceanTime;
      uniform vec3 uOceanLight;
      attribute vec4 aFlight;
      varying vec3 vTint;
      void main() {
        float bug = aFlight.w, id = aFlight.z, t = uOceanTime;
        float a = aFlight.y + t * mix(.21,.86,bug) + id * mix(.19,2.6,bug);
        float r = mix(3.1 + id * .32 + .35 * sin(.31 * t), .75 + .23 * sin(2.1 * t + id), bug);
        vec2 dir = vec2(cos(a),sin(a)), along = vec2(-dir.y,dir.x);
        float flap = mix(.16 + .61 * sin(t * 6. + id) * smoothstep(.1,.68,sin(t * .85 + id)), .5 + .79 * sin(t * 24. + id), bug);
        float span = mix(.14,.052,bug), wing = abs(position.x);
        float lift = wing * sin(flap) + .18 * position.x;
        vec2 p = aFlight.xy + dir * (r + span * position.x * cos(flap)) + along * (span * position.y);
        float y = mix(1.54 + .18 * sin(t * .55 + id), .78 + .11 * sin(2.6*t + id), bug) + span * lift;
        vTint = mix(vec3(.96,.97,1.),vec3(1.,.57,.09),bug) * position.z * mix(vec3(1.),vec3(1.,.72,.54),uOceanLight.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(p.x,y,p.y,1.);
      }`,
    fragmentShader: 'varying vec3 vTint; void main(){ gl_FragColor = vec4(vTint,1.); }',
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'coastal-flight';
  mesh.raycast = () => {};
  mesh.frustumCulled = false;
  return mesh;
}

export function LivingOcean({ ocean, night }: { ocean: Ocean; night: boolean }) {
  const lite = useSceneQuality() === 'lite', governor = useGovernor();
  const { field, uniforms } = ocean;
  const particles = useMemo(() => drift(field, uniforms, lite), [field, uniforms, lite]);
  const wings = useMemo(() => lite ? null : coastLife(field, uniforms), [field, uniforms, lite]);
  useLayoutEffect(() => {
    const count = particles.geometry.attributes.position.count;
    const adjust = () => {
      const full = governor?.current().caustics ?? true;
      particles.geometry.setDrawRange(0, full || lite ? count : Math.floor(count / 4));
      if (wings) wings.geometry.setDrawRange(0, full && !night ? wings.geometry.attributes.position.count : 0);
    };
    adjust();
    return governor?.subscribe(adjust);
  }, [governor, particles, wings, night, lite]);
  useEffect(() => () => {
    particles.geometry.dispose(); particles.material.dispose();
    wings?.geometry.dispose(); wings?.material.dispose();
  }, [particles, wings]);
  return <>
    <primitive object={particles} />
    {wings && <primitive object={wings} />}
  </>;
}
