import type { ReactNode } from 'react';
import { View } from 'react-native';

// Address and payment controls stay together above the bottom safe area.
export function CartCheckoutFooter({paymentBar,address}: {paymentBar:ReactNode;address?:ReactNode}) {
  return <View className="border-t border-[#E6E6EB] bg-white">{address}{paymentBar}</View>;
}
