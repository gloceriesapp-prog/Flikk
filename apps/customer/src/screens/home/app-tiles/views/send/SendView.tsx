import { useContext } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HOME_TILE_STRIP, HomeHeaderHeightContext } from '../../../top-header/homeHeaderLayout';
import { SendBackground, useSendBackgroundLayout } from './SendBackground';
import { View } from 'react-native';
import { SendBuyForMe } from './SendBuyForMe';
import { SendHero } from './SendHero';
import { SendIdeas } from './SendIdeas';
import { SendPromos } from './SendPromos';
import { SendRouteCard } from './SendRouteCard';
import { SendServices } from './SendServices';
import { SendSignOff } from './SendSignOff';

// Glo Send (pick & drop), shown on Home when the Send tile is picked.
// Layout only for now: booking, riders and pricing are added later.
export function SendView() {
  const headerHeight = useContext(HomeHeaderHeightContext);
  const { top } = useSafeAreaInsets();
  const setBodyHeight = useSendBackgroundLayout(state => state.setBodyHeight);
  return <View testID="send-view" style={{ backgroundColor: '#FFFFFF' }}>
    <View testID="send-header-content" onLayout={event => setBodyHeight(event.nativeEvent.layout.height)} style={{ paddingBottom: 20 }}>
      <SendBackground offset={top + HOME_TILE_STRIP + headerHeight} headerHeight={headerHeight + HOME_TILE_STRIP} />
      <SendHero />
      <SendRouteCard />
    </View>
    <SendServices />
    <SendBuyForMe />
    <SendIdeas />
    <SendPromos />
    <SendSignOff />
  </View>;
}
