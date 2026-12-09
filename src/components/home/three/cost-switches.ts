/**
 * Switches for measuring what a scene's frame costs (docs/island-performance.md, "Cost of the full cast"): open the web app with
 * `?cost=animals,shadows` (a comma-separated list of the names below) and each named contributor is left out for that visit, so a /perf run
 * with and without it shows its share. Read once, as this module loads; each switch is applied where its part is made (when a mesh or a
 * material is built), never looked up in a frame. Only in a development build or one made with EXPO_PUBLIC_COST_SWITCHES=1 (a measuring build:
 * restart Metro with --clear, or set it for the export); a release build, a native build and any address without `cost` have none of them on.
 *
 * - `animals`: the open-water animals are not drawn (their swimming goes on).
 * - `shadows`: their shadows on the sand are not drawn.
 * - `opaque`: they are drawn in the opaque pass, not blended (their deep passes, fades and emerging then show no transparency).
 * - `rim`, `unveil`, `grade`: their shader leaves out the silhouette's rim, the unveil under the surface layer, or the model's grade.
 * - `refraction`: their CPU refraction (the waves' slope and the surface over each one, worked out before each draw) is not worked out.
 * - `wave`: their vertices are measured from the calm surface, without the waves' height at each vertex.
 * - `skin`: they are drawn in their bind pose, not skinned (their rigs still run).
 * - `fish`, `wind`, `anemones`, `splashes`: the ambient reef fish, the coasts' wind, the anemones, and the breath rings and leap splashes.
 */
export type CostSwitch = 'animals' | 'shadows' | 'opaque' | 'rim' | 'unveil' | 'grade' | 'refraction' | 'wave' | 'skin' | 'fish' | 'wind' | 'anemones' | 'splashes';

function read(): ReadonlySet<string> {
  // (inlined at build time: a release build reads no address at all)
  if (process.env.EXPO_PUBLIC_COST_SWITCHES !== '1' && !(typeof __DEV__ !== 'undefined' && __DEV__)) return new Set();
  try {
    const search = typeof window !== 'undefined' && typeof window.location?.search === 'string' ? window.location.search : '';
    const named = search ? new URLSearchParams(search).get('cost') : null;
    return new Set(named ? named.split(',').map((name) => name.trim()).filter(Boolean) : []);
  } catch {
    return new Set();
  }
}
const OFF = read();

/** Whether this contributor is switched off for the visit (see above). */
export const costOff = (name: CostSwitch) => OFF.has(name);
/** Whether any switch is on: a material that changes with them names its program by them (`costKey`), so a switched build never reuses a plain one. */
export const costKey = () => (OFF.size ? `-cost-${[...OFF].sort().join('.')}` : '');
