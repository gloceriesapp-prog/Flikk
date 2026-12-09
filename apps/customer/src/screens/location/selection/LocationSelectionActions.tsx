import { Pressable, StyleSheet, View } from 'react-native';
import Svg,{Path} from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { IconlyAddUser, IconlyCardReceive } from '../../../components/icons/iconly';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';

export function LocationSelectionActions({onAdd,onShare,onRequest}:{onAdd:()=>void;onShare:()=>void;onRequest:()=>void}) {
  const actions=[
    {label:'Add new address',onPress:onAdd,icon:<View style={styles.plus}><Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M12 5v14M5 12h14" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round"/></Svg></View>},
    {label:'Share an address',onPress:onShare,icon:<IconlyAddUser size={25} color="#30394E"/>},
    {label:'Request an address',onPress:onRequest,icon:<IconlyCardReceive size={25} color="#30394E"/>},
  ];
  return <View style={styles.row}>{actions.map(action=><Pressable key={action.label} accessibilityRole="button" accessibilityLabel={translateCopy(action.label)} onPress={action.onPress} style={styles.tile}>
    {action.icon}<Text style={styles.label}>{translateCopy(action.label)}</Text>
  </Pressable>)}</View>;
}
const styles=StyleSheet.create({
 row:{flexDirection:'row',gap:10},tile:{flex:1,minWidth:0,minHeight:102,justifyContent:'space-between',gap:20,backgroundColor:'#FFFFFF',borderRadius:20,padding:12},
 plus:{width:26,height:26,borderRadius:8,backgroundColor:actionColors.fill,alignItems:'center',justifyContent:'center'},label:{fontFamily:APP_FONT.semibold,fontSize:15,lineHeight:21,color:'#242B3F'},
});
