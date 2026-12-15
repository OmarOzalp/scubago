import { Vector4 } from 'three';
import type { MarinePose } from '@/lib/marine-motion';

/** One island-local capsule for the open animal card. Independent of the ambient fish's slot budget. */
export function createPlantFocus() {
  const body = new Vector4(0, 0, 0, 0), spine = new Vector4(0, 0, 0, 0);
  let subject: string | undefined;
  return {
    uniforms: { uPlantBody: { value: body }, uPlantSpine: { value: spine } },
    clear() { subject = undefined; spine.w = 0; },
    release(dt: number) {
      if (!subject) return;
      spine.w *= Math.exp(-5 * dt);
      if (spine.w < .005) this.clear();
    },
    follow(id: string, pose: Pick<MarinePose, 'x' | 'y' | 'z' | 'heading' | 'pitch'>, depthOffset: number, opacity: number, halfLength: number, halfWidth: number, dt: number) {
      if (subject !== id) { subject = id; spine.w = 0; }
      const radius = Math.max(.11, halfWidth * .82);
      const half = Math.max(0, halfLength - radius * .55);
      const along = Math.cos(pose.pitch) * half;
      const weight = spine.w + (opacity - spine.w) * (1 - Math.exp(-7 * dt));
      body.set(pose.x, pose.y + depthOffset, pose.z, radius);
      spine.set(Math.sin(pose.heading) * along, -Math.sin(pose.pitch) * half, Math.cos(pose.heading) * along, weight);
    },
  };
}

// The orthographic camera sees the animal at an angle. Only bend foreground
// leaves that overlap its projected spine. Keep roots planted and ease the
// remaining canopy behind the swimmer in depth, preserving the opaque pass.
export const plantUniformsGLSL = 'uniform vec4 uPlantBody; uniform vec4 uPlantSpine;';
export const partPlantsGLSL = (bend: string) => `
  if (uPlantSpine.w > 0.0) {
    vec3 centre = (modelViewMatrix * vec4(uPlantBody.xyz, 1.0)).xyz;
    vec3 axis = mat3(modelViewMatrix) * uPlantSpine.xyz;
    vec2 offset = mvPosition.xy - centre.xy;
    float along = clamp(dot(offset, axis.xy) / max(.0001, dot(axis.xy, axis.xy)), -1.0, 1.0);
    vec3 gap = mvPosition.xyz - (centre + axis * along);
    float radius = uPlantBody.w;
    float cover = (1.0 - smoothstep(radius, radius * 1.9 + .12, length(gap.xy))) * uPlantSpine.w * ${bend};
    float press = max(0.0, gap.z + .08) * cover;
    mvPosition.xy += gap.xy * (.32 * cover * smoothstep(0.0, .25, gap.z));
    mvPosition.z -= press;
    vOceanDepth += press * .85;
    gl_Position = projectionMatrix * mvPosition;
  }`;
