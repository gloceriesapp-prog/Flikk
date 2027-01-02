import type { TabHeaderSky } from '../../../../../../packages/home-content/tabHeaderColors.js';
import { skyColourAt, skySlice, type SkyPoint } from './skyRamp';

const WHITE = '#FFFFFF';

function scene(points: readonly SkyPoint[], statusBar: 'light' | 'dark', whiteText: boolean) {
  const top = skyColourAt(points, 0);
  return {
    /** Behind the status bar and delivery header. */
    header: skySlice(points, 0, 1),
    /** Behind search and the tabs, which sit on the white end. */
    row: skySlice(points, 1, 2),
    /** Header store colours: status bar, where search starts, under the tabs. */
    top,
    stops: [top, skyColourAt(points, 1), WHITE],
    statusBar,
    /** White delivery time and address, for a dark sky. */
    whiteText,
  };
}

export const SKY_SCENES: Record<TabHeaderSky, ReturnType<typeof scene>> = {
  night: scene([[0, '#101B32'], [0.6, '#254568'], [1.12, '#7CA8C7'], [1.5, WHITE]], 'light', true),
  day: scene([[0, '#6FCBE6'], [0.6, '#9DDFF0'], [1.12, '#D6F1FA'], [1.5, WHITE]], 'dark', false),
};
