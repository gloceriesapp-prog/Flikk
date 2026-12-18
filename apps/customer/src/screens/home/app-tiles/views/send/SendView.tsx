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
  return <View testID="send-view" style={{ backgroundColor: '#FFFFFF' }}>
    <SendHero />
    <SendRouteCard />
    <SendServices />
    <SendBuyForMe />
    <SendIdeas />
    <SendPromos />
    <SendSignOff />
  </View>;
}
