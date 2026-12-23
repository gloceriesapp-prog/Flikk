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

async function inviterFor(code: string): Promise<{ active: boolean; inviter: string | null }> {
  try {
    const res = await fetch(backendUrl(`/affiliate/${code}`), { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { active: false, inviter: null };
    return await res.json();
  } catch {
    return { active: false, inviter: null };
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
  const info = code ? await inviterFor(code) : { active: false, inviter: null };
  const appLink = `/app?src=${code ? `aff_${code}` : "affiliate"}`;
  const inviter = info.active ? info.inviter : null;

  return (
    <main className="flex min-h-[100svh] flex-col bg-white px-6 text-[#0B1220] antialiased">
      <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col pb-8 pt-10 sm:pt-16">
        <Image src={SITE.logoPath} alt="Gloceries" width={40} height={40} className="h-10 w-10 rounded-[11px]" priority />

        <p className="mt-12 text-[15px] font-medium text-[#155DFC]">
          {assist ? "Add a customer" : inviter ? `${inviter} invited you` : "Welcome to Gloceries"}
        </p>
        <h1 className="mt-2 text-[34px] font-semibold leading-[1.1] tracking-[-0.02em]">
          {assist ? "Their mobile number" : "Groceries from local shops, at your door."}
        </h1>
        {!assist && <p className="mt-3 text-[16px] text-[#5E6675]">Udupi and Mangaluru.</p>}

        <div className="mt-10">
          {info.active && code ? (
            <JoinForm code={code} appLink={appLink} inviter={inviter} assist={assist} />
          ) : (
            <>
              <p className="mb-4 text-[15px] text-[#5E6675]">This invite has ended. You can still use Gloceries.</p>
              <a href={appLink} className="flex h-14 items-center justify-center rounded-2xl bg-[#155DFC] text-[16px] font-semibold text-white transition-colors hover:bg-[#1249CC]">
                Get the app
              </a>
            </>
          )}
        </div>

        <p className="mt-auto pt-12 text-[12px] leading-relaxed text-[#8A919E]">
          {info.active && (assist ? "Numbers are used only to credit invites. " : "Your number is used only to credit your invite. ")}
          <a href="/privacy" className="underline underline-offset-2">Privacy</a>
        </p>
      </div>
    </main>
  );
}
