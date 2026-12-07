import { expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { Text } from 'react-native';
import { create } from 'react-test-renderer';

import { homeColumns } from '@/components/home/home-layout';
import { Breakpoints, PageLayout } from '@/constants/theme';
import { breakpointFor, layoutFor, responsive, useBreakpoint } from '@/hooks/use-layout';

jest.mock('@/global.css', () => ({}));

test('the breakpoints: compact under 744, medium to 1179, wide from 1180', () => {
  expect(breakpointFor(320)).toBe('compact');
  expect(breakpointFor(393)).toBe('compact');
  expect(breakpointFor(Breakpoints.medium - 1)).toBe('compact');
  expect(breakpointFor(Breakpoints.medium)).toBe('medium');
  expect(breakpointFor(1024)).toBe('medium');
  expect(breakpointFor(Breakpoints.wide - 1)).toBe('medium');
  expect(breakpointFor(Breakpoints.wide)).toBe('wide');
  expect(breakpointFor(1920)).toBe('wide');
});

test('a layout per breakpoint: a phone keeps its 720 column and 16 gutter; a website gets 1200 and 24 or 32', () => {
  expect(layoutFor('compact')).toEqual({ breakpoint: 'compact', desktop: false, wide: false, gutter: 16, maxWidth: 720 });
  expect(layoutFor('medium')).toEqual({ breakpoint: 'medium', desktop: true, wide: false, gutter: 24, maxWidth: PageLayout.medium.maxWidth });
  expect(layoutFor('wide')).toEqual({ breakpoint: 'wide', desktop: true, wide: true, gutter: 32, maxWidth: 1200 });
});

test('a responsive value falls back: wide to medium to compact', () => {
  expect(responsive('wide', { compact: 3, medium: 5, wide: 7 })).toBe(7);
  expect(responsive('wide', { compact: 3, medium: 5 })).toBe(5);
  expect(responsive('wide', { compact: 3 })).toBe(3);
  expect(responsive('medium', { compact: 3, wide: 7 })).toBe(3);
  expect(responsive('compact', { compact: 3, medium: 5, wide: 7 })).toBe(3);
});

test('a phone is always compact, however wide its window', async () => {
  // The test renderer is iOS: an iPad's window is still the phone layout (the website's is for the web only).
  const { Dimensions } = require('react-native');
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 1366, height: 1024, scale: 2, fontScale: 1 });
  function Probe() {
    return <Text>{useBreakpoint()}</Text>;
  }
  let root: ReturnType<typeof create> | undefined;
  await act(async () => {
    root = create(<Probe />);
  });
  expect(root!.root.findByType(Text).props.children).toBe('compact');
  await act(async () => root!.unmount());
});

test('Home on a website: the island fits the window, with a side column beside it when there is room', () => {
  // A laptop: the island is as tall as the window allows, the column beside it.
  const laptop = homeColumns(1200, 900);
  expect(laptop.beside).toBe(true);
  expect(laptop.hero).toBeGreaterThanOrEqual(480);
  expect(laptop.hero + 32 + laptop.side).toBeLessThanOrEqual(1200);
  expect(laptop.side).toBeLessThanOrEqual(420);
  // A big screen: the island never takes the column's room.
  const big = homeColumns(1200, 1080);
  expect(big.beside).toBe(true);
  expect(big.side).toBeGreaterThanOrEqual(360);
  // A tablet held upright: no room beside, so the column goes under an island as wide as the page.
  const tablet = homeColumns(786, 1112);
  expect(tablet).toEqual({ hero: 786, side: 786, beside: false });
});
