import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { StyleSheet } from 'react-native';
import { create } from 'react-test-renderer';
import { router } from 'expo-router';
import { TabBar as JournalTabBar } from '@/components/ui/tab-bar';
import { Colors } from '@/constants/theme';

jest.mock('@/global.css', () => ({}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

let root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; router.push.mockClear(); });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });

const TITLES = { index: 'Home', map: 'Sites', logbook: 'Logbook', 'field-guide': 'Field guide', explore: 'Explore your ocean' };
const routes = Object.keys(TITLES).map((name) => ({ key: name, name }));
const render = async (index = 0) => {
  const props = {
    state: { index, routes },
    descriptors: Object.fromEntries(routes.map((r) => [r.key, { options: { title: TITLES[r.name] } }])),
    emitter: { emit: () => ({ defaultPrevented: false }) },
    navigateToTab: jest.fn(),
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
  };
  await act(async () => { root = create(<JournalTabBar {...props} />); });
  return props;
};
const labels = () => root.root.findAll((n) => n.type === 'Text' && typeof n.props.children === 'string').map((n) => n.props.children);
const style = (text) => Object.assign({}, ...[root.root.findAll((n) => n.type === 'Text' && n.props.children === text)[0].props.style].flat());

test('the tabs read Home, Sites, Log a dive, Logbook, Field guide, and the explorer has no button', async () => {
  await render();
  expect(labels()).toEqual(['Home', 'Sites', 'Log a dive', 'Logbook', 'Field guide']);
});

test('Log a dive is a button that opens the log, not a tab: only the open section has the heavier line and is read as selected', async () => {
  await render(0);
  const log = root.root.findAll((n) => n.props.accessibilityLabel === 'Log a dive' && typeof n.props.onPress === 'function')[0];
  expect(log.props.accessibilityRole).toBe('button');
  await act(async () => log.props.onPress());
  expect(router.push).toHaveBeenCalledWith('/log/new');
  expect(style('Home').color).toBe(Colors.light.text);
  expect(style('Sites').color).toBe(Colors.light.textSecondary);
  const tabs = root.root.findAll((n) => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function');
  expect(tabs.filter((n) => n.props['aria-selected']).map((n) => n.props.accessibilityLabel)).toEqual(['Home']);
  // The open section's line: 2 high, over one tab only.
  const lines = root.root.findAll((n) => typeof n.type === 'string' && n.props.style && StyleSheet.flatten(n.props.style).height === 2);
  expect(lines).toHaveLength(1);
  // Every label is 14 (footnoteStrong).
  for (const t of ['Home', 'Sites', 'Log a dive', 'Logbook', 'Field guide']) expect(style(t).fontSize).toBe(14);
});

test('no bar over the explorer', async () => {
  await render(4);
  expect(root.toJSON()).toBeNull();
});
