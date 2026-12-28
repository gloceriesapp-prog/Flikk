import type { ReactElement } from 'react';

export interface HomeBrowseItem {
  key: string;
  /** Rows that share a block move together when admin reorders the page. */
  block?: string;
  node: ReactElement;
  getImageUrls?: () => readonly (string | undefined)[];
}
