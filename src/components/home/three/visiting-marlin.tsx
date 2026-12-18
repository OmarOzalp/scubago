import { useContext, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh } from 'three';
import type { MarineMotion } from '@/lib/marine-motion';
import type { Pursuit } from '@/lib/marine-pursuits';
import { OceanContext } from './ocean-context';
import { createOceanUniforms } from './ocean-mesh';
import { createSchoolMaterial } from './school-material';

/** A blue marlin in the school's swim coordinates. Long round bill, high
 * shoulder, low swept dorsal, rigid pectorals and a crescent tail. */
export function marlinGeometry() {
  const pos: number[] = [], colors: number[] = [], indices: number[] = [];
  const vertex = (x: number, y: number, z: number, color: string) => {
    pos.push(x, y, z);
    const c = new Color(color);
    colors.push(c.r, c.g, c.b);
    return pos.length / 3 - 1;
  };
  const rings = [
    [.50, .001, .001, .008], [.25, .009, .008, .002], [.21, .024, .024, .002],
    [.155, .049, .048, .004], [.07, .062, .070, .009], [-.05, .055, .066, .006],
    [-.19, .036, .042, .001], [-.30, .016, .019, .0], [-.36, .009, .012, .0],
  ];
  const tones = ['#143f71', '#196dae', '#65bceb', '#cedde7', '#fffafa', '#cedde7', '#65bceb', '#196dae'];
  for (const [i, [z, width, height, mid]] of rings.entries()) {
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      const k = vertex(width * Math.sin(a), mid + height * Math.cos(a), z, i < 2 ? '#4583ad' : tones[j]);
      const next = i * 8 + (j + 1) % 8;
      if (i) indices.push(k - 8, k, next, k - 8, next, next - 8);
    }
  }
  const fin = (points: number[][], color = '#17467e') => {
    const start = pos.length / 3;
    for (const [x, y, z] of points) vertex(x, y, z, color);
    for (let j = 2; j < points.length; j++) indices.push(start, start + j - 1, start + j);
  };
  fin([[0,.06,.074],[0,.135,.013],[0,.083,-.033],[0,.048,-.17],[0,.025,-.23],[0,.012,.04]]);
  fin([[0,.015,-.24],[0,.039,-.3],[0,.012,-.28]]);
  for (const sign of [-1, 1]) {
    fin([[0,0,-.36],[0,.014 * sign,-.32],[0,.135 * sign,-.5],[0,.055 * sign,-.43],[0,0,-.39]]);
    fin([[.04 * sign,0,.105],[.165 * sign,-.023,-.045],[.083 * sign,-.018,.001],[.036 * sign,-.01,.018]], '#2367a2');
    fin([[.044 * sign,.024,.168],[.048 * sign,.012,.183],[.052 * sign,.01,.15]], '#081827');
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// A passing visitor belongs to the scenery, never to the diver's log or hit targets.
export function VisitingMarlin({ motion, lite, inView }: {
  motion: MarineMotion; lite: boolean; inView: { readonly current: boolean };
}) {
  const ocean = useContext(OceanContext);
  const view = useMemo(() => {
    const geometry = marlinGeometry();
    const swim = new InstancedBufferAttribute(new Float32Array(4), 4).setUsage(DynamicDrawUsage);
    geometry.setAttribute('swim', swim);
    const material = createSchoolMaterial(ocean ?? createOceanUniforms(), lite);
    material.transparent = true;
    material.forceSinglePass = true;
    const mesh = new InstancedMesh(geometry, material, 1);
    mesh.name = 'visiting-blue-marlin';
    mesh.visible = false;
    mesh.renderOrder = 1;
    mesh.scale.setScalar(1.95);
    mesh.raycast = () => {};
    mesh.userData.hideInPicture = true;
    return {
      mesh,
      update(event: Readonly<Pursuit> | null) {
        const pose = event?.visitor;
        mesh.visible = !!pose && pose.opacity > .001;
        if (!mesh.visible || !pose || !event) return;
        mesh.position.set(pose.x, pose.y, pose.z);
        mesh.rotation.set(pose.pitch, pose.heading, pose.bank, 'YXZ');
        material.opacity = pose.opacity;
        swim.setXYZW(0, 9 * event.age + 3 * Math.tanh((event.age - 3.6) * 1.7), .062, pose.bank * .38, 0);
        swim.needsUpdate = true;
      },
      dispose() { mesh.dispose(); geometry.dispose(); material.dispose(); },
    };
  }, [ocean, lite]);
  useEffect(() => () => view.dispose(), [view]);
  useFrame(() => view.update(inView.current ? motion.pursuit() : null));
  return <primitive object={view.mesh} dispose={null} />;
}
