// Landing page for an affiliate link (/r/<CODE> redirects here). The visitor
// leaves their number, so the person who invited them gets credit when that
// number signs up in the app. Skipping still credits them: on Android the
// code rides to Google Play as the install referrer (see /app) and the app
// sends it at sign-up; anywhere else the visitor can type the code in.
// ?assist=1 is the promoter's own phone at a stall: save numbers one after
// another, never redirect to the store.
import type { Metadata } from "next";
import Image from "next/image";
import { SITE } from "@/lib/seo/config";
import { backendUrl, normalizeCode } from "@/lib/affiliate";
import { JoinForm } from "./JoinForm";

export const metadata: Metadata = {
  title: "You’re invited to Gloceries",
  robots: { index: false, follow: false },
};

// reachable=false means the API could not be asked (outage, timeout). That is
// not "this invite ended": the visitor still gets the normal page, and the
// code still reaches the app through the Play install referrer.
type Invite = { active: boolean; inviter: string | null; reachable: boolean };

async function inviteFor(code: string): Promise<Invite> {
  try {
    const res = await fetch(backendUrl(`/affiliate/${code}`), { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { active: false, inviter: null, reachable: res.status < 500 };
    const body = (await res.json()) as Partial<Invite>;
    const inviter = typeof body.inviter === "string" && body.inviter.trim() ? body.inviter.trim().slice(0, 40) : null;
    return { active: body.active === true, inviter, reachable: true };
  } catch {
    return { active: false, inviter: null, reachable: false };
  }
}

export default async function JoinPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ assist?: string }>;
}) {
  const code = normalizeCode((await params).code);
  const assist = (await searchParams).assist === "1";
  const invite: Invite = code ? await inviteFor(code) : { active: false, inviter: null, reachable: true };
  const live = !!code && (invite.active || !invite.reachable);
  const inviter = live ? invite.inviter : null;
  const appLink = `/app?src=${code ? `aff_${code}` : "affiliate"}`;

  const subtitle = !live ? "Local shops, delivered" : assist ? `Stall mode${inviter ? ` · ${inviter}` : ""}` : inviter ? `Invited by ${inviter}` : "You’re invited";

  return (
    <main className="relative flex min-h-[100svh] flex-col overflow-hidden bg-white px-6 text-[#0B1220] antialiased">
      {/* Soft brand glow behind the header. Decorative only. */}
      <div aria-hidden className="pointer-events-none absolute -top-48 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(21,93,252,0.14),rgba(21,93,252,0))]" />

      <div className="relative mx-auto flex w-full max-w-[420px] flex-1 flex-col pb-8 pt-10 sm:pt-16">
        <header className="flex items-center gap-3.5">
          <Image src={SITE.logoPath} alt="" width={52} height={52} className="h-[52px] w-[52px] rounded-[15px] shadow-[0_8px_20px_-6px_rgba(21,93,252,0.5)]" priority />
          <div className="min-w-0">
            <p className="text-[20px] font-semibold leading-tight tracking-[-0.01em]">Gloceries</p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[14px] font-medium text-[#155DFC]">
              {live && !assist && inviter && <span aria-hidden className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#155DFC]" />}
              <span className="truncate">{subtitle}</span>
            </p>
          </div>
        </header>

        <h1 className="mt-11 text-[32px] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[36px]">
          {assist && live ? "Add a customer" : "Groceries from local shops, at your door."}
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed text-[#5E6675]">
          {assist && live
            ? "Type their number. They sign up in the app with the same number."
            : live
              ? `Join with your mobile number${inviter ? ` so ${inviter} gets credit for inviting you` : ""}.`
              : "This invite has ended. You can still shop from stores near you in Udupi and Mangaluru."}
        </p>

        <div className="mt-8">
          {live ? (
            <JoinForm code={code} appLink={appLink} inviter={inviter} assist={assist} />
          ) : (
            <a href={appLink} className="flex h-14 items-center justify-center rounded-2xl bg-[#155DFC] text-[16px] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(21,93,252,0.7)] transition-colors hover:bg-[#1249CC]">
              Get the app
            </a>
          )}
        </div>

        <p className="mt-auto pt-12 text-center text-[12px] leading-relaxed text-[#8A919E]">
          {live && (assist ? "Numbers are used only to credit invites. " : "We use your number only to credit your invite. ")}
          <a href="/privacy" className="underline underline-offset-2">Privacy</a>
        </p>
      </div>
    </main>
  );
}
