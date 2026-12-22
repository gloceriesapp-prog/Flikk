import { CatalogueSweetImage, CatalogueSweetButton } from '../catalogue/SweetsCatalogue';
import { useId, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { ClipPath, Defs, Path, Rect } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { JALEBI_PACKS, type JALEBI_PREVIEW_PRODUCTS } from './data';

type Sample = (typeof JALEBI_PREVIEW_PRODUCTS)[number];
export function JalebiPreviewCard({ product, width }: { product: Sample; width: number }) {
  useLanguageRender();
  const [packIndex, setPackIndex] = useState(0);
  const [bodyHeight, setBodyHeight] = useState(205);
  const [height, setHeight] = useState(268);
  const clipId = `jalebi-ticket-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const r = 19,
    notch = 7;
  const outline = `M${r} 0H${width - r}Q${width} 0 ${width} ${r}V${bodyHeight - notch}A${notch} ${notch} 0 0 0 ${width} ${bodyHeight + notch}V${height - r}Q${width} ${height} ${width - r} ${height}H${r}Q0 ${height} 0 ${height - r}V${bodyHeight + notch}A${notch} ${notch} 0 0 0 0 ${bodyHeight - notch}V${r}Q0 0 ${r} 0Z`;
  return (
    <View
      testID={product.id}
      style={{ width }}
      onLayout={(event) => {
        const next = Math.ceil(event.nativeEvent.layout.height);
        if (next > 0) setHeight((old) => (old === next ? old : next));
      }}
    >
      <Svg
        pointerEvents="none"
        accessible={false}
        width={width}
        height={height}
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        <Defs>
          <ClipPath id={clipId}>
            <Path d={outline} />
          </ClipPath>
        </Defs>
        <Path d={outline} fill="#FFFFFF" stroke="#F4D8AE" strokeWidth={0.8} />
        <Rect
          x={0}
          y={bodyHeight}
          width={width}
          height={Math.max(0, height - bodyHeight)}
          fill="#FFF2DA"
          clipPath={`url(#${clipId})`}
        />
        <Path
          d={`M${notch + 1} ${bodyHeight}H${width - notch - 1}`}
          stroke="#DFC69E"
          strokeWidth={1.2}
          strokeDasharray="3 2"
        />
        <Path d={`M${width / 2 - 6} ${bodyHeight}h12`} stroke="#FFFFFF" strokeWidth={4} />
        <Path d={`M${width / 2} ${bodyHeight - 3}l3 3l-3 3l-3 -3Z`} fill="#BD8C51" />
      </Svg>
      <View
        style={{ padding: 8, paddingBottom: 12 }}
        onLayout={(event) => {
          const next = Math.ceil(event.nativeEvent.layout.height);
          if (next > 0) setBodyHeight((old) => (old === next ? old : next));
        }}
      >
        <View
          style={{
            width: '100%',
            aspectRatio: 1.25,
            backgroundColor: product.artwork === 'jahangir' ? '#FFF0DD' : '#FAEBD4',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <CatalogueSweetImage id={product.id} />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              right: 6,
              bottom: 7,
              width: 45,
              height: 45,
              borderRadius: 23,
              borderWidth: 1.3,
              borderColor: '#AA1737',
              backgroundColor: 'rgba(255,250,240,0.88)',
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ rotate: '-12deg' }],
            }}
          >
            <Text className="text-center text-[9px] font-bold leading-[11px] text-[#AA1737]">
              {translateCopy('HOUSE\nPICK')}
            </Text>
          </View>
        </View>
        <Text
          numberOfLines={2}
          className="mt-2 text-[14px] font-bold leading-[18px] text-[#241D18]"
          style={{ minHeight: 34 }}
        >
          {translateCopy(product.name)}
        </Text>
        <View
          accessibilityRole="radiogroup"
          className="mt-2 flex-row"
          style={{ backgroundColor: '#F4EDE3', borderRadius: 10, padding: 2 }}
        >
          {JALEBI_PACKS.map((grams, index) => (
            <Pressable
              key={grams}
              accessibilityRole="radio"
              accessibilityState={{ checked: packIndex === index }}
              accessibilityLabel={`${product.name}, ${grams} grams`}
              onPress={() => setPackIndex(index)}
              style={{
                flex: 1,
                minHeight: 30,
                borderRadius: 8,
                backgroundColor: packIndex === index ? '#FFFFFF' : 'transparent',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <Text
                className="text-[11px] font-bold"
                style={{ color: packIndex === index ? '#A51F3D' : '#897B68' }}
              >
                {grams === 1000 ? '1kg' : `${grams}g`}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View
        style={{
          padding: 9,
          paddingVertical: 10,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 5,
        }}
      >
        <View style={{ flexShrink: 1 }}>
          <Text testID={`${product.id}-price`} className="text-[18px] font-bold text-[#76152A]">
            ₹{product.price}
          </Text>
          <Text className="mt-0.5 text-[10px] font-medium text-[#958777]">
            ₹{Number((product.price / 10).toFixed(2))}/100g
          </Text>
        </View>
        <CatalogueSweetButton productId={product.id} accessibilityRole="button"
          style={{
            minWidth: 54,
            minHeight: 34,
            borderWidth: 1.2,
            borderColor: '#A51F3D',
            borderRadius: 12,
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 8,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Text className="text-[13px] font-bold text-white">{translateCopy('ADD')}</Text>
        </CatalogueSweetButton>
      </View>
    </View>
  );
}
