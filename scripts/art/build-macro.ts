/**
 * Draw the reef's small creatures (src/lib/macro-life.ts): each design of scripts/art/species to assets/models/macro/<species id>.glb, as build-species.ts does the
 * swimming animals. They are too small to need a rig of their own kind: each has the few bones its design names, moved by src/lib/macro-moves.ts.
 *
 *   npx tsx scripts/art/build-macro.ts [--only=giant-clam,...]
 *   node scripts/art/slim-marine.mjs --dir=macro [--only=...]
 *   npm run build:marine                                    (packs them for the app, with the rest)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { assemble, exportGlb } from './species/export';
import type { MacroDesign } from './species/macro-kit';
import { buildPygmySeahorse } from './species/pygmy-seahorse';
import { buildOrnateGhostPipefish } from './species/ornate-ghost-pipefish';
import { buildAnnaChromodoris } from './species/anna-chromodoris';
import { buildPikachuNudibranch } from './species/pikachu-nudibranch';
import { buildVaricoseWartSlug } from './species/varicose-wart-slug';
import { buildSpanishDancer } from './species/spanish-dancer';
import { buildHarlequinShrimp } from './species/harlequin-shrimp';
import { buildPeacockMantisShrimp } from './species/peacock-mantis-shrimp';
import { buildBandedCoralShrimp } from './species/banded-coral-shrimp';
import { buildHairySquatLobster } from './species/hairy-squat-lobster';
import { buildCaribbeanSpinyLobster } from './species/caribbean-spiny-lobster';
import { buildChristmasTreeWorm } from './species/christmas-tree-worm';
import { buildGiantClam } from './species/giant-clam';

const OUT = 'assets/models/macro/', SKINS = 'node_modules/.cache/marine-skins/';

const DESIGNS: Record<string, () => MacroDesign> = {
  'pygmy-seahorse': buildPygmySeahorse,
  'ornate-ghost-pipefish': buildOrnateGhostPipefish,
  'anna-chromodoris': buildAnnaChromodoris,
  'pikachu-nudibranch': buildPikachuNudibranch,
  'varicose-wart-slug': buildVaricoseWartSlug,
  'spanish-dancer': buildSpanishDancer,
  'harlequin-shrimp': buildHarlequinShrimp,
  'peacock-mantis-shrimp': buildPeacockMantisShrimp,
  'banded-coral-shrimp': buildBandedCoralShrimp,
  'hairy-squat-lobster': buildHairySquatLobster,
  'caribbean-spiny-lobster': buildCaribbeanSpinyLobster,
  'christmas-tree-worm': buildChristmasTreeWorm,
  'giant-clam': buildGiantClam,
};

async function main() {
  const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7).split(',');
  for (const dir of [OUT, SKINS]) mkdirSync(dir, { recursive: true });
  for (const [name, build] of Object.entries(DESIGNS)) {
    if (only && !only.includes(name)) continue;
    const { mesh, bones } = build(), { info, bytes: skin } = mesh.finish().sheet.finish();
    writeFileSync(`${SKINS}${name}.json`, JSON.stringify(info));
    writeFileSync(`${SKINS}${name}.skin`, skin);
    const { group } = assemble(name, mesh, bones, bones.map((b) => b.name)), glb = await exportGlb(group);
    writeFileSync(`${OUT}${name}.glb`, Buffer.from(glb));
    console.log(`${name}: ${mesh.vertexCount} vertices, ${mesh.triangleCount} triangles, ${bones.length} bones, skin ${info.width}x${info.height} ${skin.length} bytes`);
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
