"use client";

import { useState } from "react";

export function JoinForm({ code, appLink, inviter }: { code: string; appLink: string; inviter: string | null }) {
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const digits = phone.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    setState("saving");
    try {
      const res = await fetch("/api/affiliate-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, phone: digits }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn’t save right now.");
      setState("done");
      window.location.href = appLink;
    } catch (err) {
      setState("idle");
      setError(err instanceof Error ? err.message : "Couldn’t save right now.");
    }
  }

  if (state === "done") {
    return (
      <a href={appLink} className="rounded-2xl bg-[#1E5B33] px-5 py-4 text-center text-base font-semibold text-white">
        Opening the app store… tap here if it didn’t open
      </a>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm">
      <label htmlFor="join-phone" className="text-sm font-semibold">
        Your mobile number
      </label>
      <div className="flex items-center gap-2 rounded-2xl border border-[#DAD7CC] px-4 py-3 focus-within:border-[#1E5B33]">
        <span className="text-base text-[#5B6457]">+91</span>
        <input
          id="join-phone"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={14}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="98XXX XXXXX"
          className="min-w-0 flex-1 bg-transparent text-base outline-none"
        />
      </div>
      <p className="text-xs text-[#5B6457]">
        Sign up in the app with this same number{inviter ? ` so ${inviter} gets credit` : ""}.
      </p>
      {error && <p role="alert" className="text-sm text-[#B42318]">{error}</p>}
      <button
        type="submit"
        disabled={state === "saving"}
        className="min-h-12 rounded-2xl bg-[#1E5B33] px-5 text-base font-semibold text-white disabled:opacity-60"
      >
        {state === "saving" ? "Saving…" : "Continue & get the app"}
      </button>
      <a href={appLink} className="text-center text-sm font-semibold text-[#1E5B33] underline">
        Skip, just get the app
      </a>
    </form>
  );
}
