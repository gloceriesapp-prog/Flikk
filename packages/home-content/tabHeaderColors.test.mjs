import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readTabHeaderColours, writeTabHeaderColoursToCopy } from './tabHeaderColors.js';

test('saves one or several colours per category and clears removed ones', () => {
  const copy = writeTabHeaderColoursToCopy({ keep: 'x', 'home.tabHeader.old': '#000000' }, { all: ['#0e3c02'], a1: ['#7B1F3A', '#3A0D1C'], b2: [] });
  assert.deepEqual(copy, { keep: 'x', 'home.tabHeader.all': '#0E3C02', 'home.tabHeader.a1': '#7B1F3A,#3A0D1C' });
  assert.deepEqual(readTabHeaderColours(copy, 'a1'), ['#7B1F3A', '#3A0D1C']);
  assert.equal(readTabHeaderColours(copy, 'b2'), null);
  assert.equal(readTabHeaderColours({ 'home.tabHeader.all': 'red' }, 'all'), null);
});

test('refuses bad colours and mixes the header text cannot read on', () => {
  assert.throws(() => writeTabHeaderColoursToCopy({}, { all: ['blue'] }));
  assert.throws(() => writeTabHeaderColoursToCopy({}, { all: ['#FFFFFF', '#000000'] }), /readable/);
});
