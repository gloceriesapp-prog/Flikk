"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { account, type AccountError } from "@/lib/accountClient";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// One page, like the app: required name, optional email. The backend
// validates again (PATCH /auth/customer-onboarding).
export function ProfileSetup({ next, name: initialName, email: initialEmail }: { next: string; name: string; email: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validName = name.trim().length > 0 && name.trim().length <= 100;
  const validEmail = !email.trim() || EMAIL.test(email.trim());

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validName || !validEmail || busy) return;
    setBusy(true);
    setError(null);
    try {
      await account("auth/customer-onboarding", { name: name.trim(), email: email.trim() || null }, "PATCH");
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError((err as AccountError).message);
      setBusy(false);
    }
  };

  const field = "mt-1.5 h-12 w-full rounded-xl border border-line px-3.5 text-[15px] outline-none focus:border-action";
  return (
    <main className="min-h-dvh bg-white px-5 pt-10">
      <h1 className="text-[24px] leading-[30px] font-extrabold">Welcome to Gloceries</h1>
      <p className="mt-1 text-[14px] text-ink-3">Tell us your name so shops and riders know who the order is for.</p>
      <form onSubmit={save} className="mt-6 space-y-4">
        <label className="block text-[13px] font-semibold text-ink-3">
          Your name
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} autoFocus />
        </label>
        <label className="block text-[13px] font-semibold text-ink-3">
          Email (optional, for receipts)
          <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} />
        </label>
        {!validEmail && <p className="text-[13px] font-semibold text-danger">Enter a valid email address, or leave it blank.</p>}
        {error && <p role="alert" className="text-[13px] font-semibold text-danger">{error}</p>}
        <button type="submit" disabled={!validName || !validEmail || busy} className="press h-12 w-full rounded-xl bg-action text-[15px] font-bold text-white disabled:bg-ink/20">
          {busy ? "Saving…" : "Continue"}
        </button>
      </form>
    </main>
  );
}
