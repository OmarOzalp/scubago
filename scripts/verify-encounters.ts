// Repeatable first taps in the real archipelago. Run with node --import tsx scripts/verify-encounters.ts.
import { ISLAND_PLACES, ISLANDS, islandOf, islandResidents, type IslandId } from '../src/lib/archipelago';
import { CATALOG_BY_ID } from '../src/lib/catalog';
import { buildDemoLog } from '../src/lib/demo-log';
import { deriveHome } from '../src/lib/home';
import { explorerFrameZ } from '../src/lib/explorer-view';
import { shapeFor } from '../src/lib/island-outline';
import { groupSizes, GROUP_BUDGET } from '../src/lib/marine-groups';
import { createMarineMotion } from '../src/lib/marine-motion';
import { startLineup, swimsInSchool } from '../src/lib/swimming';
import { flatSeabed } from '../src/test-support/flat-seabed';

const signatures = {
  'great-white-shark': 'great-white-breach', 'humpback-whale': 'humpback-breach', orca: 'orca-breach',
  'reef-manta': 'somersault', 'oceanic-manta': 'somersault',
  'bottlenose-dolphin': 'porpoise', 'common-dolphin': 'porpoise', 'spinner-dolphin': 'porpoise',
} as const;
const ids = Object.keys(ISLAND_PLACES) as IslandId[];
const islands = ids.map(id => ({ x: ISLAND_PLACES[id][0], z: ISLAND_PLACES[id][1], habitat: ISLANDS[id] }));
const { residents } = deriveHome(buildDemoLog('2026-12-15').sightings, CATALOG_BY_ID);
const trials = Number(process.env.TRIALS || 100);
for (const mode of ['solo', 'demo', 'deep']) {
  if (process.env.MODE && mode !== process.env.MODE) continue;
  for (const model of Object.keys(signatures) as (keyof typeof signatures)[]) {
    if (process.argv.length > 2 && !process.argv.includes(model)) continue;
    const id = islandOf(model), index = ids.indexOf(id), shape = shapeFor(ISLANDS[id]);
    const locals = islandResidents(residents, id);
    const others = startLineup(locals).shown.filter(s => s.species.id !== model).slice(0, 7);
    const counts: Record<string, number> = {};
    for (let j = 0; j < trials; j++) {
      const lane = mode === 'deep' ? 0 : j % 8, seed = (j + .5) / trials;
      const cast = [{ id: model as string, model, lane }, ...(mode === 'demo' ? others.map((s, i) => ({
        id: s.species.id, model: s.model, lane: i < lane ? i : i + 1,
      })) : [])];
      const sizes = groupSizes(cast, GROUP_BUDGET.full, seed);
      const motion = createMarineMotion(cast.map((s, i) => ({ ...s, speciesId: s.id, group: mode === 'demo' ? sizes[i] : 1 })), 4, {
        seed, shape, world: { islands, index }, focus: 0, frameZ: explorerFrameZ(4),
        school: mode === 'demo' && locals.some(r => swimsInSchool(r.species.id)),
        seabed: mode === 'deep' ? flatSeabed(4, shape) : undefined,
      });
      const when = mode === 'deep' ? 1 + j % 12 : 1 + (17 * j) % 60;
      for (let i = 0; i < 30 * when; i++) motion.step(1 / 30, true);
      let action = 'busy', started = false, launched = false, recovered = false, finished = false;
      let previousStage: string | undefined;
      motion.encounter(lane, value => { action = value; });
      for (let i = 0; i < 30 * 19; i++) {
        motion.step(1 / 30, true);
        const state = motion.inspect(lane)!;
        if (motion.framing(lane) && state.move?.id === signatures[model] && i <= 121) started = true;
        const stage = state.leap?.stage;
        if (started && action === signatures[model] && (stage === 'air' || Math.abs(motion.get(lane)!.pitch) > 2)) launched = true;
        // The first recovered arc counts even if a dolphin cannot make a second.
        if (launched && previousStage === 'reentry' && stage !== 'reentry') recovered = true;
        previousStage = stage;
        if (started && !state.move) { finished = recovered || (launched && action === 'somersault'); break; }
        if (!started && i > 122) break;
      }
      const outcome = finished ? 'completed' : started ? 'aborted' : action;
      counts[outcome] = (counts[outcome] ?? 0) + 1;
    }
    console.log(mode, model, JSON.stringify(counts));
  }
}
