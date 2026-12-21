import { useCallback } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { fetchBuyItAgain } from '../../../api/orders';
import { useCategoryWindows, useDeliveryEstimateMinutes } from '../../../api/deliverySettings';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { useAuthStore } from '../../../store/useAuthStore';
import { useLocationStore } from '../../../store/useLocationStore';
import { productAvailability } from '../../../utils/productAvailability';
import type { AppStackParamList } from '../../../navigation/types';
import { SectionTitle } from '../components/SectionTitle';
import { HorizontalProductRail } from '../products/HorizontalProductRail';
import { ProductCard } from '../products/ProductCard';
import { ProductTitleLayout } from '../products/ProductTitleLayout';
import { horizontalProductCardWidth } from '../products/horizontalProductLayout';
import type { Product } from '../products/types';

/**
 * Returning-customer repeat-purchase rail on Home.
 * Renders nothing for guests, cold errors, or empty history so no blank gap appears.
 */
export function BuyAgainSection() {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { width } = useWindowDimensions();
  const cardWidth = horizontalProductCardWidth(width);
  const customerId = useAuthStore((state) => state.customerId);
  const isSignedIn = useAuthStore((state) => !!state.accessToken && !state.isGuest);
  const location = useLocationStore((state) => state.location);

  const { data: products = [] } = useQuery({
    queryKey: ['buy-it-again', customerId, location?.latitude, location?.longitude],
    queryFn: fetchBuyItAgain,
    enabled: isSignedIn && !!customerId && !!location,
    staleTime: 5 * 60_000,
    gcTime: 15 * 60_000,
  });

  const estimatedMinutes = useDeliveryEstimateMinutes();
  const categoryWindows = useCategoryWindows();

  const renderProduct = useCallback((product: Product) => {
    const availability = productAvailability(product);
    return (
      <ProductCard
        product={product}
        widthClassName="w-full"
        estimatedMinutes={estimatedMinutes}
        categoryWindows={categoryWindows}
        isAvailable={availability.isAvailable}
        availabilityLabel={availability.label}
      />
    );
  }, [estimatedMinutes, categoryWindows]);

  const openReorder = useCallback(() => {
    navigation.navigate('Reorder');
  }, [navigation]);

  if (!isSignedIn || !products.length) return null;

  return (
    <ProductTitleLayout products={products}>
      <View testID="home-buy-again-section" className="mb-4 pt-6">
        <SectionTitle
          subtitle={translateUI('home.buyAgain.subtitle', undefined, 'From your recent orders')}
          onSeeAll={openReorder}
        >
          {translateUI('home.buyAgain.title', undefined, 'Buy again')}
        </SectionTitle>
        <HorizontalProductRail products={products} cardWidth={cardWidth} renderProduct={renderProduct} />
      </View>
    </ProductTitleLayout>
  );
}
