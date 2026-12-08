/**
 * Sweep the swimming for clipping, the long way: every model, in scenes of eight (groups at their largest, the
 * tuna school with the first), on every island at every level, for minutes at a time, and report how many samples
 * had some part of a body below the seabed or inside the island, per island and level and per species. The jest
 * test (src/lib/__tests__/swim-depth.test.ts) runs the same measure coarsely; this is the exhaustive one.
 *
 *   npm run verify:swim -- [--seconds 120] [--islands reef,kelp] [--levels 1,6] [--seeds 2] [--every .5] [--one-by-one] [--cadence 30] [--json out.json]
 *
 * The swimming steps at the rate the picture is drawn (quality-governor.ts `swimCadence`): 60 times a second under a finger and on a canvas
 * drawn at every refresh, 30 at rest on a paced canvas, and 20 on an island off focus on a phone short of JavaScript time. Each must clip
 * nothing: run the sweep at all three, `--cadence 60` (the default), 30 and 20 (or SWIM_CADENCE=30, SWIM_CADENCE=20).
 *
 * Besides clipping it reports where the animals swim (height over the drawn seabed and depth under the calm surface, by how they live
 * in the water: bottom, reef, open, the school's tuna), how many samples had a body too big for the water it was in ("stranded": more
 * of its back out of the water than is natural), and how many were outside what the camera shows ("unseen"), both after the first few seconds, while the animals swim out from where they start.
 * Exits 1 if anything clipped. Run with tsx (it resolves the app's path aliases); a full sweep takes several minutes,
 * so split it by island or level to use more than one core.
 *
 * `--scene explorer` (or SWIM_SCENE=explorer) sweeps the explorer's swimming instead of Home's card: each island among the archipelago's
 * other four, over their bank and open sea's floor, with the explorer's own frame (explorerFrameZ), its camera centred on the island and
 * what a phone's screen (390 x 844) shows of it as it opens there (the view arrivals and "unseen" are judged against). The other islands'
 * land and the bank's cays and rocks count as land: no body may swim over them. Run it at all three cadences too.
 */
import { writeFileSync } from 'node:fs';
import { archipelago, clearFailures, surveyScene, swimScenes } from '../src/test-support/swim-clearance.ts';
import { explorerFrameZ, islandShown, islandView, shownWater } from '../src/lib/explorer-view.ts';

const ISLANDS = ['reef', 'kelp', 'volcanic', 'mangrove', 'wreck'];
const args = new Map();
for (let i = 2; i < process.argv.length; i++) {
  const name = process.argv[i];
  if (name.startsWith('--')) args.set(name.slice(2), process.argv[i + 1]?.startsWith('--') || i + 1 >= process.argv.length ? 'true' : process.argv[++i]);
}
const seconds = Number(args.get('seconds') ?? 120), every = Number(args.get('every') ?? .5), seeds = Number(args.get('seeds') ?? 1);
// (the simulation's steps a second: swim-clearance.ts hands SWIM_CADENCE to every motion it makes)
const CADENCES = [60, 30, 20];
const cadence = Number(args.get('cadence') ?? process.env.SWIM_CADENCE ?? 60);
if (!CADENCES.includes(cadence)) throw new Error(`unknown cadence ${cadence} (${CADENCES.join(', ')} steps a second)`);
process.env.SWIM_CADENCE = String(cadence);
// --one-by-one: nobody on the island to start with, each species joining in its own turn (as the scene's steps bring them in), not all at once.
const oneByOne = args.get('one-by-one') === 'true';
const islands = (args.get('islands') ?? ISLANDS.join(',')).split(',');
const levels = (args.get('levels') ?? '1,2,3,4,5,6').split(',').map(Number);
for (const island of islands) if (!ISLANDS.includes(island)) throw new Error(`unknown island ${island} (${ISLANDS.join(', ')})`);
const SCENES = ['home', 'explorer'];
const sceneKind = args.get('scene') ?? process.env.SWIM_SCENE ?? 'home';
if (!SCENES.includes(sceneKind)) throw new Error(`unknown scene ${sceneKind} (${SCENES.join(', ')})`);
/** The explorer's options for an island at a level: among the others, its own frame, centred, and what a phone's screen shows as it opens there. */
function explorerScene(shape, level) {
  const among = archipelago(shape), place = among.islands[among.index];
  const phone = { width: 390, height: 844, level, islands: among.islands.map((island) => [island.x, island.z]) };
  const water = shownWater(phone, islandView(phone, place.x, place.z)), seen = { x: 0, top: 0, bottom: 0, cx: 0 };
  return { explorer: true, frameZ: explorerFrameZ(level), focus: 0, view: (y) => islandShown(water, place.x, place.z, y, seen) };
}

const f = (n) => n.toFixed(2), pct = (n, of) => `${(100 * n / of).toFixed(0)}%`;

const result = {};
let clips = 0, onLand = 0, failures = [];
const started = performance.now();
console.log(`swimming at ${cadence} steps a second${cadence === 60 ? '' : ' (SWIM_CADENCE)'}${sceneKind === 'explorer' ? ', in the explorer (among the other islands, its own frame and view; their land and the bank\'s cays and rocks count as land)' : ''}`);
for (const shape of islands) {
  for (const level of levels) {
    const key = `${shape}:${level}`, merged = (result[key] = {});
    const t0 = performance.now();
    for (let seed = 0; seed < seeds; seed++) {
      swimScenes().forEach((scene, c) => {
        const surveys = surveyScene({ shape, level, models: scene.models, species: scene.species, seed: c + 8 * seed, school: c === 0, oneByOne, ...(sceneKind === 'explorer' ? explorerScene(shape, level) : {}) }, seconds, every);
        failures.push(...clearFailures(surveys, `${key} seed ${seed}`));
        // (one scene per model, so a second seed's scene of the same models adds to the first's)
        for (const [name, s] of Object.entries(surveys)) {
          const was = merged[name];
          merged[name] = was
            ? { ...s, samples: was.samples + s.samples, clipped: was.clipped + s.clipped, clippedSeen: was.clippedSeen + s.clippedSeen, onLand: was.onLand + s.onLand, grazed: was.grazed + s.grazed, settled: was.settled + s.settled, stranded: was.stranded + s.stranded, unseen: was.unseen + s.unseen,
              worst: Math.max(was.worst, s.worst), leastRoom: Math.min(was.leastRoom, s.leastRoom), jump: Math.max(was.jump, s.jump), tilt: Math.max(was.tilt, s.tilt), where: was.where ?? s.where }
            : s;
        }
      });
    }
    const rows = Object.entries(merged);
    const sum = (pick) => rows.reduce((n, [, s]) => n + pick(s), 0);
    clips += sum((s) => s.clipped); onLand += sum((s) => s.onLand);
    console.log(`${key.padEnd(10)} ${String(sum((s) => s.samples)).padStart(7)} samples  ${String(sum((s) => s.clipped)).padStart(4)} clipped  ${String(sum((s) => s.onLand)).padStart(4)} on land  ${String(sum((s) => s.grazed)).padStart(4)} grazing  ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    for (const [name, s] of rows.filter(([, s]) => s.clipped || s.onLand || s.grazed).sort((a, b) => b[1].clipped - a[1].clipped)) {
      console.log(`    ${name.padEnd(22)} clipped ${s.clipped}/${s.samples} (worst ${f(s.worst)}), on land ${s.onLand}, grazing ${s.grazed}${s.where ? `  e.g. ${s.where}` : ''}`);
    }
    // The animals that are often out of the water's depth or out of the camera's view (the biggest, at the Coral Reef: shelf-water.ts).
    for (const [name, s] of rows.filter(([, s]) => s.stranded > .05 * s.settled || s.unseen > .05 * s.settled).sort((a, b) => b[1].unseen - a[1].unseen)) {
      console.log(`    ${name.padEnd(22)} ${pct(s.unseen, s.settled)} out of view, ${pct(s.stranded, s.settled)} in water too shallow for its body`);
    }
    // Where the animals swim: the middle of the body above the drawn seabed ("above"), and below the calm surface ("below"), at the 10th, 50th and 90th percentile.
    const bands = {};
    for (const [name, s] of rows) {
      const band = (bands[s.kind] ??= { n: 0, above: [0, 0, 0], below: [0, 0, 0] });
      band.n += s.samples;
      for (let i = 0; i < 3; i++) { band.above[i] += s.above[i] * s.samples; band.below[i] += s.below[i] * s.samples; }
    }
    console.log(`    swims (10/50/90th percentile) ${Object.entries(bands).map(([band, b]) => `${band}: ${b.above.map((v) => f(v / b.n)).join('/')} above the seabed, ${b.below.map((v) => f(v / b.n)).join('/')} below the surface`).join('  |  ')}`);
  }
}
console.log(`\n${clips} samples clipped, ${onLand} on land, over ${islands.length} island(s) and ${levels.length} level(s) at ${cadence} steps a second${sceneKind === 'explorer' ? ' in the explorer' : ''} in ${((performance.now() - started) / 1000).toFixed(0)} s`);
if (args.has('json')) writeFileSync(args.get('json'), JSON.stringify(result, null, 1));
if (failures.length) {
  console.log(`\n${failures.length} problem(s):\n${failures.slice(0, 40).join('\n')}${failures.length > 40 ? `\n... and ${failures.length - 40} more` : ''}`);
  process.exit(1);
}
