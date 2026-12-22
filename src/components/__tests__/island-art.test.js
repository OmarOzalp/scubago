import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import { IslandArt } from '@/components/home/island-art';
import { ISLANDS } from '@/lib/archipelago';
import { HABITATS } from '@/lib/home';

// The islands' pictures (docs/rewards.md, "Islands"): one for each island, for wherever its live scene is not drawn.
jest.mock('expo-image', () => ({ Image: (props) => require('react').createElement('picture', props) }));

let root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
});
const pictureOf = async (habitat) => {
  await act(async () => { root = create(<IslandArt habitat={habitat} />); });
  const { source, contentFit } = root.root.findByType('picture').props;
  await act(async () => root.unmount());
  root = null;
  expect(contentFit).toBe('cover');
  return source;
};

test('each of the five islands has a picture of its own', async () => {
  const pictures = [];
  for (const habitat of Object.values(ISLANDS)) pictures.push(await pictureOf(habitat));
  expect(pictures).toHaveLength(5);
  expect(pictures.every(Boolean)).toBe(true);
  // (the asset's own name in Jest, its number in the app)
  expect(new Set(pictures.map((p) => JSON.stringify(p))).size).toBe(5);
});

test("the shores Home has known before, and one it does not know, are the Coral Reef's", async () => {
  const reef = await pictureOf('island');
  for (const { id } of HABITATS) expect(await pictureOf(id)).toBeTruthy();
  for (const habitat of ['lagoon', 'cove', 'nowhere']) expect(await pictureOf(habitat)).toEqual(reef);
});
