import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readTabHeaderSky, writeTabHeaderSkyToCopy, readTabHeaderText, writeTabHeaderTextToCopy, readTabHeaderColours, toHex, writeTabHeaderColoursToCopy } from './tabHeaderColors.js';

test('saves one or several colours per category and clears removed ones', () => {
  const copy = writeTabHeaderColoursToCopy({ keep: 'x', 'home.tabHeader.old': '#000000' }, { all: ['#0e3c02'], a1: ['#7B1F3A', '#5A1630', '#3A0D1C'], b2: [] });
  assert.deepEqual(copy, { keep: 'x', 'home.tabHeader.all': '#0E3C02', 'home.tabHeader.a1': '#7B1F3A,#5A1630,#3A0D1C' });
  assert.deepEqual(readTabHeaderColours(copy, 'a1'), ['#7B1F3A', '#5A1630', '#3A0D1C']);
  assert.equal(readTabHeaderColours(copy, 'b2'), null);
  assert.equal(readTabHeaderColours({ 'home.tabHeader.all': 'red' }, 'all'), null);
});

test('refuses bad colours and mixes the header text cannot read on', () => {
  assert.throws(() => writeTabHeaderColoursToCopy({}, { all: ['blue'] }));
  assert.throws(() => writeTabHeaderColoursToCopy({}, { all: ['#FFFFFF', '#000000', '#000000'] }), /readable/);
  assert.throws(() => writeTabHeaderColoursToCopy({}, { all: ['#111111', '#222222'] }), /one colour or three/);
});

test('reads typed colour codes', () => {
  assert.equal(toHex('e82626'), '#E82626');
  assert.equal(toHex(' #e22 '), '#EE2222');
  for (const bad of ['', '#E8262', 'red', '#GGGGGG']) assert.equal(toHex(bad), '');
});

test('header text is black unless admin chose otherwise', () => {
  const copy = writeTabHeaderTextToCopy({ keep: 'x', 'home.tabHeaderText.old': 'white' }, { all: 'black', a1: 'white' });
  assert.deepEqual(copy, { keep: 'x', 'home.tabHeaderText.a1': 'white' });
  assert.equal(readTabHeaderText(copy, 'all'), 'black');
  assert.equal(readTabHeaderText(copy, 'a1'), 'white');
  assert.throws(() => writeTabHeaderTextToCopy({}, { all: 'red' }));
});

test('the sky effect is off unless admin picked one', () => {
  const copy = writeTabHeaderSkyToCopy({ keep: 'x', 'home.tabHeaderSky.old': 'day' }, { all: 'night', a1: 'none' });
  assert.deepEqual(copy, { keep: 'x', 'home.tabHeaderSky.all': 'night' });
  assert.equal(readTabHeaderSky(copy, 'all'), 'night');
  assert.equal(readTabHeaderSky(copy, 'a1'), null);
  assert.throws(() => writeTabHeaderSkyToCopy({}, { all: 'rain' }));
});
