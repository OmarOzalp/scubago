import { useThree, type ThreeEvent } from '@react-three/fiber';
import type { Camera } from 'three';
import { nearestTapped, tapBody, type PoseBoard, type TapBody } from '@/lib/explorer-view';
import { projectPoint } from './project-point';
import { TAP_SLOP } from './tap-target';

/** Where an animal's middle, the tip of its nose and the edge of its flank are seen, as the tap assist reads them (NDC, written over: a tap asks for each animal in turn). */
const middle = { x: 0, y: 0 }, nose = { x: 0, y: 0 }, flank = { x: 0, y: 0 };

/**
 * The animal a tap at `ndc` (normalized device coordinates, -1 to 1 across and up the canvas) nearly hit: of the animals on the scene's pose
 * board that swim (not the tuna school, whose own target is its whole spread, nor the reef's small creatures, with targets of their own), in
 * sight and on screen, the one whose body (a capsule along its length, as wide as it is: tapBody) is nearest, within TAP_ASSIST points of
 * the tap on a canvas `points` wide and high (nearestTapped); null for none. Exported for the tests.
 */
export function nearAnimal(ndc: { x: number; y: number }, camera: Camera, points: { width: number; height: number }, poses: PoseBoard) {
  const sx = points.width / 2, sy = points.height / 2, found: TapBody[] = [];
  for (const { id, pose } of poses.all()) {
    if (!pose.seen || pose.kind !== 'swimmer') continue;
    projectPoint(camera, pose.x, pose.y, pose.z, middle);
    if (Math.abs(middle.x) > 1.05 || Math.abs(middle.y) > 1.05) continue;
    // (its nose along its heading, (sin, cos) in x and z, and its flank square to that)
    const s = Math.sin(pose.heading), c = Math.cos(pose.heading);
    projectPoint(camera, pose.x + s * pose.halfLength, pose.y, pose.z + c * pose.halfLength, nose);
    projectPoint(camera, pose.x + c * pose.halfWidth, pose.y, pose.z - s * pose.halfWidth, flank);
    found.push(tapBody(id, middle.x * sx, -middle.y * sy, (nose.x - middle.x) * sx, -(nose.y - middle.y) * sy, (flank.x - middle.x) * sx, -(flank.y - middle.y) * sy));
  }
  return nearestTapped(found, ndc.x * sx, -ndc.y * sy);
}

/**
 * A tap anywhere on the scene that no animal takes. An invisible floor far below the seabed, so a tap reaches any animal's tap target first,
 * and the animals stop the taps they take. A press that moves more than TAP_SLOP is a drag (or the page scrolling), not a tap.
 *
 * The tap assist (given `onAnimal`: only where an animal is met rather than its page opened): a tap that lands near an animal it missed
 * (within TAP_ASSIST points of its body on screen, the nearest; its own tap target, at least 28 points across, is still what a tap hits
 * first) meets that animal (`onAnimal`, its species); any other calls `onTap` (the Home card: open the island full screen; the explorer has
 * none). `poses`: where the animals are (the scene's pose board); `points`: the canvas's
 * size in points (its layout's: on a phone the canvas is drawn at a reduced size of its own).
 */
export function TapAnywhere({ onTap, onAnimal, poses, points }: {
  onTap?: () => void; onAnimal?: (speciesId: string) => void; poses?: PoseBoard; points?: () => { width: number; height: number };
}) {
  const camera = useThree((state) => state.camera);
  const click = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > TAP_SLOP) return;
    event.stopPropagation();
    const size = points?.(), pointer = event.pointer;
    const met = onAnimal && poses && pointer && size && size.width > 0 && size.height > 0 ? nearAnimal(pointer, camera, size, poses) : null;
    if (met) onAnimal!(met);
    else onTap?.();
  };
  return <mesh visible={false} position={[0, -20, 0]} rotation={[-Math.PI / 2, 0, 0]} onClick={click}>
    <planeGeometry args={[400, 400]} />
  </mesh>;
}
