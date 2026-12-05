import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { apiRequest, ApiError } from '../src/api/client';
import { useAuthStore } from '../src/store/useAuthStore';
import { CustomerNameScreen } from '../src/features/customer-onboarding/screens/CustomerNameScreen';
import { CustomerAgeScreen } from '../src/features/customer-onboarding/screens/CustomerAgeScreen';
import { onboardingKey, type CustomerOnboardingState } from '../src/features/customer-onboarding/api';
import type { CustomerOnboardingParamList } from '../src/features/customer-onboarding/CustomerOnboardingNavigator';
import { AccountDetailsCard } from '../src/screens/profile/components/AccountDetailsCard';
import { useProfile } from '../src/screens/profile/useProfile';

jest.mock('../src/api/client', () => ({ apiRequest: jest.fn(), ApiError: jest.requireActual('@gloceries/shared').ApiError }));
jest.mock('../src/components/ScreenStatusBar', () => ({ ScreenStatusBar: () => null }));

const api = jest.mocked(apiRequest);
let saved: CustomerOnboardingState;
let client: QueryClient;
const navigate = jest.fn();
const popTo = jest.fn();
const nameProps = { navigation: { navigate } } as unknown as NativeStackScreenProps<CustomerOnboardingParamList, 'CustomerName'>;
const ageProps = { navigation: { popTo } } as unknown as NativeStackScreenProps<CustomerOnboardingParamList, 'CustomerAge'>;
function ProfileCheck() {
  const profile = useProfile();
  return profile.data ? <AccountDetailsCard profile={profile.data} /> : null;
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ customerId: 'customer-a', accessToken: 'test-session', sessionEpoch: 1 });
  saved = { required: true, step: 'name', name: null, age: null };
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  client.setQueryData(onboardingKey('customer-a'), saved);
  api.mockImplementation(async (path, options) => {
    if (path === '/auth/me') return { phone: '+919876543210', name: saved.name, is_approved: false, has_store: false } as never;
    if (options?.method === 'PATCH') {
      const patch = options.body as { name?: string; age?: number };
      saved = patch.name ? { ...saved, name: patch.name, step: 'age' } : { ...saved, age: patch.age!, required: false, step: 'complete' };
    }
    return saved as never;
  });
});
afterEach(() => client.clear());

it('saves name, advances to age, completes setup and displays the name in Profile', async () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const name = await render(<CustomerNameScreen {...nameProps} />, { wrapper });
  await fireEvent.changeText(name.getByLabelText('Your name'), '  Asha Rao  ');
  await fireEvent.press(name.getByLabelText('Continue'));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('CustomerAge'));
  expect(saved.name).toBe('Asha Rao');
  await name.unmount();

  const age = await render(<CustomerAgeScreen {...ageProps} />, { wrapper });
  await fireEvent.changeText(age.getByLabelText('Your age'), '2.5');
  expect(age.getByLabelText('Let’s get started').props.accessibilityState.disabled).toBe(true);
  await fireEvent.changeText(age.getByLabelText('Your age'), '25');
  await fireEvent.press(age.getByLabelText('Let’s get started'));
  await waitFor(() => expect(client.getQueryData(onboardingKey('customer-a'))).toMatchObject({ required: false, age: 25 }));
  await age.unmount();

  const profile = await render(<ProfileCheck />, { wrapper });
  expect(await profile.findByText('Asha Rao')).toBeTruthy();
});
it('keeps the entered name on failure and lets the user retry without another OTP', async () => {
  api.mockRejectedValueOnce(new ApiError(503, 'UNAVAILABLE', 'Please retry.'));
  const view = await render(<CustomerNameScreen {...nameProps} />, { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  await fireEvent.changeText(view.getByLabelText('Your name'), 'Asha');
  await fireEvent.press(view.getByLabelText('Continue'));
  expect(await view.findByText('Please retry.')).toBeTruthy();
  expect(view.getByLabelText('Your name').props.value).toBe('Asha');
  expect(navigate).not.toHaveBeenCalled();
  await fireEvent.press(view.getByLabelText('Continue'));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('CustomerAge'));
});
