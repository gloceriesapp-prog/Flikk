import { View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { ui } from './SendScaffold';
export function SendPickupStatus(){return <View style={[ui.row,{backgroundColor:'#EFFAF1',borderRadius:14,padding:14,marginBottom:14}]}><Text style={{fontSize:23,color:'#329747'}}>◷</Text><View style={{flex:1}}><Text style={[ui.text,{color:'#202820'}]}>{translateCopy('Pickup estimate')}</Text><Text style={ui.muted}>{translateCopy('Timing will be confirmed with your delivery quote')}</Text></View></View>;}
