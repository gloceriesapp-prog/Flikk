import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { AppImage } from '../../../components/AppImage';
import { RupeePrice } from '../../../components/RupeePrice';
import { PLACEHOLDER_IMAGE_URI } from '../../../theme/placeholderImage';
import { APP_FONT } from '../../../theme/fonts';
import { type CartItem } from '../../../store/useCartStore';
import { useWishlistStore } from '../../../store/useWishlistStore';
import { cartIdentity } from '../../../store/cartIdentity';
import { cartItemToProduct } from './CartItemRow';

function RemovedProduct({ item }: { item: CartItem }) {
  const productId = cartIdentity(item).productId;
  const saved = useWishlistStore(state => state.items.some(product => product.id === productId));
  const toggle = useWishlistStore(state => state.toggle);
  return <View style={styles.row}>
    <View style={styles.photo}><AppImage source={{uri:item.imageUrl || PLACEHOLDER_IMAGE_URI}} style={styles.image} resizeMode="contain"/></View>
    <View style={styles.details}>
      <Text numberOfLines={2} style={styles.name}>{item.name}</Text>
      <Text numberOfLines={1} style={styles.weight}>{item.weight}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Save ${item.name} to favourites`} onPress={()=>toggle(cartItemToProduct(item))} hitSlop={6}>
        <Text style={styles.favourite}>{saved ? 'Added to favourites' : 'Add to favourites'}</Text>
      </Pressable>
    </View>
    <View style={styles.statusAndPrice}>
      <View style={styles.stock}><Text style={styles.stockText}>Out of stock</Text></View>
      <View style={styles.prices}>
        {item.originalPrice != null && item.originalPrice > item.price && <RupeePrice amount={item.originalPrice} size={11} color="#92959A" strike/>}
        <RupeePrice amount={item.price} size={13} color="#252936" style={{fontFamily:APP_FONT.bold}}/>
      </View>
    </View>
  </View>;
}

export function CartOutOfStockNotice({ items, onDismiss }: { items: CartItem[]; onDismiss: () => void }) {
  const { height } = useWindowDimensions();
  return <Modal visible={items.length > 0} transparent animationType="fade" onRequestClose={onDismiss} statusBarTranslucent>
    <View testID="cart-out-of-stock-notice" style={styles.backdrop}>
      <View accessibilityViewIsModal style={[styles.dialog,{maxHeight:height*0.82}]}>
        <Text accessibilityRole="header" style={styles.title}>Some items are unavailable</Text>
        <Text style={styles.subtitle}>These unavailable items have been removed from your basket.</Text>
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent} bounces={false} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionTitle}>Items out of stock</Text>
          {items.map(item=><RemovedProduct key={item.id} item={item}/>)}
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={onDismiss} style={styles.button}><Text style={styles.buttonText}>Back to basket</Text></Pressable>
      </View>
    </View>
  </Modal>;
}
const styles=StyleSheet.create({
  backdrop:{flex:1,justifyContent:'center',paddingHorizontal:24,paddingVertical:30,backgroundColor:'rgba(13,17,23,0.46)'},
  dialog:{width:'100%',maxWidth:520,alignSelf:'center',borderRadius:20,padding:14,backgroundColor:'#F0F0F6'},
  title:{fontFamily:APP_FONT.bold,fontSize:20,lineHeight:26,color:'#191D25'},
  subtitle:{fontFamily:APP_FONT.medium,fontSize:13,lineHeight:19,color:'#656872',marginTop:4,marginBottom:18},
  list:{flexGrow:0,flexShrink:1,borderRadius:22,backgroundColor:'#FFFFFF'},listContent:{padding:14,gap:22},
  sectionTitle:{fontFamily:APP_FONT.bold,fontSize:16,lineHeight:22,color:'#191D25'},
  row:{flexDirection:'row',alignItems:'center',gap:12,paddingBottom:6},
  photo:{width:58,height:76,borderRadius:10,backgroundColor:'#F5F5F7',alignItems:'center',justifyContent:'center'},image:{width:50,height:68,opacity:0.48},
  details:{flex:1,minWidth:0,gap:3},name:{fontFamily:APP_FONT.semibold,fontSize:15,lineHeight:19,color:'#191D25'},
  weight:{fontFamily:APP_FONT.regular,fontSize:12,lineHeight:17,color:'#92959A'},favourite:{fontFamily:APP_FONT.medium,fontSize:12,lineHeight:18,color:'#92959A',textDecorationLine:'underline',textDecorationStyle:'dashed',marginTop:3},
  statusAndPrice:{alignItems:'flex-end',gap:8,maxWidth:'34%'},stock:{borderWidth:1,borderColor:'#D5D5DE',borderRadius:9,paddingHorizontal:6,paddingVertical:8},stockText:{fontFamily:APP_FONT.medium,fontSize:12,lineHeight:16,color:'#ACAFB5'},prices:{flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-end',gap:2},
  button:{marginTop:18,borderRadius:14,backgroundColor:'#02080C',paddingVertical:17,alignItems:'center'},buttonText:{fontFamily:APP_FONT.semibold,fontSize:18,lineHeight:23,color:'#FFFFFF'},
});
