import { View,StyleSheet } from 'react-native';
import Svg,{Path,Ellipse,Rect} from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { ui } from './SendScaffold';
export function ParcelIllustration(){return <View style={styles.panel}>
 <Svg width="100%" height={140} viewBox="0 0 300 140" accessibilityLabel="A securely packed parcel">
 <Ellipse cx="150" cy="122" rx="81" ry="9" fill="#EDDCC0"/>
 <Path d="M80 42L146 18L221 43L155 70Z" fill="#FFDF8B"/>
 <Path d="M80 42V103L155 128V70Z" fill="#F5C45E"/>
 <Path d="M155 70L221 43V103L155 128Z" fill="#DA9A36"/>
 <Path d="M110 31L184 58V79L169 85V64L95 37Z" fill="#FFF0C3"/>
 <Rect x="96" y="72" width="32" height="19" rx="3" fill="#FFF7E4"/>
 <Path d="M102 79H121M102 84H115" stroke="#B78640" strokeWidth="2" strokeLinecap="round"/>
 </Svg><Text style={ui.text}>{translateCopy('Regular items: shoes, bags or clothes')}</Text><Text style={ui.muted}>{translateCopy('Pack it securely and keep it easy to carry.')}</Text>
 </View>;}
const styles=StyleSheet.create({panel:{backgroundColor:'#F7F7F9',borderRadius:20,padding:12,alignItems:'center',gap:3}});
