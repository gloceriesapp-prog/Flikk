import { Alert, Pressable } from 'react-native';
import { fetchAppConfig } from '../../../api/appConfig';
import { openLink } from '../../../utils/openLink';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { ui } from './SendScaffold';
export function SendTermsLink(){
 async function open(){
  try{const {legal}=await fetchAppConfig();if(legal.termsUrl){openLink(legal.termsUrl);return;}}catch{/* Show an explicit unavailable state below. */}
  Alert.alert(translateCopy('Terms of use'),translateCopy('Terms are not available right now. Please try again later.'));
 }
 return <Pressable accessibilityRole="link" onPress={()=>void open()}><Text style={[ui.text,{color:'#727781',textDecorationLine:'underline'}]}>{translateCopy('Terms of use')}</Text></Pressable>;
}
