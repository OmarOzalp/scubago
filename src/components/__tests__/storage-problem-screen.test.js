/**
 * The cover shown when the log can't be opened. On the web, "Try again" reloads the page: once the
 * browser has refused storage, expo-sqlite's worker can't recover in the same page.
 */
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { Platform } from 'react-native';
import { create } from 'react-test-renderer';

import { StorageProblem } from '@/components/storage-problem';

jest.mock('@/global.css', () => ({}));
const mockState = { storageProblem: null, init: jest.fn(async () => undefined) };
jest.mock('@/lib/store', () => ({ useAppStore: (select) => select(mockState) }));

let root;
let reload;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockState.init.mockClear();
  reload = jest.fn();
  jest.replaceProperty(global, 'window', { ...global.window, location: { reload } });
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
  jest.restoreAllMocks();
});

async function render(problem) {
  mockState.storageProblem = problem;
  await act(async () => {
    root = create(<StorageProblem />);
  });
}
const texts = () => root.root.findAll((n) => typeof n.children?.[0] === 'string').map((n) => n.children.join(''));
const tryAgain = () => root.root.findAll((n) => n.props.title === 'Try again' && typeof n.props.onPress === 'function')[0];

test('on the web, a refused log says to reload or try another browser, and "Try again" reloads the page', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  await render('The operation failed for an unknown transient reason');
  // In development the browser's own words come along, for whoever is debugging.
  expect(texts()).toContain('This browser didn’t let ScubaGo open your log here (The operation failed for an unknown transient reason). Reload the page, or try another browser.');
  await act(async () => tryAgain().props.onPress());
  expect(reload).toHaveBeenCalledTimes(1);
  expect(mockState.init).not.toHaveBeenCalled();
});

test('on the web, while an old-version tab holds the log, it asks to close other tabs, and "Try again" reloads', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  await render('busy');
  expect(texts()).toContain('ScubaGo has been updated');
  expect(texts()).toContain('Close your other ScubaGo tabs so this one can bring your log across, then try again.');
  await act(async () => tryAgain().props.onPress());
  expect(reload).toHaveBeenCalledTimes(1);
});

test('in the app, "Try again" opens the log again in place', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  await render('disk I/O error');
  expect(texts().join(' ')).not.toMatch(/Private Browsing/);
  await act(async () => tryAgain().props.onPress());
  expect(mockState.init).toHaveBeenCalledTimes(1);
  expect(reload).not.toHaveBeenCalled();
});
