import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { sweetsPalette } from '../sweetsPalette';
import { SweetIllustration } from '../components/SweetIllustration';
import { CrunchArtwork } from '../crunch-corner/CrunchArtwork';
import { SWEETS_COLLECTIONS, type SweetsCollection } from './data';

// Same tangent crown and concave feet as Fresh's custom produce choices.
const CURVE =
  'M0 95C4 95 6 93 7 89C8 86 8 81 9 76L14 27Q18 6 39 6H161Q182 6 186 27L191 76C192 81 192 86 193 89C194 93 196 95 200 95';
const HEIGHT = 82;
function CollectionIcon({ id }: { id: SweetsCollection }) {
  if (id === 'picks')
    return (
      <Svg width={36} height={36} viewBox="0 0 40 40" accessible={false}>
        <Path d="M12 21V37L20 31L28 37V21" fill="#A84B28" />
        <Circle cx={20} cy={16} r={13} fill="#F7B431" />
        <Path d="M20 6L23 12L30 13L25 18L26 25L20 22L14 25L15 18L10 13L17 12Z" fill="#FFF2B1" />
      </Svg>
    );
  if (id === 'namkeen')
    return (
      <View style={{ width: 40, height: 38 }}>
        <CrunchArtwork />
      </View>
    );
  return <SweetIllustration kind={id === 'kaju' ? 'kaju' : 'bengali'} size={38} />;
}

export function SweetsCollectionTabs({
  value,
  onChange,
}: {
  value: SweetsCollection;
  onChange: (value: SweetsCollection) => void;
}) {
  useLanguageRender();
  const { width } = useWindowDimensions();
  const tabWidth = Math.max(136, Math.round(width / 2.65));
  const activeIndex = Math.max(
    0,
    SWEETS_COLLECTIONS.findIndex((item) => item.id === value),
  );
  const x = useSharedValue(activeIndex * tabWidth);
  const scrollRef = useRef<ScrollView>(null);
  const color = sweetsPalette.background;
  const foreground = sweetsPalette.ink;
  useEffect(() => {
    x.value = withTiming(activeIndex * tabWidth, {
      duration: 200,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
  }, [activeIndex, tabWidth, x]);
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View testID="sweets-collection-tabs" style={{ backgroundColor: color, paddingTop: 10 }}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        contentContainerStyle={{ paddingHorizontal: 0 }}
      >
        <View
          style={{
            flexDirection: 'row',
            width: tabWidth * SWEETS_COLLECTIONS.length,
            height: HEIGHT,
          }}
        >
          <Svg
            pointerEvents="none"
            accessible={false}
            width={tabWidth * 4}
            height={HEIGHT}
            viewBox="0 0 800 96"
            preserveAspectRatio="none"
            style={{ position: 'absolute', top: 0, left: 0 }}
          >
            {SWEETS_COLLECTIONS.map((item, index) => (
              <G key={item.id} transform={`translate(${index * 200},0)`}>
                <Path d={`${CURVE}L200 96H0Z`} fill={sweetsPalette.inactive} />
                <Path
                  d={CURVE}
                  fill="none"
                  stroke={foreground}
                  strokeOpacity={0.7}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              </G>
            ))}
          </Svg>
          <Animated.View
            pointerEvents="none"
            testID="sweets-collection-indicator"
            style={[
              { position: 'absolute', top: 0, left: 0, width: tabWidth, height: HEIGHT },
              indicator,
            ]}
          >
            <Svg
              accessible={false}
              width={tabWidth}
              height={HEIGHT}
              viewBox="0 0 200 96"
              preserveAspectRatio="none"
            >
              <Path d={`${CURVE}L200 96H0Z`} fill={sweetsPalette.active} />
              <Path
                d={CURVE}
                fill="none"
                stroke={sweetsPalette.ink}
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
            </Svg>
          </Animated.View>
          {SWEETS_COLLECTIONS.map((item, index) => {
            const active = value === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="tab"
                accessibilityLabel={translateCopy(item.title)}
                accessibilityState={{ selected: active }}
                onPress={() => {
                  onChange(item.id);
                  scrollRef.current?.scrollTo({
                    x: Math.max(0, (index - 1) * tabWidth),
                    animated: true,
                  });
                }}
                style={{
                  width: tabWidth,
                  height: HEIGHT,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingTop: 7,
                  paddingHorizontal: 14,
                  gap: 7,
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: active ? sweetsPalette.iconBackground : '#FFF0F5',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CollectionIcon id={item.id} />
                </View>
                <Text
                  numberOfLines={2}
                  className="flex-1 text-[13px] font-semibold leading-[17px]"
                  style={{ color: active ? sweetsPalette.ink : foreground }}
                >
                  {translateCopy(item.title)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
