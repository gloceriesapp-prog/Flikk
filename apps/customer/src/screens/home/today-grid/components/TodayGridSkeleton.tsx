import {View,useWindowDimensions} from 'react-native';
import {bentoCarouselMetrics} from '../carousel/carouselLayout';
export function TodayGridSkeleton(){const {width}=useWindowDimensions();const {panelWidth,inset}=bentoCarouselMetrics(width);
 return <View testID="today-grid-skeleton" accessibilityLabel="Loading today’s picks" style={{paddingTop:16,paddingBottom:24,paddingHorizontal:inset,backgroundColor:'#FFFFFF'}}>
  <View style={{height:Math.round(panelWidth*1.48),borderRadius:22,backgroundColor:'#E9F3EF',padding:8,gap:6}}><View style={{height:64}}/>{[0,1,2].map(i=><View key={i} style={{height:81,borderRadius:17,backgroundColor:'#F6F6F4'}}/>)}</View>
 </View>;
}
