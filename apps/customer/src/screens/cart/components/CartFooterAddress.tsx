import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { ApiAddress } from '../../../api/addresses';
import type { DeliveryLocation } from '../../../store/useLocationStore';
import { mapAddressLabel } from '../../../features/delivery-address/mapAddress';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
import { actionColors } from '../../../theme/tokens';
import { APP_FONT } from '../../../theme/fonts';
import { CartAddressDistanceNotice } from './CartAddressDistanceNotice';

interface Props {
  loading: boolean; address: ApiAddress | null; location?: DeliveryLocation | null;
  incomplete?: boolean; onChange: () => void; onAdd: () => void; onComplete: () => void;
}
export function CartFooterAddress({loading,address,location,incomplete,onChange,onAdd,onComplete}: Props) {
  useLanguageRender();
  const map = address ? mapAddressLabel(address, location) : '';
  const detail = address ? [address.line1.trim(), map].filter((value,index,all)=>value && all.indexOf(value)===index).join(', ') : '';
  const label = address ? `${address.label || translateCopy('Delivery address')} – ${detail}` : translateCopy('Add delivery address');
  const action = address ? incomplete ? onComplete : onChange : onAdd;
  return <View testID="cart-footer-address">
    {!loading && <CartAddressDistanceNotice address={address} />}
    <View style={styles.root}>
    <View style={styles.pill}>
      <View style={styles.pin}>
        {loading ? <ActivityIndicator size="small" color={actionColors.fill}/> : <Svg width={22} height={22} viewBox="0 0 24 24" accessible={false}>
          <Path fill={actionColors.fill} fillRule="evenodd" d="M12 2a8 8 0 0 0-8 8c0 6 8 12 8 12s8-6 8-12a8 8 0 0 0-8-8Zm0 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/>
        </Svg>}
      </View>
      <Text numberOfLines={1} ellipsizeMode="tail" style={styles.address}>{loading ? translateCopy('Loading delivery address…') : label}</Text>
      {!loading && <Pressable onPress={action} accessibilityRole="button"
        accessibilityLabel={translateCopy(address ? incomplete ? 'Complete delivery address' : 'Change delivery address' : 'Add delivery address')}
        style={styles.action}>
        <Text style={styles.actionText}>{translateCopy(address ? incomplete ? 'Complete' : 'Change' : 'Add')}</Text>
      </Pressable>}
    </View>
    </View>
  </View>;
}
const styles=StyleSheet.create({
 root:{paddingHorizontal:12,paddingVertical:12,backgroundColor:'#FFFFFF'},
 pill:{minHeight:44,flexDirection:'row',alignItems:'center',gap:9,borderRadius:28,backgroundColor:'#F0F0F5',paddingLeft:8,paddingRight:12},
 pin:{width:28,height:28,borderRadius:14,borderWidth:1,borderColor:'#E3E4E9',backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 address:{flex:1,minWidth:0,fontFamily:APP_FONT.semibold,fontSize:14,lineHeight:18,color:'#1C2027'},
 action:{minHeight:44,justifyContent:'center',paddingLeft:4},
 actionText:{fontFamily:APP_FONT.semibold,fontSize:14,lineHeight:19,color:'#1C2027',textDecorationLine:'underline',textDecorationStyle:'dashed'},
});
