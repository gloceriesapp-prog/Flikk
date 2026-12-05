import { View } from 'react-native';
import { ContentImage } from './ContentImage';
import { SectionTitle } from '../components/SectionTitle';
import type { HomeContentSection } from './contracts';

export function ContentHeroHeader({
  section,
  onSeeAll,
}: {
  section: HomeContentSection;
  onSeeAll?: () => void;
}) {
  if (!section.title && !section.subtitle && !section.imageUrl) return null;
  return (
    <>
      <View className="pt-5">
        <SectionTitle subtitle={section.subtitle} onSeeAll={onSeeAll}>
          {section.title}
        </SectionTitle>
      </View>
      {section.imageUrl ? (
        <View className="mb-2 min-h-[128px]">
          <ContentImage section={section} />
        </View>
      ) : null}
    </>
  );
}
