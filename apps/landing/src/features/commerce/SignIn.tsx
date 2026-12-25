'use client';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { commerceApi } from './api';
import { notifySessionChanged } from './auth/sessionEvents';
import type { Account, Onboarding } from './types';
/** The ten digits, however the number was typed or autofilled. */
function nationalNumber(value: string) {
  const digits = value.replace(/\D/g, '');
  return (digits.length > 10 && digits.startsWith('91') ? digits.slice(2) : digits).slice(0, 10);
}
export function SignIn({
  onSignedIn,
  initialProfile,
  title = 'Sign in to continue',
}: {
  title?: ReactNode;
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
    [age, setAge] = useState(''),
    [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  async function resend() {
    if (busy || cooldown > 0) return;
    setBusy(true);
    setError('');
    try {
      await commerceApi('/auth/otp/request', { method: 'POST', body: { phone } });
      setCode('');
      setCooldown(60);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not resend the code.');
    } finally {
      setBusy(false);
    }
  }
  async function complete() {
    const state = await commerceApi<Onboarding>('/auth/customer-onboarding');
    if (state.required) {
      setProfile(state);
      return;
    }
    const account = await commerceApi<Account>('/auth/me');
    notifySessionChanged();
    onSignedIn(account);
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
        setCooldown(60);
      } else {
        await commerceApi('/auth/otp/verify', { method: 'POST', body: { phone, code } });
        notifySessionChanged();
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
          : title}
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
            <span className="web-phone">
              <span aria-hidden="true">+91</span>
              <input
                required
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10-digit mobile number"
                pattern="[0-9]{10}"
                disabled={sent}
                value={phone}
                onChange={(e) => setPhone(nationalNumber(e.target.value))}
              />
            </span>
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
      <button className="web-primary" disabled={busy || (!profile && !sent && (cooldown > 0 || phone.length !== 10))}>
        {busy
          ? 'Please wait…'
          : profile
            ? 'Continue'
            : sent
              ? 'Verify and continue'
              : cooldown > 0
                ? `Send OTP in ${cooldown}s`
                : 'Send OTP'}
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
          Change number
        </button>
      )}
      {sent && !profile && (
        <button type="button" className="web-link" disabled={busy || cooldown > 0} onClick={resend}>
          {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        </button>
      )}

      <small>
        By continuing, you agree to our <a href="/terms">Terms</a> and{' '}
        <a href="/privacy">Privacy Policy</a>.
      </small>
    </form>
  );
}
