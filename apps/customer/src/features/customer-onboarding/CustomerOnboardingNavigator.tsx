import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { screenBoundary } from '../../components/ErrorBoundary';
import { CustomerNameScreen } from './screens/CustomerNameScreen';

export type CustomerOnboardingParamList = { CustomerName: undefined };
const Stack = createNativeStackNavigator<CustomerOnboardingParamList>();
export function CustomerOnboardingNavigator() {
  return <Stack.Navigator initialRouteName="CustomerName" screenOptions={{ headerShown: false }} screenLayout={screenBoundary}>
    <Stack.Screen name="CustomerName" component={CustomerNameScreen} />
  </Stack.Navigator>;
}
