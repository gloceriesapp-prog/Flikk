import { GiftIcon, Key01Icon, ServingFoodIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../../components/AppIcon';
import { IconlyDeliveryBox } from '../../../../../components/icons/IconlyDeliveryBox';
import { IconlyReceipt } from '../../../../../components/icons/IconlyReceipt';
import { IconlyReplay } from '../../../../../components/icons/IconlyReplay';

export type SendServiceIconName = 'parcels' | 'documents' | 'returns' | 'food' | 'forgotten' | 'gifts';

// Bundled Iconly assets stay local. Food, keys and gifts use matching outline
// fallbacks until Iconly Pro authorization is restored; no runtime icon fetches.
export function SendServiceIcon({ service }: { service: SendServiceIconName }) {
  const props = { size: 30, color: '#191919' };
  switch (service) {
    case 'parcels': return <IconlyDeliveryBox {...props} />;
    case 'documents': return <IconlyReceipt {...props} />;
    case 'returns': return <IconlyReplay {...props} />;
    case 'food': return <AppIcon icon={ServingFoodIcon} {...props} strokeWidth={1.7} />;
    case 'forgotten': return <AppIcon icon={Key01Icon} {...props} strokeWidth={1.7} />;
    case 'gifts': return <AppIcon icon={GiftIcon} {...props} strokeWidth={1.7} />;
  }
}
