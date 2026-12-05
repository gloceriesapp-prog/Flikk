'use client';
import { useState, type FormEvent } from 'react';
import { commerceApi } from './api';
import type { Account, Onboarding } from './types';
export function SignIn({
  onSignedIn,
  initialProfile,
}: {
  initialProfile?: Onboarding | null;
  onSignedIn: (account: Account) => void;
}) {
  const [phone, setPhone] = useState(''),
    [code, setCode] = useState(''),
    [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [profile, setProfile] = useState<Onboarding | null>(initialProfile ?? null),
    [name, setName] = useState(''),
    [age, setAge] = useState('');
  async function complete() {
    const state = await commerceApi<Onboarding>('/auth/customer-onboarding');
    if (state.required) {
      setProfile(state);
      return;
    }
    onSignedIn(await commerceApi<Account>('/auth/me'));
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (profile) {
        await commerceApi('/auth/customer-onboarding', {
          method: 'PATCH',
          body: profile.step === 'name' ? { name } : { age: Number(age) },
        });
        await complete();
      } else if (!sent) {
        await commerceApi('/auth/otp/request', { method: 'POST', body: { phone } });
        setSent(true);
      } else {
        await commerceApi('/auth/otp/verify', { method: 'POST', body: { phone, code } });
        await complete();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="web-panel web-form" onSubmit={submit}>
      <p className="web-eyebrow">Your Gloceries account</p>
      <h1>
        {profile
          ? profile.step === 'name'
            ? 'What should we call you?'
            : 'A little about you'
          : 'Sign in to continue'}
      </h1>
      <p>Use the same phone number as the customer app. Your addresses and orders stay together.</p>
      {profile ? (
        profile.step === 'name' ? (
          <label>
            Your name
            <input
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        ) : (
          <label>
            Age
            <input
              required
              type="number"
              min="1"
              max="120"
              value={age}
              onChange={(e) => setAge(e.target.value)}
            />
          </label>
        )
      ) : (
        <>
          <label>
            Mobile number
            <input
              required
              type="tel"
              autoComplete="tel-national"
              placeholder="10-digit mobile number"
              pattern="(?:\+91|91)?[0-9]{10}"
              disabled={sent}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^+0-9]/g, ''))}
            />
          </label>
          {sent && (
            <label>
              Verification code
              <input
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </label>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="web-error">
          {error}
        </p>
      )}
      <button className="web-primary" disabled={busy}>
        {busy ? 'Please wait…' : profile ? 'Continue' : sent ? 'Verify and continue' : 'Send OTP'}
      </button>
      {sent && !profile && (
        <button
          type="button"
          className="web-link"
          onClick={() => {
            setSent(false);
            setCode('');
          }}
        >
          Change number / resend code
        </button>
      )}
      <small>
        By continuing, you agree to our <a href="/terms">Terms</a> and{' '}
        <a href="/privacy">Privacy Policy</a>.
      </small>
    </form>
  );
}
