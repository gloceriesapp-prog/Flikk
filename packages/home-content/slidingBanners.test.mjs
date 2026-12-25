import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSlidingBanners, writeSlidingBannersToCopy } from './slidingBanners.js';

const card = { title: 'Hello', targetType: 'search' };

test('saves rows in order and replaces removed ones', () => {
  const first = writeSlidingBannersToCopy({ keep: 'x' }, [
    { id: 'b', enabled: true, screen: 'all', placement: 'category-cards', cards: [card] },
    { id: 'a', enabled: false, cards: [] },
  ]).copy;
  assert.deepEqual(readSlidingBanners(first).map((row) => row.id), ['b', 'a']);
  const second = writeSlidingBannersToCopy(first, [{ id: 'a', enabled: true, cards: [card] }]).copy;
  assert.equal(second.keep, 'x');
  assert.deepEqual(readSlidingBanners(second).map((row) => row.id), ['a']);
});

test('refuses empty cards, empty live rows and cards with nowhere to go', () => {
  assert.throws(() => writeSlidingBannersToCopy({}, [{ id: 'a', enabled: true, cards: [] }]), /add a card/);
  assert.throws(() => writeSlidingBannersToCopy({}, [{ id: 'a', cards: [{ title: '' }] }]), /title or a picture/);
  assert.throws(() => writeSlidingBannersToCopy({}, [{ id: 'a', cards: [{ title: 'x', targetType: 'category' }] }]), /where/);
  assert.deepEqual(readSlidingBanners({ 'home.slidingBanners.bad': 'not json' }), []);
});

test('keeps the slide speed within range, and 0 switches it off', () => {
  const { rows } = writeSlidingBannersToCopy({}, [{ id: 'a', seconds: 0, cards: [] }, { id: 'b', seconds: 99, cards: [] }, { id: 'c', cards: [] }]);
  assert.deepEqual(rows.map((row) => row.seconds), [0, 10, 3]);
});
