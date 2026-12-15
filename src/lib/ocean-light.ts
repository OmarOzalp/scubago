/** Local time is an optional approximation, independent of location and network access. */
export const OCEAN_LIGHTS = ['day', 'sunset', 'night'] as const;
export type OceanLight = typeof OCEAN_LIGHTS[number];
export type LightChoice = OceanLight | 'local';
export const localLight = (hour: number): OceanLight =>
  hour < 6 || hour >= 20 ? 'night' : hour >= 17 ? 'sunset' : 'day';
