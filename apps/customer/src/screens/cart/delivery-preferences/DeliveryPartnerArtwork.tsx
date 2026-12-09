import Svg,{Circle,Path,Rect} from 'react-native-svg';
export function DeliveryPartnerArtwork(){
 return <Svg width={72} height={80} viewBox="0 0 72 80" accessible={false}>
  <Circle cx={37} cy={32} r={31} fill="#FFF0DE"/>
  <Path d="M12 30c-7-8-11 3 0 9 11-6 7-17 0-9ZM61 14c-5-6-8 2 0 6 8-4 5-12 0-6Z" fill="#F69AB5"/>
  <Path d="M23 24c0-19 28-19 28 0v13H23Z" fill="#FFCE32"/>
  <Rect x={25} y={22} width={24} height={21} rx={8} fill="#485266"/>
  <Path d="M30 29q3-4 6 0m3 0q3-4 6 0m-12 6q4 5 8 0" stroke="#FFE15A" strokeWidth={1.8} fill="none" strokeLinecap="round"/>
  <Path d="M24 43q12-7 25 0l8 30H17Z" fill="#485266"/>
  <Rect x={24} y={46} width={26} height={30} rx={5} fill="#F81947"/>
  <Path d="M32 51v-5a5 5 0 0 1 10 0v5m-10 9q5 7 10 0" stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round"/>
 </Svg>;
}
