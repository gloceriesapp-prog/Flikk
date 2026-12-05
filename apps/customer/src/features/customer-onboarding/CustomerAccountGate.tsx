import type { ReactNode } from 'react';
import type { CustomerOnboardingState } from './api';
import { CustomerOnboardingNavigator } from './CustomerOnboardingNavigator';
import { ProfileSetupStatus } from './components/ProfileSetupStatus';

export function CustomerAccountGate({ state, failed, onRetry, children }: {
  state?: CustomerOnboardingState;
  failed: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (!state) return <ProfileSetupStatus failed={failed} onRetry={onRetry} />;
  if (state.required) return <CustomerOnboardingNavigator step={state.step === 'age' ? 'age' : 'name'} />;
  return children;
}
