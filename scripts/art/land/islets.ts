import { islets, type IslandShape } from '../../../src/lib/island-outline';
import { GREENS, packIsland, planter, scatter, SEA, shoreOf, stone, terrain, together } from './island';
import { clamp, fbm, noise, random, ridges, smooth, type Rgba } from './kit';

/** The two islets each island gains (levels 5 and 6), packed as 'land5' and 'land6': small pieces of the same country, off its shore. */
export function isletsOf(shape: IslandShape) {
  return together(...islets(6, shape).map(({ position, scale }, i) => {
    const { inside } = shoreOf(shape, scale, position), rand = random(500 + i * 7 + shape.length), rocky = shape === 'kelp' || shape === 'volcanic';
    const reach = 3 * scale + .3, box = [position[0] - reach, position[1] - reach, position[0] + reach, position[1] + reach] as const, full = Math.max(.12, .5 * scale * 2);
    const height = (x: number, z: number) => {
      const d = inside(x, z), top = smooth(0, full, d);
      if (rocky) return d < 0 ? SEA - .02 + d * 1.4 : SEA - .02 + .11 * smooth(0, .07, d + .03 * (ridges(x * 5, z * 5) - .5)) + top * (.05 + .1 * ridges(x * 3 + i, z * 3));
      return d < 0 ? SEA + .03 + d * .5 : SEA + .03 + .075 * smooth(0, .24, d) + top * .03 * noise(x * 6, z * 6);
    };
    const ground = terrain(box, .04, height, (x, _y, z, slope): Rgba => {
      const d = inside(x, z), edge = d + .05 * (fbm(x * 6, z * 6) - .5);
      const grass = shape === 'kelp' ? smooth(.09, .2, edge) * (1 - smooth(.3, .5, slope)) : shape === 'volcanic' ? .3 * smooth(.2, .35, edge) : smooth(.15, .28, edge) * (shape === 'wreck' ? .45 : .95);
      return [grass, rocky ? 1 - .9 * grass : 0, shape === 'mangrove' ? smooth(.02, .12, d) * .8 : 0, clamp(smooth(-.17, -.06, d))];
    });
    const { plants, put } = planter(height, rand), on = (from: number, to = 9) => (x: number, z: number) => { const d = inside(x, z); return d > from && d < to; };
    if (rocky) for (const p of scatter(box, 260, 3, () => .16, on(-.05, .07))) stone(ground, height, rand, p.x, p.z, rand.between(.05, .13), .9);
    else for (const p of scatter(box, 60, 3, () => .3, on(0, .08)).slice(0, 4)) stone(ground, height, rand, p.x, p.z, rand.between(.04, .08), .6);
    if (shape === 'reef' || shape === 'wreck') {
      const palms = scatter(box, 200, 9, () => .24, on(.16)).slice(0, shape === 'reef' ? 4 : 2);
      palms.forEach((p, k) => put(k % 2 ? 'palmA' : 'palmC', p.x, p.z, rand.between(.34, .46), GREENS.palm));
      scatter(box, 400, 10, () => .11, on(.16), palms.map((p) => ({ ...p, r: .05 }))).slice(0, 12).forEach((p) => put(shape === 'wreck' || rand() < .35 ? 'tuftA' : 'shrubA', p.x, p.z, rand.between(.08, .17), shape === 'wreck' ? GREENS.grass : GREENS.shrub));
    } else if (shape === 'mangrove') scatter(box, 400, 11, () => .17, on(-.01)).forEach((p) => put(rand() < .5 ? 'mangroveA' : 'mangroveB', p.x, p.z, rand.between(.24, .34), GREENS.mangrove, undefined, -.06));
    else if (shape === 'kelp') { scatter(box, 300, 12, () => .12, on(.14)).slice(0, 14).forEach((p, k) => put(k < 2 ? 'wispyLean' : k % 3 ? 'tuftA' : 'bloomA', p.x, p.z, k < 2 ? .3 : .09, k < 2 ? GREENS.cypress : k % 3 ? GREENS.straw : ['#F08A2C'], k < 2 ? .3 : undefined)); }
    else scatter(box, 200, 13, () => .2, on(.2)).slice(0, 4).forEach((p, k) => put(k % 2 ? 'bareA' : 'cactusA', p.x, p.z, .17, GREENS.scrub));
    return packIsland({ ground, built: {}, plants, fine: 80 }, `land${5 + i}`);
  }));
}
/** A bare sand cay with a few palms and shrubs, 1 across at its shore, and a stand of sea rocks: what breaks the surface between the islands (archipelago-sea.tsx). */
export function cays() {
  const rand = random(909), box = [-.85, -.85, .85, .85] as const, inside = (x: number, z: number) => .5 * (1 + .14 * Math.sin(Math.atan2(z, x) * 2 + 1) + .08 * Math.sin(Math.atan2(z, x) * 5)) - Math.hypot(x, z * 1.3);
  const height = (x: number, z: number) => { const d = inside(x, z); return d < 0 ? SEA + .02 + d * .4 : SEA + .02 + .07 * smooth(0, .22, d) + .02 * noise(x * 7, z * 7) * smooth(.1, .3, d); };
  const ground = terrain(box, .045, height, (x, _y, z): Rgba => { const d = inside(x, z); return [.85 * smooth(.2, .34, d + .08 * (fbm(x * 6, z * 6) - .5)), 0, 0, clamp(smooth(-.18, -.06, d))]; });
  const { plants, put } = planter(height, rand);
  for (const [x, z, s, t] of [[-.08, .02, .46, 3], [.1, .05, .38, .4], [.02, -.1, .42, 4.6]] as const) put('palmC', x, z, s, GREENS.palm, t);
  scatter(box, 300, 4, () => .1, (x, z) => inside(x, z) > .2).slice(0, 12).forEach((p, k) => put(k % 3 ? 'tuftA' : 'shrubA', p.x, p.z, k % 3 ? .08 : .15, k % 3 ? GREENS.grass : GREENS.shrub));
  const sand = packIsland({ ground, built: {}, plants, fine: 80 }, 'cay');
  const rocks = terrain([-.02, -.02, .02, .02], .04, () => SEA - .3, () => [0, 1, 0, 1]), low = () => SEA - .06;
  for (const [x, z, s, f] of [[0, 0, .5, 1.1], [.34, .16, .3, .9], [-.32, .2, .26, .7], [.1, -.34, .22, .7], [-.24, -.2, .16, .6]] as const) stone(rocks, low, rand, x, z, s, f, .1);
  return together(sand, packIsland({ ground: rocks, built: {}, plants: [], fine: 80 }, 'rocks'));
}
