import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useAppConfig } from '../../../api/appConfig';
import { SocialLinksRow } from '../../../components/BrandFooter';
import { FssaiFooter } from '../../../components/brand/FssaiFooter';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import packageJson from '../../../../package.json';

const openLink = (url: string) => {
  void Linking.openURL(url).catch(() => Alert.alert('Could not open link', 'Please check your connection and try again.'));
};

// The account screen's closing card: social links, policies and the version.
export function ProfileFooter({ onRefundPolicy }: { onRefundPolicy: () => void }) {
  useLanguageRender();
  const { legal } = useAppConfig();
  const links = [
    { label: translateUI('ui.4afa55bf7aec7ddc', undefined, 'Terms of Service'), press: legal?.termsUrl ? () => openLink(legal.termsUrl!) : null },
    { label: translateUI('ui.506ff394621596dd', undefined, 'Privacy Policy'), press: legal?.privacyUrl ? () => openLink(legal.privacyUrl!) : null },
    { label: translateUI('ui.36d81c2379c23225', undefined, 'Refund Policy'), press: onRefundPolicy },
  ].filter((link): link is { label: string; press: () => void } => !!link.press);
  return (
    <View style={styles.card}>
      <SocialLinksRow />
      <View style={styles.links}>
        {links.map((link, index) => (
          <View key={link.label} style={styles.linkCell}>
            {index > 0 ? <Text style={styles.bar}>|</Text> : null}
            <Pressable accessibilityRole="link" onPress={link.press} style={styles.link}>
              <Text style={styles.linkText}>{link.label}</Text>
            </Pressable>
          </View>
        ))}
      </View>
      <Text style={styles.version}>Version v{packageJson.version}</Text>
      <Text style={styles.rights}>© {new Date().getFullYear()} Gloceries. All rights reserved.</Text>
      <FssaiFooter />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: 6, borderRadius: 22, backgroundColor: '#FAFAFC', paddingHorizontal: 12, paddingBottom: 16 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 },
  linkCell: { flexDirection: 'row', alignItems: 'center' },
  bar: { color: '#D4D6DB', fontSize: 13 },
  link: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 10 },
  linkText: { fontFamily: APP_FONT.medium, fontSize: 13, color: '#7B7F88' },
  version: { fontFamily: APP_FONT.medium, fontSize: 13, color: '#A0A4AC' },
  rights: { fontFamily: APP_FONT.medium, fontSize: 11.5, color: '#A0A4AC' },
});
