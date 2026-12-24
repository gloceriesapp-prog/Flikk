import { View } from 'react-native';
import { SectionTitle } from '../../../components/SectionTitle';

// The section heading on every tile page: Glo Now's own SectionTitle (same
// font, size and spacing), with the same 24pt space above it.
export function TileSectionTitle({ children, subtitle }: { children: string; subtitle?: string }) {
  return <View style={{ paddingTop: 24 }}>
    <SectionTitle subtitle={subtitle} showAction={false}>{children}</SectionTitle>
  </View>;
}
