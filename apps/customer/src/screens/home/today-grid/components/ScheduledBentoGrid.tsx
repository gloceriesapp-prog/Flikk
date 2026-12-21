import { BENTO_BACKGROUND, BENTO_HERO_BACKGROUND, BENTO_CARD_BACKGROUND, BENTO_CARD_BORDER } from './bentoPalette';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { AppImage } from '../../../../components/AppImage';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { APP_FONT } from '../../../../theme/fonts';
import type { GridCard } from '../api';

const money=(value:number)=>`₹${Number.isInteger(value)?value.toLocaleString('en-IN'):value.toFixed(2)}`;
function artwork(card:GridCard) {
  return card.imageUrl ? [card.imageUrl] : card.imageUrl === null ? (card.products??[]).map(product=>product.imageUrl).filter(Boolean).slice(0,2) : [];
}
const badgePoints=Array.from({length:28},(_,index)=>{
 const angle=index*Math.PI/14-Math.PI/2;const radius=index%2?29:33;
 return `${36+Math.cos(angle)*radius},${36+Math.sin(angle)*radius}`;
}).join(' ');
function Tile({card,hero=false,width,height,onPress}:{card:GridCard;hero?:boolean;width:number;height:number;onPress:()=>void}) {
 const images=artwork(card);
 const product=card.imageUrl===null?card.products?.[0]:undefined;
 const price=card.price?.amount??product?.price;
 const mrp=card.price?card.price.mrp:product?.mrp;
 return <Pressable testID={hero?'today-bento-hero':`today-bento-${card.id}`} accessibilityRole="button" accessibilityLabel={`${card.title}${card.tag?`, ${card.tag}`:''}`} onPress={onPress}
  style={[styles.card,{width,height,backgroundColor:hero?BENTO_HERO_BACKGROUND:BENTO_CARD_BACKGROUND}]}>
   <Text numberOfLines={2} style={[styles.title,hero&&styles.heroTitle]}>{card.title}</Text>
   <View style={styles.photos}>
    {images.map((uri,index)=><AppImage key={`${uri}:${index}`} testID="today-photo" source={{uri}} resizeMode="contain" contentPosition="bottom center" accessible={false} style={{width:images.length>1?'55%':'100%',height:'100%',marginLeft:index?-12:0}}/>)}
   </View>
   {hero&&price!=null?<View style={styles.priceBadge}>
    <Svg width={72} height={72} style={StyleSheet.absoluteFill}><Polygon points={badgePoints} fill="#21664F" stroke="#FFFDF7" strokeWidth={2}/></Svg>
    {mrp!=null&&mrp>price&&<Text numberOfLines={1} style={styles.mrp}>{money(mrp)}</Text>}
    <Text numberOfLines={1} adjustsFontSizeToFit style={styles.price}>{money(price)}</Text>
   </View>:card.tag?<View style={[styles.tag,hero&&styles.heroTag]}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.tagText}>{card.tag}</Text></View>:null}
 </Pressable>;
}

export function scheduledBentoMetrics(width:number) {
 const inner=width-24,column=(inner-16)/3;
 const rowHeight=Math.round(column*0.94)+12;
 return {inner,column,rowHeight,heroHeight:rowHeight*2+8};
}

// Preserve the published hero and order; incomplete schedules stay usable,
// with the final odd tile spanning both right-hand columns instead of a hole.
export function ScheduledBentoGrid({cards,width,onTap}:{cards:GridCard[];width:number;onTap:(card:GridCard,position:number)=>void}) {
 const hero=cards[0];if(!hero)return null;
 const rest=cards.slice(1,5),gap=8;
 const {inner,column,rowHeight,heroHeight}=scheduledBentoMetrics(width);
 return <View testID="today-grid-bento" style={styles.grid}>
  <Tile card={hero} hero width={rest.length?column:inner} height={heroHeight} onPress={()=>onTap(hero,0)}/>
  {!!rest.length&&<View style={{width:column*2+gap,flexDirection:'row',flexWrap:'wrap',gap}}>
   {rest.map((card,index)=><Tile key={card.id} card={card} width={rest.length<=2||(rest.length===3&&index===2)?column*2+gap:column} height={rest.length===1?heroHeight:rowHeight} onPress={()=>onTap(card,index+1)}/>)}
  </View>}
 </View>;
}
const styles=StyleSheet.create({
 grid:{flexDirection:'row',gap:8,padding:12,backgroundColor:BENTO_BACKGROUND},
 card:{borderRadius:18,overflow:'hidden',paddingTop:8,borderWidth:1,borderColor:BENTO_CARD_BORDER},
 title:{fontFamily:APP_FONT.medium,fontSize:12,lineHeight:15,height:30,textAlign:'center',color:'#254C3E',paddingHorizontal:5},
 heroTitle:{fontFamily:APP_FONT.bold,fontSize:18,lineHeight:21,height:44,paddingHorizontal:6},
 photos:{flex:1,minHeight:0,flexDirection:'row',justifyContent:'center',alignItems:'flex-end',paddingHorizontal:5,paddingTop:3},
 tag:{height:19,marginHorizontal:7,borderTopLeftRadius:9,borderTopRightRadius:9,backgroundColor:'#21664F',alignItems:'center',justifyContent:'center',paddingHorizontal:3},
 heroTag:{borderRadius:10,marginBottom:8,height:24},tagText:{fontFamily:APP_FONT.medium,fontSize:9,lineHeight:12,color:'#FFFFFF',textAlign:'center'},
 priceBadge:{position:'absolute',bottom:9,right:3,width:72,height:72,justifyContent:'center',alignItems:'center',paddingHorizontal:10},mrp:{fontFamily:APP_FONT.medium,fontSize:11,lineHeight:14,color:'#E4EDE7',textDecorationLine:'line-through'},price:{fontFamily:APP_FONT.bold,fontSize:16,lineHeight:20,color:'#FFFFFF'},
});
