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

// The app shows "3 gifts on your first 3 orders" to new customers unless
// admin turns it off (app_content home.welcomeGifts.enabled, read by the
// customer app's WelcomeGiftsSection). The page promises it only when the
// app will show it; if the setting can't be read, it promises nothing.
async function welcomeGiftsOn(): Promise<boolean> {
  try {
    const res = await fetch(backendUrl("/app-config"), { next: { revalidate: 300 }, signal: AbortSignal.timeout(3000) });
    if (!res.ok) return false;
    const body = (await res.json()) as { copy?: Record<string, unknown> };
    return body.copy?.["home.welcomeGifts.enabled"] !== "false";
  } catch {
    return false;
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
  const [invite, gifts] = await Promise.all([
    code ? inviteFor(code) : Promise.resolve<Invite>({ active: false, inviter: null, reachable: true }),
    welcomeGiftsOn(),
  ]);
  const live = !!code && (invite.active || !invite.reachable);
  const inviter = live ? invite.inviter : null;
  const appLink = `/app?src=${code ? `aff_${code}` : "affiliate"}`;

  const headline = assist && live ? "Add a customer" : gifts ? "3 welcome gifts on your first 3 orders." : "Groceries from local shops, at your door.";
  const subtext = assist && live
    ? "Type their number. They sign up in the app with the same number."
    : live
      ? "Groceries, veg, fish and chicken from local shops in Udupi and Mangaluru."
      : "This invite has ended. You can still shop from local shops in Udupi and Mangaluru.";

  return (
    <main className="flex min-h-[100svh] flex-col bg-white px-6 text-[#0B1220] antialiased">
      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col pb-8 pt-8 sm:pt-14">
        <header className="flex items-center gap-2.5">
          <Image src={SITE.logoPath} alt="" width={36} height={36} className="h-9 w-9 rounded-[10px]" priority />
          <span className="text-[18px] font-semibold tracking-[-0.01em]">Gloceries</span>
        </header>

        {live && (inviter || assist) && (
          <p className="mt-9 inline-flex max-w-full items-center gap-2 self-start rounded-full bg-[#F4F5F7] py-1.5 pl-1.5 pr-4">
            <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F7B731] text-[13px] font-bold text-[#3B2A00]">
              {(inviter ?? "G").charAt(0).toUpperCase()}
            </span>
            <span className="truncate text-[14px] font-semibold">
              {assist ? `Stall mode${inviter ? ` · ${inviter}` : ""}` : `${inviter} invited you`}
            </span>
          </p>
        )}

        <h1 className={`${live && (inviter || assist) ? "mt-4" : "mt-9"} text-[32px] font-bold leading-[1.12] tracking-[-0.025em] sm:text-[36px]`}>
          {headline}
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed text-[#5E6675]">{subtext}</p>

        <div className="mt-8">
          {live ? (
            <JoinForm code={code} appLink={appLink} inviter={inviter} assist={assist} gifts={gifts} />
          ) : (
            <a href={appLink} className="flex h-14 items-center justify-center rounded-2xl bg-[#155DFC] text-[16px] font-semibold text-white transition-colors hover:bg-[#1249CC]">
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
