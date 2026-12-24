import { render } from '@testing-library/react-native';
import { LocationSelectionSheet } from '../src/screens/location/selection/LocationSelectionSheet';
import { AddressDetailsSheet } from '../src/screens/address/details/AddressDetailsSheet';
let mockFocused=true;
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocused}));
jest.mock('react-native-keyboard-controller',()=>({KeyboardAvoidingView:jest.requireActual('react-native').View,KeyboardAwareScrollView:jest.requireActual('react-native').ScrollView,useKeyboardState:()=>false}));
beforeEach(()=>{mockFocused=true;});
it.each([
 {name:'location selection',id:'location-selection-overlay',element:()=> <LocationSelectionSheet search={null} onClose={jest.fn()}>{null}</LocationSelectionSheet>},
 {name:'address details',id:'address-details-overlay',element:()=> <AddressDetailsSheet canSave saving={false} onSave={jest.fn()} onBack={jest.fn()}>{null}</AddressDetailsSheet>},
])('removes the $name touch surface when navigation leaves the sheet',async({id,element})=>{
 const view=await render(element());expect(view.getByTestId(id)).toBeTruthy();
 mockFocused=false;await view.rerender(element());expect(view.queryByTestId(id)).toBeNull();
 mockFocused=true;await view.rerender(element());expect(view.getByTestId(id)).toBeTruthy();
});
