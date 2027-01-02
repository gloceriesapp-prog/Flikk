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

test('tall rows are kept under their own key, so older apps ignore them', () => {
  const tall = { id: 't', layout: 'tall', enabled: true, screen: 'meat', cards: [{ bgImageUrl: 'https://x.test/bg.webp', targetType: 'search' }] };
  const { copy } = writeSlidingBannersToCopy({}, [tall, { id: 'w', enabled: true, cards: [card] }]);
  assert.deepEqual(Object.keys(copy).sort(), ['home.cardRows.t', 'home.slidingBanners.w']);
  assert.deepEqual(readSlidingBanners(copy).map((row) => [row.id, row.layout]), [['t', 'tall'], ['w', 'wide']]);
  assert.equal(readSlidingBanners(copy)[0].cards[0].bgImageUrl, 'https://x.test/bg.webp');
  assert.deepEqual(Object.keys(writeSlidingBannersToCopy(copy, []).copy), []);
  assert.throws(() => writeSlidingBannersToCopy({}, [{ ...tall, cards: [{ title: 'x', bgImageUrl: 'http://x', targetType: 'search' }] }]), /https/);
});

test('card rows have their own limits and can open the Meat pages', () => {
  const tall = (id, cards) => ({ id, layout: 'tall', enabled: true, screen: id, cards });
  const fish = { title: 'Fish', targetType: 'meat_group', targetId: 'fish' };
  const wide = Array.from({ length: 8 }, (_, i) => ({ id: `w${i}`, cards: [card] }));
  const { rows } = writeSlidingBannersToCopy({}, [...wide, tall('meat', Array(12).fill(fish))]);
  assert.equal(rows.at(-1).cards.length, 12);
  assert.equal(rows.at(-1).cards[0].targetId, 'fish');
  assert.throws(() => writeSlidingBannersToCopy({}, [tall('meat', Array(13).fill(fish))]), /up to 12/);
  assert.throws(() => writeSlidingBannersToCopy({}, [tall('meat', [{ ...fish, targetId: 'goat' }])]), /where/);
});

test('a framed tall row keeps its two border colours; other rows never get a frame', () => {
  const card = { title: 'Fruits', targetType: 'search' };
  const { rows, copy } = writeSlidingBannersToCopy({}, [
    { id: 'story-cards', layout: 'tall', enabled: true, frame: true, frameFrom: '#112233', frameTo: 'red', cards: [card] },
    { id: 'wide-1', enabled: true, frame: true, cards: [card] },
  ]);
  assert.equal(rows[0].frame, true);
  assert.equal(rows[0].frameFrom, '#112233');
  assert.equal(rows[0].frameTo, '#1F7A3A');
  assert.equal(rows[1].frame, undefined);
  assert.equal(readSlidingBanners(copy).find((row) => row.id === 'story-cards').frameFrom, '#112233');
});

test('a tall row can take the spotlight look, which never has a frame', () => {
  const card = { title: 'Fruits', targetType: 'search' };
  const { rows } = writeSlidingBannersToCopy({}, [
    { id: 'a', layout: 'tall', enabled: true, look: 'spotlight', frame: true, cards: [card] },
    { id: 'b', enabled: true, look: 'spotlight', cards: [card] },
  ]);
  assert.equal(rows[0].look, 'spotlight');
  assert.equal(rows[0].frame, undefined);
  assert.equal(rows[1].look, undefined);
});

test('cards can open the Fresh pages, and only real ones', () => {
  const row = (targetId) => ({ id: 'f', layout: 'tall', enabled: true, screen: 'fresh', cards: [{ title: 'Fruits', targetType: 'fresh_group', targetId }] });
  assert.equal(writeSlidingBannersToCopy({}, [row('village')]).rows[0].cards[0].targetId, 'village');
  assert.throws(() => writeSlidingBannersToCopy({}, [row('flowers')]), /where/);
});

test('a card keeps its own text colour, and refuses a wrong code', () => {
  const row = (titleColor) => ({ id: 'c', layout: 'tall', enabled: true, screen: 'all', cards: [{ title: 'Sweets', targetType: 'search', titleColor }] });
  const { copy, rows } = writeSlidingBannersToCopy({}, [row('#7a1f1f')]);
  assert.equal(rows[0].cards[0].titleColor, '#7A1F1F');
  assert.equal(readSlidingBanners(copy)[0].cards[0].titleColor, '#7A1F1F');
  assert.equal('titleColor' in writeSlidingBannersToCopy({}, [row('')]).rows[0].cards[0], false);
  assert.throws(() => writeSlidingBannersToCopy({}, [row('maroon')]), /text colour/);
});

