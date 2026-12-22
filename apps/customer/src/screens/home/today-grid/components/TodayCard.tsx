import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { Pressable, View } from 'react-native';
import type { GridCard } from '../api';
import { CARD_BG, CARD_SHADOW, CARD_TITLE, RADIUS, TAG_HEIGHT, titleMetrics, twoLineTitle } from '../layout';
import { CardImages } from './CardImages';
import { CardTag } from './CardTag';

// White bento card: lime tag tab at the top, short centred title, one image
// filling the rest down to the card's bottom edge.
export function TodayCard({ card, width, height, onPress }: { card: GridCard; width: number; height: number; onPress: () => void }) {
  useLanguageRender();
  const title = titleMetrics(width);
  const top = TAG_HEIGHT + 6 + title.height;
  return (
    // Shadow on a wrapper: the card itself clips its photos (and iOS would clip the shadow).
    <View style={{ width, height, borderRadius: RADIUS, backgroundColor: CARD_BG, ...CARD_SHADOW }}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={translateUI("ui.c0c13bfc622ca7cd", {value1: card.title, value2: card.tag}, "{value1}, {value2}")}
        testID={`today-card-${card.id}`} className="items-center overflow-hidden active:opacity-90"
        style={{ width, height, borderRadius: RADIUS, backgroundColor: CARD_BG }}>
        <CardTag label={card.tag} />
        <Text numberOfLines={2} className="mt-1.5 px-2 text-center font-bold tracking-[-0.2px]"
          style={{ fontSize: title.size, lineHeight: title.line, height: title.height, color: CARD_TITLE }}>{twoLineTitle(card.title)}</Text>
        {/* Preserve the uploaded artwork, full width and flush with the rounded foot. */}
        <CardImages urls={card.imageUrl ? [card.imageUrl] : []} height={Math.max(1, height - top)} />
      </Pressable>
    </View>
  );
}
