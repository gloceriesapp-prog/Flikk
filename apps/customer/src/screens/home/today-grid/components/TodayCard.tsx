import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { Pressable } from 'react-native';
import type { GridCard } from '../api';
import { BORDER, RADIUS, TAG_HEIGHT, titleMetrics, twoLineTitle } from '../layout';
import { CardImages } from './CardImages';
import { CardTag } from './CardTag';

// White bento card: tag pill and short centred title on top, one image
// filling the rest down to the card's bottom edge.
export function TodayCard({ card, width, height, onPress }: { card: GridCard; width: number; height: number; onPress: () => void }) {
  useLanguageRender();
  const title = titleMetrics(width);
  const top = TAG_HEIGHT + 6 + title.height;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={translateUI("ui.c0c13bfc622ca7cd", {value1: card.title, value2: card.tag}, "{value1}, {value2}")}
      testID={`today-card-${card.id}`} className="items-center overflow-hidden bg-white active:opacity-90"
      style={{ width, height, borderRadius: RADIUS, borderWidth: 1, borderColor: BORDER }}>
      <CardTag label={card.tag} />
      <Text numberOfLines={2} className="mt-1.5 px-1.5 text-center font-semibold tracking-[-0.2px] text-ink"
        style={{ fontSize: title.size, lineHeight: title.line, height: title.height }}>{twoLineTitle(card.title)}</Text>
      {/* Down to the bottom edge: card height minus the text above and the 1 pt border (top + bottom). */}
      <CardImages urls={card.imageUrl ? [card.imageUrl] : []} height={Math.max(1, height - top - 2)} />
    </Pressable>
  );
}
