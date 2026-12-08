import { useThree, type ThreeEvent } from '@react-three/fiber';
import type { Camera } from 'three';
import { nearestTapped, type PoseBoard } from '@/lib/explorer-view';
import { projectPoint } from './project-point';
import { TAP_SLOP } from './tap-target';

/** Where an animal is seen, as the tap assist reads it (NDC, written over: a tap asks for each animal in turn). */
const seen = { x: 0, y: 0 }, edge = { x: 0, y: 0 };

/**
 * The animal a tap at `ndc` (normalized device coordinates, -1 to 1 across and up the canvas) nearly hit: every animal on the scene's pose board
 * that is in sight and on screen, its middle and how far its body reaches round it (half its length) projected through the camera and measured in
 * points on a canvas `points` wide and high, the nearest within TAP_ASSIST points of the tap (nearestTapped); null for none. Exported for the tests.
 */
export function nearAnimal(ndc: { x: number; y: number }, camera: Camera, points: { width: number; height: number }, poses: PoseBoard) {
  const sx = points.width / 2, sy = points.height / 2, found: { id: string; x: number; y: number; r: number }[] = [];
  for (const { id, pose } of poses.all()) {
    if (!pose.seen) continue;
    projectPoint(camera, pose.x, pose.y, pose.z, seen);
    if (Math.abs(seen.x) > 1.05 || Math.abs(seen.y) > 1.05) continue;
    projectPoint(camera, pose.x + pose.length / 2, pose.y, pose.z, edge);
    found.push({ id, x: seen.x * sx, y: -seen.y * sy, r: Math.hypot((edge.x - seen.x) * sx, (edge.y - seen.y) * sy) });
  }
  return nearestTapped(found, ndc.x * sx, -ndc.y * sy);
}

/**
 * A tap anywhere on the scene that no animal takes. An invisible floor far below the seabed, so a tap reaches any animal's tap target first,
 * and the animals stop the taps they take. A press that moves more than TAP_SLOP is a drag (or the page scrolling), not a tap.
 *
 * The tap assist: a tap that lands near an animal it missed (within TAP_ASSIST points of its body on screen, the nearest; its own tap target,
 * at least 28 points across, is still what a tap hits first) meets that animal (`onAnimal`, its species); any other calls `onTap` (the Home
 * card: open the island full screen; the explorer has none). `poses`: where the animals are (the scene's pose board); `points`: the canvas's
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
