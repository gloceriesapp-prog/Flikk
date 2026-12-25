// Sign-in replaces the query cache (accountCache.ts). The root navigator must
// follow the new one, or finishing the name step never opens the app.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Pressable, Text } from 'react-native';
import { accountQueryClient, resetAccountData } from '../src/features/account-session/accountCache';
import { onboardingKey } from '../src/features/customer-onboarding/api';
import { RootNavigator } from '../src/navigation/RootNavigator';
import { useAuthStore } from '../src/store/useAuthStore';

jest.mock('../src/features/customer-onboarding/api', () => ({
  ...jest.requireActual('../src/features/customer-onboarding/api'),
  fetchCustomerOnboarding: jest.fn(async () => ({ required: true, step: 'name', name: null, age: null })),
}));
jest.mock('../src/features/customer-onboarding/CustomerOnboardingNavigator', () => ({
  CustomerOnboardingNavigator: () => <MockNameStep />,
}));
jest.mock('../src/navigation/AppNavigator', () => ({ AppNavigator: () => <MockText>app home</MockText> }));
jest.mock('../src/navigation/AuthNavigator', () => ({ AuthNavigator: () => <MockText>log in</MockText> }));
jest.mock('../src/components/StartupWelcome', () => ({
  StartupWelcome: ({ onFinished }: { onFinished: () => void }) => <MockWelcome onFinished={onFinished} />,
}));
jest.mock('../src/api/deliverySettings', () => ({ useDeliverySettingsSync: () => undefined }));
jest.mock('../src/features/notifications/useNotifications', () => ({ useNotifications: () => undefined }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  NavigationContainer: ({ children }: { children: unknown }) => children,
}));

function MockText({ children }: { children: string }) { return <Text>{children}</Text>; }
function MockWelcome({ onFinished }: { onFinished: () => void }) {
  return <Pressable onPress={onFinished}><Text>welcome</Text></Pressable>;
}
// Stands in for CustomerNameScreen: a successful save writes to the current cache.
function MockNameStep() {
  const client = useQueryClient();
  const id = useAuthStore.getState().customerId;
  return <Pressable onPress={() => client.setQueryData(onboardingKey(id), { required: false, step: 'complete', name: 'A', age: null })}>
    <Text>name step</Text>
  </Pressable>;
}
function Harness() {
  useAuthStore(state => state.sessionEpoch);
  useAuthStore(state => state.customerId);
  return <QueryClientProvider client={accountQueryClient()}><RootNavigator /></QueryClientProvider>;
}

it('opens the app after the name step when the person signed in during this run', async () => {
  useAuthStore.setState({ accessToken: null, customerId: null, isGuest: false, isHydrated: true, hydrate: async () => undefined });
  const { useLocationStore } = jest.requireActual('../src/store/useLocationStore');
  useLocationStore.setState({ isHydrated: true, hydrate: async () => undefined });
  await render(<Harness />);
  await fireEvent.press(await screen.findByText('welcome'));
  expect(await screen.findByText('log in')).toBeTruthy();

  // What setSession does: new cache first, then the new identity.
  await act(async () => {
    resetAccountData();
    useAuthStore.setState({ customerId: '11111111-1111-4111-8111-111111111111', accessToken: 'token', sessionEpoch: 1 });
  });
  await fireEvent.press(await screen.findByText('name step'));
  expect(await screen.findByText('app home')).toBeTruthy();
});
