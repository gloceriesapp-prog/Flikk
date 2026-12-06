import {HEADER_COLORS,headerColorFor,headerStripColor} from '../src/screens/home/header-theme/homeHeaderTheme';
import {HOME_TAB_PALETTES,headerLuminance,headerForegroundFor,paletteForHeaderColor} from '../src/screens/home/header-theme/homeHeaderPalette';
import {gradientForTabName} from '../src/screens/home/data/categoryHeaderGradients';
jest.mock('react-native-reanimated',()=>({}));
const contrast=(a:string,b:string)=>{const values=[headerLuminance(a),headerLuminance(b)].sort((x,y)=>y-x);return (values[0]+0.05)/(values[1]+0.05);};
it.each([
 ['All','#CFE4FF','#1F5FD6','#F2F7FF'],
 ['Grocery','#FBE7A8','#7F5A00','#FFFAEB'],
 ['Fresh','#CBEFD3','#16793F','#F1FBF3'],
 ['Non Veg','#C3ECEA','#0B6F6B','#EFFAF9'],
 ['Dairy','#DCE0FB','#4148C2','#F5F6FF'],
 ['Sweets','#FFD9BC','#A84A08','#FFF5EC'],
])('uses the supplied %s header, accent and section tint',(name,header,accent,sectionTint)=>{
 expect(headerColorFor({udupi:false,preorder:false,tabName:name})).toBe(header);
 expect(paletteForHeaderColor(header)).toEqual({header,accent,sectionTint});
 expect(gradientForTabName(name).colors).toEqual([header,header,header,header]);
 expect(headerStripColor(header)).toBe(sectionTint);
});
it('keeps text and selected accents legible on the pale surfaces',()=>{
 for(const palette of Object.values(HOME_TAB_PALETTES)){
  expect(contrast(palette.header,headerForegroundFor(palette.header))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(palette.accent,'#FFFFFF')).toBeGreaterThanOrEqual(4.5);
 }
});
it('keeps Udupi, pre-order and the saved Christmas colour precedence',()=>{
 const input={udupi:false,preorder:false,tabName:'Christmas',tabKey:'festivals',tabHeaderColor:'#76090F'};
 expect(headerColorFor(input)).toBe('#76090F');
 expect(headerForegroundFor('#76090F')).toBe('#FFFFFF');
 expect(gradientForTabName('Christmas','#76090F').colors).toEqual(['#76090F','#76090F','#76090F','#76090F']);
 expect(headerColorFor({...input,udupi:true})).toBe(HEADER_COLORS.udupi);
 expect(headerColorFor({...input,preorder:true})).toBe(HEADER_COLORS.preorder);
});
it('resolves translated titles by stable keys and common meat aliases',()=>{
 expect(headerColorFor({udupi:false,preorder:false,tabName:'ದಿನಸಿ',tabKey:'grocery'})).toBe('#FBE7A8');
 for(const name of ['Non-Veg','non_veg','Meat & Fish','Chicken'])expect(headerColorFor({udupi:false,preorder:false,tabName:name})).toBe('#C3ECEA');
 expect(headerColorFor({udupi:false,preorder:false,tabName:'Dairy',tabKey:'grocery'})).toBe('#DCE0FB');
 expect(headerColorFor({udupi:false,preorder:false})).toBe('#CFE4FF');
});

it('uses gold for Udupi with dark text and the same legacy header fallback', () => {
 expect(HEADER_COLORS.udupi).toBe('#FFC93C');
 expect(headerForegroundFor(HEADER_COLORS.udupi)).toBe('#101C10');
 expect(gradientForTabName('udupi').colors).toEqual(Array(4).fill('#FFC93C'));
 expect(contrast(HEADER_COLORS.udupi,headerForegroundFor(HEADER_COLORS.udupi))).toBeGreaterThanOrEqual(4.5);
});
