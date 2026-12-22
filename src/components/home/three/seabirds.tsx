import { useContext, useEffect, useMemo } from 'react';
import { BufferAttribute, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Sphere, Vector3 } from 'three';
import { OCEAN } from '@/lib/ocean';
import type { IslandShape } from '@/lib/island-outline';
import { OceanContext } from './ocean-context';
import { createOceanUniforms, type OceanUniforms } from './ocean-mesh';
import { holdStill } from './static-matrix';

/**
 * A few seabirds over each island, wheeling in the wind: mostly gliding, now and then a few wingbeats, leaning into their turns, each with its shadow
 * running over the water and the land below. One draw an island, everything worked out in the vertex shader on the island's water clock (so
 * they hang still when the scene does), and gone to roost at night. Scenery only: never tapped, and left out of the picture kept for the next launch.
 */
type Flock = { count: number; /** Wingtip to wingtip (units). */ span: number; body: string; wing: string; tip: string; /** How deep the tail is forked. */ fork: number };
export const FLOCKS: Record<IslandShape, Flock> = {
  // White terns over the coral cay, frigatebirds over the volcano, pelicans off the kelp coast, egrets over the mangroves, gulls round the wreck.
  reef: { count: 6, span: .78, body: '#FFFFFF', wing: '#F3F6F6', tip: '#C9D3D6', fork: .16 },
  volcanic: { count: 4, span: 1.15, body: '#2A2A2E', wing: '#1F2024', tip: '#141518', fork: .3 },
  kelp: { count: 5, span: 1.05, body: '#8D7F6C', wing: '#7C6F5E', tip: '#4A423A', fork: 0 },
  mangrove: { count: 5, span: .88, body: '#FFFFFF', wing: '#FBFBF6', tip: '#F0EFE6', fork: .02 },
  wreck: { count: 6, span: .82, body: '#FFFFFF', wing: '#BFC8CC', tip: '#33383C', fork: .02 },
};
/** How high they fly over the sea, and how wide their rings are (units). */
export const FLIGHT = { height: [2.3, 3.4] as const, ring: [2.4, 6.2] as const, speed: .95 };
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** One bird, wings spread, a unit from tip to tip, its beak along +z: 18 triangles. `aPart`: 0 body, 1 wing, 2 the wing's tip. */
function birdGeometry(fork: number) {
  const points = [
    0, .012, .23, .036, .02, .1, 0, .045, .08, -.036, .02, .1, 0, .02, -.13, // beak, shoulders and back, the tail's root
    .055, .015, -.25, 0, .015, -.25 + fork * .5, -.055, .015, -.25, // the tail
    .03, .026, .12, .03, .02, -.03, .22, .034, .15, .23, .026, .03, .5, .02, -.03, .36, .028, .02, // the left wing: root, elbow, tip
    -.03, .026, .12, -.03, .02, -.03, -.22, .034, .15, -.23, .026, .03, -.5, .02, -.03, -.36, .028, .02,
  ];
  const part = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 0, 1, 1, 1, 2, 2];
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setAttribute('aPart', new Float32BufferAttribute(part, 1));
  geometry.setIndex(new BufferAttribute(new Uint16Array([
    0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3, 4, 5, 6, 4, 6, 7,
    8, 10, 9, 9, 10, 11, 10, 12, 13, 10, 13, 11,
    14, 15, 16, 15, 17, 16, 16, 19, 18, 16, 17, 19,
  ]), 1));
  return geometry;
}

const VERTEX = /* glsl */ `
uniform float uOceanTime; uniform float uOceanSurface; uniform vec3 uOceanLight; uniform float uSpan; uniform vec2 uShade;
uniform vec3 uBody; uniform vec3 uWing; uniform vec3 uTip;
attribute float aPart;
attribute vec4 aRing;   // the middle of its ring (x, z), how wide it is, how high
attribute vec4 aFlight; // where it starts, how fast and which way it goes round, its own number, 1 for a shadow
varying vec4 vColor;
void main() {
  float own = aFlight.z, t = uOceanTime;
  // Its ring drifts, and swells and closes, so no bird keeps to a circle.
  vec2 middle = aRing.xy + vec2(sin(t * .043 + own * 5.0), cos(t * .037 + own * 9.0)) * 1.2;
  float swell = t * .11 + own * 6.3, ring = aRing.z * (1.0 + .22 * sin(swell));
  float round = aFlight.x + aFlight.y * t;
  vec2 out2 = vec2(cos(round), sin(round));
  float way = sign(aFlight.y);
  vec3 at = vec3(middle.x + out2.x * ring, aRing.w + .16 * sin(t * .19 + own * 11.0), middle.y + out2.y * ring);
  vec3 ahead = normalize(vec3(-out2.y * way, .05 * cos(t * .19 + own * 11.0), out2.x * way) + vec3(out2.x, 0.0, out2.y) * .06 * cos(swell));
  // Leaning into the turn, its wings beating for a while and then held.
  float lean = .42 + .1 * sin(t * .31 + own * 3.0), beating = smoothstep(.35, .75, sin(t * .37 + own * 12.0)), beat = sin(t * 8.5 + own * 20.0);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), ahead)), inward = vec3(-out2.x, 0.0, -out2.y);
  vec3 up = normalize(vec3(0.0, cos(lean), 0.0) + inward * sin(lean));
  side = normalize(cross(up, ahead)); up = cross(ahead, side);
  float far = abs(position.x);
  vec3 p = position;
  p.y += far * (.16 + .1 * far) + beating * (beat * far * .62 - sin(t * 8.5 + own * 20.0 - .9) * max(0.0, far - .22) * .5);
  p *= uSpan * (1.0 - smoothstep(.55, .95, uOceanLight.z));
  vec3 world = at + side * p.x + up * p.y + ahead * p.z;
  vColor = vec4(aPart < .5 ? uBody : aPart < 1.5 ? uWing : uTip, 1.0);
  // Light from above on a wing leaning away or toward it.
  vColor.rgb *= .78 + .3 * clamp(up.y - way * .35 * sign(position.x) * (aPart > .5 ? sin(lean) : 0.0), 0.0, 1.0);
  vColor.rgb *= mix(vec3(1.0), vec3(1.0, .82, .68), uOceanLight.y);
  // Looked at closely, the reef is what matters: the birds are out of the way (and too simple to be seen so near).
  float near = 1.0 - smoothstep(.26, .4, projectionMatrix[1][1]);
  if (aFlight.w > .5) {
    // Its shadow, thrown down onto the water along the sun's way: the higher it flies, the fainter.
    world.xz += uShade * (world.y - uOceanSurface);
    world.y = uOceanSurface + .02;
    vColor = vec4(0.0, .07, .13, .24);
  }
  vColor.a *= near;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  // (over the land and what stands on it too, not cut off where the beach rises out of the water)
  if (aFlight.w > .5) gl_Position.z = -.98 * gl_Position.w;
}`;
const FRAGMENT = /* glsl */ `
varying vec4 vColor;
void main() { gl_FragColor = linearToOutputTexel(vColor); }`;

export function createFlock(shape: IslandShape, ocean: OceanUniforms) {
  const { count, span, body, wing, tip, fork } = FLOCKS[shape], geometry = birdGeometry(fork), ring = new Float32Array(count * 8), flight = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) {
    const own = hash(i + 1, shape.length * 3.7), wide = FLIGHT.ring[0] + (FLIGHT.ring[1] - FLIGHT.ring[0]) * hash(i, 5.1), way = hash(i, 9.3) < .72 ? 1 : -1;
    const at = [(hash(i, 1.3) - .5) * 4, (hash(i, 2.9) - .5) * 3, wide, FLIGHT.height[0] + (FLIGHT.height[1] - FLIGHT.height[0]) * hash(i, 7.7)], goes = [hash(i, 3.3) * Math.PI * 2, way * FLIGHT.speed * (.85 + .3 * own) / wide, own];
    // (every shadow before every bird, so that no bird is drawn under one)
    ring.set(at, i * 4); flight.set([...goes, 1], i * 4);
    ring.set(at, (count + i) * 4); flight.set([...goes, 0], (count + i) * 4);
  }
  geometry.setAttribute('aRing', new InstancedBufferAttribute(ring, 4));
  geometry.setAttribute('aFlight', new InstancedBufferAttribute(flight, 4));
  geometry.instanceCount = count * 2;
  geometry.boundingSphere = new Sphere(new Vector3(0, 1.5, 0), 12);
  const [x, y, z] = OCEAN.sun;
  const material = new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, transparent: true, depthWrite: false,
    uniforms: {
      uOceanTime: ocean.uOceanTime, uOceanSurface: ocean.uOceanSurface, uOceanLight: ocean.uOceanLight, uSpan: { value: span }, uShade: { value: [-x / y, -z / y] },
      uBody: { value: new Color(body) }, uWing: { value: new Color(wing) }, uTip: { value: new Color(tip) },
    },
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'seabirds';
  // Over the water, the land and everything on it.
  mesh.renderOrder = 6;
  mesh.raycast = () => {};
  mesh.userData.hideInPicture = true;
  return { mesh: holdStill(mesh), geometry, material };
}

export function Seabirds({ shape }: { shape: IslandShape }) {
  const ocean = useContext(OceanContext), flock = useMemo(() => createFlock(shape, ocean ?? createOceanUniforms()), [shape, ocean]);
  useEffect(() => () => { flock.geometry.dispose(); flock.material.dispose(); }, [flock]);
  return <primitive object={flock.mesh} />;
}
