import { createContext, memo, type ReactNode } from 'react';
export type ImageRequestPriority = 'low' | 'normal' | 'high';
export const ImageRequestPriorityContext = createContext<ImageRequestPriority>('normal');
export const ImageRequestPriorityBoundary = memo(function ImageRequestPriorityBoundary({ priority, children }: {
  priority: ImageRequestPriority; children: ReactNode;
}) {
  return <ImageRequestPriorityContext.Provider value={priority}>{children}</ImageRequestPriorityContext.Provider>;
});
