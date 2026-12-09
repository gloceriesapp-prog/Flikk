import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { screenBoundary } from '../../components/ErrorBoundary';
import { CustomerAgeScreen } from './screens/CustomerAgeScreen';
import { CustomerNameScreen } from './screens/CustomerNameScreen';

export type CustomerOnboardingParamList = { CustomerName: undefined; CustomerAge: undefined };
const Stack = createNativeStackNavigator<CustomerOnboardingParamList>();
export function CustomerOnboardingNavigator({ step }: { step: 'name' | 'age' }) {
  return <Stack.Navigator initialRouteName={step === 'age' ? 'CustomerAge' : 'CustomerName'} screenOptions={{ headerShown: false }} screenLayout={screenBoundary}>
    <Stack.Screen name="CustomerName" component={CustomerNameScreen} />
    <Stack.Screen name="CustomerAge" component={CustomerAgeScreen} />
  </Stack.Navigator>;
}
