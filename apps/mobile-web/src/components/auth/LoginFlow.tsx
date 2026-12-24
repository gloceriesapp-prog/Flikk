"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { normalizeMobile } from "@/lib/session";
import { Icon } from "@/components/layout/Icon";

// Backend allows one SMS per number per minute; match it so Resend never 429s.
const RESEND_SECONDS = 60;
const SENT_KEY = "gloceries.login.sent"; // { [mobile]: sentAtMs } — survives a reload
const sentAt = (mobile: string) => (JSON.parse(sessionStorage.getItem(SENT_KEY) ?? "{}") as Record<string, number>)[mobile] ?? 0;
const markSent = (mobile: string) =>
  sessionStorage.setItem(SENT_KEY, JSON.stringify({ ...JSON.parse(sessionStorage.getItem(SENT_KEY) ?? "{}"), [mobile]: Date.now() }));
const secondsUntilResend = (mobile: string) => Math.max(0, Math.ceil((sentAt(mobile) + RESEND_SECONDS * 1000 - Date.now()) / 1000));
type Step = { kind: "phone" } | { kind: "code"; mobile: string };

type Failure = { message: string; retryAfter?: number } | null;

async function post(path: string, body: object): Promise<Failure> {
  try {
    const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return null;
    const data = (await res.json().catch(() => null)) as { error?: { message?: string; retryAfter?: number } } | null;
    return { message: data?.error?.message ?? "Something went wrong. Please try again.", retryAfter: data?.error?.retryAfter };
  } catch {
    return { message: "Couldn't reach Gloceries. Check your connection." };
  }
}

// Two steps, like the app: mobile number → 6-digit SMS code. The session is
// set as httpOnly cookies by /api/auth/verify; then we go back where we were.
export function LoginFlow({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "phone" });
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [sentNote, setSentNote] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);
  const mobile = normalizeMobile(phone);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const showCodeStep = (to: string, wait: number) => {
    setStep({ kind: "code", mobile: to });
    setCode("");
    setResendIn(wait);
    requestAnimationFrame(() => codeInput.current?.focus());
  };

  // Continue / Resend. A code sent to this number in the last minute is still
  // valid (10 min), so going back and continuing reuses it instead of asking
  // the backend again (which would be rate-limited and send nothing).
  const sendCode = async (to: string, { force = false } = {}) => {
    const wait = secondsUntilResend(to);
    if (!force && wait > 0) return showCodeStep(to, wait);
    setBusy(true);
    setError(null);
    const failure = await post("/api/auth/otp", { phone: to });
    setBusy(false);
    if (failure?.retryAfter && failure.retryAfter <= 60 && sentAt(to)) {
      // Throttled but an earlier code exists: go enter that one.
      showCodeStep(to, failure.retryAfter);
      return setError(`A code was already sent. You can request a new one in ${failure.retryAfter}s.`);
    }
    if (failure) {
      if (failure.retryAfter) setResendIn(failure.retryAfter);
      return setError(failure.message);
    }
    markSent(to);
    showCodeStep(to, RESEND_SECONDS);
    setSentNote(true);
  };

  const verify = async (value: string) => {
    if (step.kind !== "code" || busy) return;
    setBusy(true);
    setError(null);
    const failure = await post("/api/auth/verify", { phone: step.mobile, code: value });
    if (failure) {
      setBusy(false);
      setCode("");
      setError(failure.message);
      codeInput.current?.focus();
      return;
    }
    // /welcome asks new customers for their name, then continues to `next`.
    router.replace(`/welcome?next=${encodeURIComponent(next)}`);
    router.refresh();
  };

  const onCode = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (error) setError(null);
    setSentNote(false);
    if (digits.length === 6) void verify(digits);
  };

  const back = () => (step.kind === "code" ? (setStep({ kind: "phone" }), setError(null)) : router.back());

  return (
    <main className="min-h-dvh bg-white">
      <section className="bg-mist px-4 pt-3 pb-6">
        <button type="button" onClick={back} aria-label="Back" className="grid h-10 w-10 -translate-x-2 place-items-center">
          <Icon name="back" size={22} />
        </button>
        <h1 className="mt-8 text-[26px] leading-8 font-extrabold tracking-[-0.03em]">
          {step.kind === "phone" ? "Login or sign up" : "Verify your number"}
        </h1>
        <p className="mt-1.5 text-[14.5px] leading-5 text-ink-3">
          {step.kind === "phone" ? (
            "Enter your mobile number to continue"
          ) : (
            <>
              Enter the 6-digit code sent to <b className="text-ink">+91 {step.mobile}</b>
            </>
          )}
        </p>
      </section>

      <div className="px-4 pt-6">
        {step.kind === "phone" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (mobile && !busy) void sendCode(mobile);
            }}
          >
            <label htmlFor="phone" className="text-[12px] font-bold tracking-[0.04em] text-ink-3 uppercase">
              Mobile number
            </label>
            <div className={`mt-2 flex h-14 items-center gap-2 rounded-xl border px-4 focus-within:border-action ${error ? "border-danger" : "border-line"}`}>
              <span className="text-[17px] font-semibold">🇮🇳 +91</span>
              <span className="h-6 w-px bg-line" />
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                autoFocus
                maxLength={14}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/[^\d\s+-]/g, ""));
                  if (error) setError(null);
                }}
                placeholder="98765 43210"
                className="min-w-0 flex-1 bg-transparent text-[17px] font-semibold tracking-[0.02em] outline-none placeholder:font-normal placeholder:text-ink-4"
              />
            </div>
            {error && <p role="alert" className="mt-2 text-[13px] font-semibold text-danger">{error}</p>}
            <button
              type="submit"
              disabled={!mobile || busy}
              className="press mt-6 h-[52px] w-full rounded-xl bg-action text-[16px] font-bold text-white disabled:bg-ink/15 disabled:text-ink-4"
            >
              {busy ? "Sending code…" : "Continue"}
            </button>
            <p className="mt-4 text-[12.5px] leading-[18px] text-ink-3">
              By continuing, you agree to our{" "}
              <a href="https://gloceries.com/terms" className="font-semibold text-ink underline-offset-2 hover:underline">Terms</a> and{" "}
              <a href="https://gloceries.com/privacy" className="font-semibold text-ink underline-offset-2 hover:underline">Privacy Policy</a>.
            </p>
          </form>
        ) : (
          <div>
            <label htmlFor="otp" className="sr-only">6-digit code</label>
            {/* One real input (so SMS autofill and paste work) under six display boxes. */}
            <div className="relative" onClick={() => codeInput.current?.focus()}>
              <input
                ref={codeInput}
                id="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                value={code}
                disabled={busy}
                onChange={(e) => onCode(e.target.value)}
                className="absolute inset-0 z-10 h-full w-full opacity-0"
              />
              <div className="grid grid-cols-6 gap-2" aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <span
                    key={i}
                    className={`grid h-14 place-items-center rounded-xl border text-[22px] font-bold ${
                      error ? "border-danger" : i === code.length && !busy ? "border-action ring-2 ring-action/15" : "border-line"
                    }`}
                  >
                    {code[i] ?? ""}
                  </span>
                ))}
              </div>
            </div>
            {error && <p role="alert" className="mt-3 text-[13px] font-semibold text-danger">{error}</p>}
            {busy && <p className="mt-3 text-[13px] font-semibold text-ink-3">Verifying…</p>}
            {sentNote && !error && !busy && (
              <p role="status" className="mt-3 text-[13px] font-semibold text-success">Code sent by SMS. It can take up to a minute to arrive.</p>
            )}

            <div className="mt-6 flex items-center justify-between text-[14px]">
              <button type="button" onClick={back} className="font-semibold text-action">Change number</button>
              {resendIn > 0 ? (
                <span className="text-ink-3">Resend code in 0:{String(resendIn).padStart(2, "0")}</span>
              ) : (
                <button type="button" disabled={busy} onClick={() => void sendCode(step.mobile, { force: true })} className="font-bold text-action">
                  Resend code
                </button>
              )}
            </div>
          </div>
        )}

        <Link href="/" className="mt-10 block text-center text-[13.5px] font-semibold text-ink-3">
          Skip for now
        </Link>
      </div>
    </main>
  );
}
