"use client";

// Phone step on /join/<CODE>. A valid number is saved as a lead (the backend
// credits the inviter only if this number later signs up as a NEW customer).
// Normal mode then opens the store; assist mode (promoter's phone) clears the
// field for the next customer.
import { useEffect, useRef, useState } from "react";
import { isMobile, prettyPhone, tenDigits } from "@/lib/affiliatePhone";

const BTN = "flex h-14 w-full items-center justify-center rounded-2xl bg-[#155DFC] text-[16px] font-semibold text-white transition-colors hover:bg-[#1249CC] active:bg-[#0F3FAF] disabled:opacity-60";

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
  const wrongStart = digits.length === 10 && !valid;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) { setError(wrongStart ? "Mobile numbers start with 6, 7, 8 or 9." : "Enter a 10-digit mobile number."); return; }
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
      redirect.current = setTimeout(() => { window.location.href = appLink; }, 2500);
    } catch (err) {
      setState("idle");
      setError(err instanceof Error ? err.message : "Couldn’t save. Try again.");
    }
  }

  async function copyCode() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* code is on screen */ }
  }

  if (state === "done") {
    return (
      <div>
        <p className="text-[22px] font-semibold tracking-[-0.01em]">You’re in.</p>
        <p className="mt-2 text-[15px] leading-relaxed text-[#5E6675]">
          Sign up with <span className="font-medium text-[#0B1220] tabular-nums">+91 {prettyPhone(digits)}</span>
          {inviter ? ` and ${inviter} gets the credit.` : "."}
        </p>
        <a href={appLink} className={`${BTN} mt-8`}>Open the app store</a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="join-phone" className="sr-only">Mobile number</label>
      <div className={`flex h-14 items-center rounded-2xl bg-[#F3F5F8] px-4 ring-1 ring-inset transition focus-within:bg-white focus-within:ring-2 focus-within:ring-[#155DFC] ${error ? "ring-[#E5484D]" : "ring-transparent"}`}>
        <span className="pr-3 text-[17px] text-[#5E6675]">+91</span>
        <input
          ref={input}
          id="join-phone"
          type="tel"
          inputMode="numeric"
          autoComplete={assist ? "off" : "tel-national"}
          autoFocus={assist}
          value={prettyPhone(digits)}
          onChange={(e) => { setDigits(tenDigits(e.target.value)); setError(null); }}
          placeholder="Mobile number"
          aria-invalid={!!error}
          aria-describedby="join-phone-note"
          className="min-w-0 flex-1 bg-transparent text-[17px] tabular-nums tracking-wide outline-none placeholder:text-[#9AA1AD]"
        />
      </div>
      <p id="join-phone-note" role={error ? "alert" : undefined} className={`mt-2.5 text-[13px] ${error ? "text-[#D92D20]" : "text-[#8A919E]"}`}>
        {error ?? (assist ? (saved ? `${saved} saved. Next number.` : "They sign up in the app with this number.") : "Use this number when you sign up in the app.")}
      </p>

      <button type="submit" disabled={state === "saving"} className={`${BTN} mt-6`}>
        {state === "saving" ? "Saving…" : assist ? "Save" : "Continue"}
      </button>

      {!assist && (
        <div className="mt-8 flex items-center justify-between border-t border-[#EDEFF3] pt-5 text-[14px]">
          <button type="button" onClick={copyCode} className="text-[#5E6675]">
            Code <span className="font-mono font-semibold tracking-[0.12em] text-[#0B1220]">{code}</span>
            <span className="ml-2 text-[#155DFC]">{copied ? "Copied" : "Copy"}</span>
          </button>
          <a href={appLink} className="font-medium text-[#5E6675] hover:text-[#0B1220]">Skip</a>
        </div>
      )}
    </form>
  );
}
