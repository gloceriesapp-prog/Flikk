"use client";

// Phone step on /join/<CODE>. A valid number is saved as a lead (the backend
// credits the inviter only if this number later signs up as a NEW customer).
// Normal mode then opens the store; assist mode (promoter's phone) clears the
// field for the next customer. The 3-step strip tells the visitor exactly
// where they are: number -> app -> sign up with the same number.
import { useEffect, useRef, useState } from "react";
import { isMobile, prettyPhone, tenDigits } from "@/lib/affiliatePhone";

const BTN =
  "group flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#2B6BFF] to-[#155DFC] text-[16px] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(21,93,252,0.75),inset_0_1px_0_rgba(255,255,255,0.18)] transition active:scale-[0.99] disabled:opacity-60";

const STEPS = ["Your number", "Get the app", "Sign up"] as const;

function Steps({ current }: { current: 0 | 1 }) {
  return (
    <ol className="grid grid-cols-3" aria-label="Steps to join">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="relative flex flex-col items-center gap-1.5 text-center" aria-current={active ? "step" : undefined}>
            {i < STEPS.length - 1 && (
              <span aria-hidden className={`absolute left-[calc(50%+18px)] right-[calc(-50%+18px)] top-3 h-px ${done ? "bg-[#155DFC]" : "bg-[#E6E9EF]"}`} />
            )}
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums ${
                done || active ? "bg-[#155DFC] text-white" : "bg-[#EEF1F5] text-[#8A919E]"
              } ${active ? "ring-4 ring-[#155DFC]/15" : ""}`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={`text-[12px] leading-tight ${active ? "font-semibold text-[#0B1220]" : "text-[#8A919E]"}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Arrow() {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" className="transition-transform group-hover:translate-x-0.5">
      <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function JoinForm({ code, appLink, inviter, assist }: { code: string; appLink: string; inviter: string | null; assist: boolean }) {
  const [digits, setDigits] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(0);
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const redirect = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (redirect.current) clearTimeout(redirect.current); }, []);

  const valid = isMobile(digits);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state === "saving") return;
    if (!valid) {
      setError(digits.length === 10 ? "Mobile numbers start with 6, 7, 8 or 9." : "Enter your 10-digit mobile number.");
      input.current?.focus();
      return;
    }
    setError(null);
    setState("saving");
    try {
      const res = await fetch("/api/affiliate-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, phone: digits }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn’t save. Try again.");
      if (assist) {
        setSaved((n) => n + 1);
        setDigits("");
        setState("idle");
        input.current?.focus();
        return;
      }
      setState("done");
      redirect.current = setTimeout(() => { window.location.href = appLink; }, 3000);
    } catch (err) {
      setState("idle");
      setError(err instanceof Error ? err.message : "Couldn’t save. Try again.");
    }
  }

  async function copyCode() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* code is on screen */ }
  }

  const card = "rounded-[28px] border border-[#ECEFF4] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_24px_48px_-24px_rgba(16,24,40,0.18)] sm:p-6";

  if (state === "done") {
    return (
      <div className={card}>
        <Steps current={1} />
        <div className="mt-6 rounded-2xl bg-[#F5F8FF] p-4">
          <p className="text-[13px] text-[#5E6675]">Sign up in the app with</p>
          <p className="mt-1 text-[22px] font-semibold tracking-wide tabular-nums">+91 {prettyPhone(digits)}</p>
          <p className="mt-1 text-[13px] text-[#5E6675]">{inviter ? `${inviter} gets the credit when you do.` : "Use this same number."}</p>
        </div>
        <a href={appLink} className={`${BTN} mt-5`}>Get the app <Arrow /></a>
        <p className="mt-3 text-center text-[12.5px] text-[#8A919E]">Opening the app store…</p>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={submit} noValidate className={card}>
        {!assist && <Steps current={0} />}
        <label htmlFor="join-phone" className={`${assist ? "" : "mt-6"} block text-[13px] font-medium text-[#3A4250]`}>
          {assist ? "Customer’s mobile number" : "Your mobile number"}
        </label>
        <div
          className={`mt-2 flex h-14 items-center rounded-2xl border bg-white px-4 transition focus-within:border-[#155DFC] focus-within:ring-4 focus-within:ring-[#155DFC]/12 ${
            error ? "border-[#E5484D]" : "border-[#DFE3EA]"
          }`}
        >
          <span className="mr-3 border-r border-[#E6E9EF] pr-3 text-[17px] font-medium text-[#3A4250]">+91</span>
          <input
            ref={input}
            id="join-phone"
            type="tel"
            inputMode="numeric"
            autoComplete={assist ? "off" : "tel-national"}
            autoFocus={assist}
            value={prettyPhone(digits)}
            onChange={(e) => { setDigits(tenDigits(e.target.value)); setError(null); }}
            placeholder="98765 43210"
            aria-invalid={!!error}
            aria-describedby="join-phone-note"
            className="min-w-0 flex-1 bg-transparent text-[18px] font-medium tabular-nums tracking-wide outline-none placeholder:font-normal placeholder:text-[#A3A9B4]"
          />
          {valid && (
            <svg aria-label="Valid number" width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0 text-[#12B76A]">
              <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.14" />
              <path d="M7.5 12.5l3 3 6-6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
        <p id="join-phone-note" role={error ? "alert" : undefined} className={`mt-2 min-h-[18px] text-[12.5px] ${error ? "text-[#D92D20]" : "text-[#8A919E]"}`}>
          {error ?? (assist ? (saved ? `${saved} saved. Next customer.` : "Saved numbers are credited when they sign up.") : "Use this same number when you sign up in the app.")}
        </p>

        <button type="submit" disabled={state === "saving"} className={`${BTN} mt-4`}>
          {state === "saving" ? "Saving…" : assist ? "Save number" : <>Continue <Arrow /></>}
        </button>
      </form>

      {!assist && (
        <div className="mt-5 flex items-center justify-between px-1 text-[13.5px]">
          <button type="button" onClick={copyCode} className="flex items-center gap-2 text-[#5E6675]" aria-label={`Copy invite code ${code}`}>
            <span>Invite code</span>
            <span className="rounded-lg bg-[#F3F5F8] px-2 py-1 font-mono text-[13px] font-semibold tracking-[0.14em] text-[#0B1220]">{code}</span>
            <span className="font-medium text-[#155DFC]">{copied ? "Copied" : "Copy"}</span>
          </button>
          <a href={appLink} className="font-medium text-[#5E6675] hover:text-[#0B1220]">Skip</a>
        </div>
      )}
    </>
  );
}
