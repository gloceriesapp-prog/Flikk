import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { CustomerAccountGate } from '../src/features/customer-onboarding/CustomerAccountGate';
import { parseCustomerOnboarding } from '../src/features/customer-onboarding/api';

jest.mock('../src/features/customer-onboarding/CustomerOnboardingNavigator', () => {
  const MockText = jest.requireActual('react-native').Text;
  return { CustomerOnboardingNavigator: ({ step }: { step: string }) => <MockText>Setup: {step}</MockText> };
});

it('keeps existing and completed accounts in the normal app', async () => {
  const view = await render(<CustomerAccountGate state={{ required: false, step: 'complete', name: null, age: null }} failed={false} onRetry={jest.fn()}><Text>Normal app</Text></CustomerAccountGate>);
  expect(view.getByText('Normal app')).toBeTruthy();
  expect(view.queryByText('Setup: name')).toBeNull();
});
it('removes the icon loader immediately once the account is ready', async () => {
  const view = await render(<CustomerAccountGate failed={false} onRetry={jest.fn()}><Text>Normal app</Text></CustomerAccountGate>);
  expect(view.getByRole('progressbar')).toBeTruthy();
  await view.rerender(<CustomerAccountGate state={{ required: false, step: 'complete', name: null, age: null }} failed={false} onRetry={jest.fn()}><Text>Normal app</Text></CustomerAccountGate>);
  expect(view.queryByRole('progressbar')).toBeNull();
  expect(view.getByText('Normal app')).toBeTruthy();
});
it.each(['name', 'age'] as const)('keeps an unfinished new account in the %s step', async step => {
  const view = await render(<CustomerAccountGate state={{ required: true, step, name: step === 'age' ? 'Asha' : null, age: null }} failed={false} onRetry={jest.fn()}><Text>Normal app</Text></CustomerAccountGate>);
  expect(view.getByText(`Setup: ${step}`)).toBeTruthy();
  expect(view.queryByText('Normal app')).toBeNull();
});
it('does not enter the app on a failed account lookup and provides retry', async () => {
  const retry = jest.fn();
  const view = await render(<CustomerAccountGate failed onRetry={retry}><Text>Normal app</Text></CustomerAccountGate>);
  expect(view.queryByText('Normal app')).toBeNull();
  await fireEvent.press(view.getByLabelText('Retry account setup'));
  expect(retry).toHaveBeenCalledTimes(1);
});
it.each([{}, null, { required: false }, { required: true, step: 'complete', name: null, age: null }, { required: true, step: 'age', name: null, age: null }])('rejects malformed server state instead of bypassing setup', value => {
  expect(() => parseCustomerOnboarding(value)).toThrow();
});

it('a stalled or failed account load offers Retry and Sign out, never an endless spinner', async () => {
  const retry = jest.fn(); const signOut = jest.fn();
  const view = await render(<CustomerAccountGate failed onRetry={retry} onSignOut={signOut}><Text>Normal app</Text></CustomerAccountGate>);
  await fireEvent.press(view.getByRole('button', { name: 'Retry account setup' }));
  await fireEvent.press(view.getByText('Sign out'));
  expect(retry).toHaveBeenCalled(); expect(signOut).toHaveBeenCalled();
  expect(view.queryByText('Normal app')).toBeNull();
});
