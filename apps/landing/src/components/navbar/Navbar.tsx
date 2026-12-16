import { CommerceHeader } from '@/features/commerce/header/CommerceHeader';
export default function Navbar({ promptLocation = true }: { promptLocation?: boolean } = {}) {
  return <CommerceHeader promptLocation={promptLocation} />;
}
