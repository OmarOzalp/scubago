import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { StyleSheet } from 'react-native';
import { create } from 'react-test-renderer';

import { ThemedText } from '@/components/themed-text';
import { TitleText } from '@/components/ui/figures';
import { Type, TypeScale } from '@/constants/theme';

jest.mock('@/global.css', () => ({}));

let root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });
const render = async (node) => { await act(async () => { root = create(node); }); };
const flat = (n) => (typeof n === 'string' ? n : n.children.map(flat).join(''));
const lines = () => root.root.findAll((n) => n.type === 'Text');
/** The parts of the line set in Alegreya. */
const figures = () => lines().filter((n) => StyleSheet.flatten(n.props.style).fontFamily === Type.numeral).map(flat);

test('a title sets its figures in Alegreya, whole numbers at a time, and still reads as one line', async () => {
  await render(<TitleText style={TypeScale.display}>56 of 1,140 species</TitleText>);
  expect(figures()).toEqual(['56', '1,140']);
  expect(flat(lines()[0])).toBe('56 of 1,140 species');
});

test('a title with no figure is one plain string', async () => {
  await render(<TitleText style={TypeScale.display}>Your island</TitleText>);
  expect(lines()).toHaveLength(1);
  expect(lines()[0].props.children).toBe('Your island');
});

test('ThemedText does the same for its Fell styles only', async () => {
  await render(<ThemedText type="title">Dive 51</ThemedText>);
  expect(figures()).toEqual(['51']);
  await act(async () => root.update(<ThemedText type="body">Dive 51</ThemedText>));
  expect(figures()).toEqual([]);
});
