import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
// Seller Details, always open: plain "Label: value" lines, first a short
// preview that fades out, with "Show more +" for the rest and "Show less -" to
// trim it back. The show more/less link only appears when the details are
// longer than the preview.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Product } from '../../screens/home/products/types';
import { APP_FONT } from '../../theme/fonts';

interface Props {
  sellerDetails: NonNullable<Product['sellerDetails']>;
}

const PREVIEW_HEIGHT = 80; // name, FSSAI and the start of the address
const LINK_BLUE = '#155DFC';

function Line({ label, value }: { label: string; value: string }) {
  useLanguageRender();
  return (
    <Text selectable className="text-[14px] leading-[21px] text-ink/70">
      {label}: {value}
    </Text>
  );
}

export function SellerDetailsCard({ sellerDetails }: Props) {
  useLanguageRender();
  const [showAll, setShowAll] = useState(false);
  const [fullHeight, setFullHeight] = useState(0);
  const isLong = fullHeight > PREVIEW_HEIGHT;
  const clipped = isLong && !showAll;

  return (
    <View className="bg-white px-4 pb-5 pt-6">
      <Text accessibilityRole="header" className="mb-4 text-[18px] leading-[25px] text-ink" style={{ fontFamily: APP_FONT.bold }}>{translateUI("ui.92f20835546e90c8", undefined, "Seller Details")}</Text>

      <View>
        <View style={clipped ? { maxHeight: PREVIEW_HEIGHT, overflow: 'hidden' } : undefined}>
          <View className="gap-1.5" onLayout={(e) => setFullHeight(e.nativeEvent.layout.height)}>
            <Line label={translateUI("ui.65c53ebdf8045599", undefined, "Seller Name")} value={sellerDetails.name} />
            <Line label={translateUI("ui.7582480fb6b95714", undefined, "FSSAI Number")} value={sellerDetails.fssaiNumber} />
            <Line label={translateUI("ui.56ef8f20955f2564", undefined, "Address")} value={sellerDetails.address} />
          </View>
          {clipped && (
            <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0)', '#FFFFFF']}
              style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 36 }} />
          )}
        </View>
        {isLong && (
          <Pressable onPress={() => setShowAll((all) => !all)} accessibilityRole="button" hitSlop={8} className="mt-3 self-start">
            <Text className="text-[15px] font-semibold" style={{ color: LINK_BLUE }}>
              {showAll ? translateUI("ui.d762d73cacccd54b", undefined, "Show less -") : translateUI("ui.2e35d0b72af5ccee", undefined, "Show more +")}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
