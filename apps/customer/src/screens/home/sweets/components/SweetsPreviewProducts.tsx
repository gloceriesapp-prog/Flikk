import { CatalogueSweetImage, CatalogueSweetButton } from '../catalogue/SweetsCatalogue';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { SweetSignatureRibbon } from './SweetSignatureRibbon';
import { horizontalProductCardWidth } from '../../products/horizontalProductLayout';
import type { SweetFavouritePreview } from '../sweet-favourites/data';

export function SweetsPreviewProducts({
  products,
  horizontal = false,
  testID = 'sweet-favourites-grid',
  cardPrefix = 'sweet-favourite',
  collectionStyle = false,
}: {
  products: readonly SweetFavouritePreview[];
  horizontal?: boolean;
  collectionStyle?: boolean;
  testID?: string;
  cardPrefix?: string;
}) {
  useLanguageRender();
  const { width } = useWindowDimensions();
  const cardWidth = horizontalProductCardWidth(width);
  const cards = products.map((product) => (
    <View
      testID={`${cardPrefix}-${product.id}`}
      key={product.id}
      style={{
        width: horizontal ? cardWidth : '33.333333%',
        paddingHorizontal: horizontal ? (collectionStyle ? 6 : 0) : 5,
        paddingTop: collectionStyle ? 6 : 0,
        paddingBottom: collectionStyle ? 10 : 0,
        backgroundColor: collectionStyle ? '#FFFFFF' : undefined,
        borderRadius: collectionStyle ? 18 : undefined,
      }}
    >
      <View
        style={{
          width: '100%',
          aspectRatio: 1,
          backgroundColor: collectionStyle ? '#FFF0F5' : '#FFF5E9',
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: '#F1E7DB',
        }}
      >
        <CatalogueSweetImage id={product.id} />
      </View>
      {collectionStyle && product.ribbon ? (
        <SweetSignatureRibbon label={product.ribbon} compact />
      ) : null}
      <Text
        className="mt-2 text-[13px] font-bold leading-[17px] text-[#292B30]"
        numberOfLines={2}
        style={{ minHeight: 34 }}
      >
        {translateCopy(product.name)}
      </Text>
      <Text className="mt-1 text-[11px] font-medium text-[#7B7772]">{product.weight}</Text>
      <View className="mt-1.5 flex-row items-center justify-between" style={{ gap: 3 }}>
        <Text className="text-[15px] font-bold text-[#292B30]">₹{product.price}</Text>
        <CatalogueSweetButton productId={product.id} accessibilityRole="button"
          style={{
            minWidth: 34,
            minHeight: 32,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: '#155DFC',
            backgroundColor: '#F2F6FF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text className="text-[20px] font-medium leading-[24px] text-white">+</Text>
        </CatalogueSweetButton>
      </View>
    </View>
  ));
  if (horizontal)
    return (
      <ScrollView
        testID={testID}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12, alignItems: 'flex-start' }}
        snapToInterval={cardWidth + 12}
        decelerationRate="fast"
      >
        {cards}
      </ScrollView>
    );
  return (
    <View testID={testID} className="px-4">
      <View className="flex-row flex-wrap" style={{ marginHorizontal: -5, rowGap: 18 }}>
        {cards}
      </View>
    </View>
  );
}
