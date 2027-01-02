import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { CATEGORY_GLYPHS, type GlyphKey } from './categoryGlyphs';

export function CategoryGlyph({ glyph, selected, color, size }: { glyph: GlyphKey; selected: boolean; color: string; size: number }) {
  return (
    <View style={{ width: size, height: size }} className="items-center justify-end">
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        {CATEGORY_GLYPHS[glyph][selected ? 'active' : 'inactive'].map((path) =>
          path.stroke ? (
            <Path key={path.d} d={path.d} stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <Path key={path.d} d={path.d} fill={color} fillRule={path.evenOdd ? 'evenodd' : 'nonzero'} clipRule={path.evenOdd ? 'evenodd' : 'nonzero'} />
          ),
        )}
      </Svg>
    </View>
  );
}
