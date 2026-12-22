/**
 * Marbled electric ray (Torpedo marmorata): a thick, soft pancake of a ray, cut nearly straight across in front, its two electric organs filling the wings; sandy brown marbled and freckled dark brown; tiny eyes; a
 * short, stout tail like a shark's, with two rounded fins on it and a broad, square-cut one at its end. Traced from a photograph from above.
 */
import { Vector3 } from 'three';
import { fin, hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { buildStingray } from './stingray-kit';

const SAND = hex('#87705a'), BROWN = hex('#66503c'), DARK = hex('#4a3624'), PALE = hex('#ac9675');
const skin = (x: number, z: number): RGB => {
  let c = mix(SAND, BROWN, smoothstep(-.25, .45, mottle(x * 8, z * 8, 6)));
  c = lay(c, DARK, mottle(x * 30, z * 30, 15, 2) - .18, .2, .62);
  const { near, own } = scattered(x / .024, z / .024, 8);
  c = lay(c, own > .55 ? DARK : PALE, (.2 * own + .06 - near) * .024, .003, .4);
  return mix(c, PALE, .35 * smoothstep(.2, .7, lumps(x * 11, z * 11, 3)));
};
const tail = (t: number, v: number) => skin(.1 + v * .1, t * .4);

export const buildMarbledElectricRay = () => buildStingray({
  lead: [[0, .4], [.06, .405], [.13, .408], [.21, .395], [.29, .355], [.37, .285], [.44, .185], [.485, .07], [.498, -.01], [.5, -.05]], trail: [[0, -.42], [.08, -.418], [.16, -.4], [.24, -.365], [.32, -.312], [.4, -.24], [.46, -.165], [.49, -.105], [.5, -.06]], nose: .402, rear: -.42, high: .1,
  eye: { x: .07, z: .252, mound: .024, high: .012, radius: .0095, iris: hex('#8a7446'), rim: hex('#4d3a24') },
  top: skin, hole: hex('#2a1f14'), lip: hex('#cdb88f'), belly: hex('#f7f1e3'), margin: hex('#a88f6b'), line: hex('#a59678'), rim: .07,
  tail: { from: -.4, length: .34, radius: .062, taper: .42, flat: .72, paint: (t, under) => mix(tail(t, under), hex('#f0e7d3'), .8 * smoothstep(.72, .92, under)) },
  stiff: true, joints: [-.5, -.6, -.7], pelvic: { at: -.33, out: .12, back: .15, breadth: .13, paint: skin }, wing: [[0, .02], [.2, .06], [.36, .05], [.46, .03], [.5, .004]], lie: [[0, 0], [.3, 0], [.5, -.006]],
  dorsals: [{ at: -.5, long: .07, high: .125, lean: .05, paint: tail }, { at: -.605, long: .055, high: .1, lean: .042, paint: tail }],
  extra: (mesh) => {
    // The tail's own fin: as high as it is long, cut square behind.
    for (const sign of [1, -1]) fin(mesh, {
      stations: 6, chordPoints: 5, le: (v) => new Vector3(0, .008 + sign * (sign > 0 ? .088 : .075) * v, -.69 - .05 * v), te: (v) => new Vector3(0, .008 + sign * (sign > 0 ? .088 : .075) * v * .99, -.835 - .012 * v + .02 * Math.max(0, v - .75) * 4), thickness: (v) => .014 * (1 - .75 * v),
      side: new Vector3(1, 0, 0), color: (_p, v, u) => tail(u, v), skin: () => ({ Tail3: 1 }),
    });
  },
});
