import { BACK_TO_TOP_AFTER, shouldShowBackToTop } from '../src/screens/home/back-to-top/BackToTopButton';

it('shows Back to top only when scrolling back up from deep in the page', () => {
  expect(shouldShowBackToTop(BACK_TO_TOP_AFTER + 1, 0)).toBe(true); // deep, scrolling up (bar shown)
  expect(shouldShowBackToTop(BACK_TO_TOP_AFTER + 1, 1)).toBe(false); // deep, scrolling down (bar hidden)
  expect(shouldShowBackToTop(300, 0)).toBe(false); // near the top
});
