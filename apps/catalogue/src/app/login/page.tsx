'use client';

// Enter your editor email, get a 6-digit code there, sign in. This browser
// remembers the email, so next time the code is sent as soon as the page opens
// (the admin dashboard's flow).

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const REMEMBER = 'catalogue.email';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const autoSent = useRef(false);

  async function sendCode(to: string) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: to }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Could not send the code.');
      setSentTo(data.sentTo);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Returning editor on this browser: send their code straight away, once.
  useEffect(() => {
    if (autoSent.current) return;
    autoSent.current = true;
    let saved = '';
    try { saved = localStorage.getItem(REMEMBER) ?? ''; } catch { /* private mode */ }
    if (saved) Promise.resolve().then(() => { setEmail(saved); return sendCode(saved); });
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!sentTo) return sendCode(email);
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, code }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'That code is incorrect.');
      try { localStorage.setItem(REMEMBER, email.trim().toLowerCase()); } catch { /* private mode */ }
      router.replace('/');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setCode('');
      setBusy(false);
    }
  }

  function changeEmail() {
    try { localStorage.removeItem(REMEMBER); } catch { /* private mode */ }
    setSentTo(null);
    setCode('');
    setError('');
  }

  const field = 'mt-6 h-12 w-full rounded-lg border border-line bg-surface px-4 outline-none placeholder:text-muted focus:border-fg';

  return (
    <main className="flex min-h-dvh items-center justify-center px-5">
      <form onSubmit={submit} className="w-full max-w-sm">
        <p className="text-sm font-medium text-muted">Gloceries</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Catalogue sign-in</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {sentTo
            ? <>If <span className="text-fg">{sentTo}</span> is an editor account, a 6-digit code is on its way. It expires in 10 minutes.</>
            : busy ? 'Sending your sign-in code…' : 'Enter your editor email to get a sign-in code.'}
        </p>

        {sentTo ? (
          <input inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required autoFocus maxLength={6} value={code} placeholder="000000"
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-label="Sign-in code"
            className={`${field} tabular h-14 text-center text-2xl font-semibold tracking-[0.4em]`} />
        ) : (
          <input type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@gmail.com" aria-label="Email" className={field} />
        )}

        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}

        <button disabled={busy || (!!sentTo && code.length !== 6)} className="mt-4 h-12 w-full rounded-lg bg-fg font-semibold text-black disabled:opacity-30">
          {busy ? 'Please wait…' : sentTo ? 'Sign in' : 'Send code'}
        </button>
        {sentTo && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => sendCode(email)} disabled={busy} className="h-11 rounded-lg border border-line text-sm text-muted disabled:opacity-40">Resend code</button>
            <button type="button" onClick={changeEmail} disabled={busy} className="h-11 rounded-lg border border-line text-sm text-muted disabled:opacity-40">Change email</button>
          </div>
        )}
      </form>
    </main>
  );
}
