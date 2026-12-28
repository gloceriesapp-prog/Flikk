import { Platform, type TextStyle } from 'react-native';
import { APP_FONT } from './fonts';

// Page navigation titles share Checkout's typography. Section and hero titles
// keep their own hierarchy. Use literal classes so NativeWind can scan them.
export const PAGE_TITLE_CLASS_NAME = 'text-[20px] font-bold tracking-tight';

// Section headings on Android, sized like Noon's. Android drops to the system
// font when a weight is asked on top of a named face, so the face carries it.
const android = (style: TextStyle) => (Platform.OS === 'android' ? style : undefined);
export const ANDROID_SECTION_HEADING = android({ fontFamily: APP_FONT.bold, fontWeight: 'normal', fontSize: 18, lineHeight: 23, letterSpacing: -0.2 });
export const ANDROID_SECTION_SUBHEADING = android({ fontFamily: APP_FONT.regular, fontWeight: 'normal', fontSize: 12.5, lineHeight: 17 });
