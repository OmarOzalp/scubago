import type { HomeScene } from '../home-start';
import { isMarineModel, loadMarineModel } from './marine-loader';
import { loadSeabedBake, loneIsland } from './seabed-assets';
import { heroFirst } from './use-marine-models';

/**
 * At launch, what Home will show loads while the app starts, from what it showed last (home-start.ts): the seabed of
 * its island at its level (Home's island at the first level on a first launch) and each of its animals' models, on
 * its own and all at once, the biggest first (as the scene itself asks for them), so each animal can join the scene
 * as soon as its model is in (with its lighter triangles for the card: marine-loader.ts).
 */
export function preloadHomeScene(last: HomeScene | null) {
  void loadSeabedBake(last?.level ?? 1, loneIsland(last?.habitat ?? 'island'));
  for (const model of heroFirst((last?.models ?? []).filter(isMarineModel))) loadMarineModel(model, true).catch(() => undefined);
}
