import type { ReactElement } from 'react';

export interface HomeBrowseItem {
  key: string;
  node: ReactElement;
  getImageUrls?: () => readonly (string | undefined)[];
}
