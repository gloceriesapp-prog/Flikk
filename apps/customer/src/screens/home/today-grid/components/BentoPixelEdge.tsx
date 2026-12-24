import { PixelEdge } from '../../components/PixelEdge';

// Keep the existing bento entry point for the retained grid renderer.
export function BentoPixelEdge({ color }: { color: string }) {
  return <PixelEdge color={color} testID="bento-pixel-edge" />;
}
