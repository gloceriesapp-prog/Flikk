// Landing page for an affiliate link. The visitor leaves their number (so the
// person who invited them gets credit when they sign up) and gets the app.
import type { Metadata } from "next";
import Image from "next/image";
import { SITE } from "@/lib/seo/config";
import { backendUrl, normalizeCode } from "@/lib/affiliate";
import { JoinForm } from "./JoinForm";

export const metadata: Metadata = {
  title: "Join Gloceries",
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

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeCode((await params).code);
  const info = code ? await inviterFor(code) : { active: false, inviter: null };
  const appLink = `/app?src=${code ? `aff_${code}` : "affiliate"}`;

  return (
    <main className="min-h-[100svh] bg-[#F4F1E8] px-4 py-10 text-[#101C10]">
      <div className="mx-auto flex max-w-md flex-col gap-6">
        <Image src={SITE.logoPath} alt="Gloceries" width={40} height={40} className="h-10 w-10 self-start" priority />
        <div>
          {info.active && info.inviter && (
            <p className="text-sm font-semibold text-[#1E5B33]">{info.inviter} invited you to Gloceries</p>
          )}
          <h1 className="mt-1 text-3xl font-bold leading-tight">Local shops, delivered to your home</h1>
          <p className="mt-2 text-base text-[#5B6457]">
            Groceries, vegetables, fruits, chicken and fish from shops near you in Udupi and Mangaluru.
          </p>
        </div>
        {info.active && code ? (
          <JoinForm code={code} appLink={appLink} inviter={info.inviter} />
        ) : (
          <a href={appLink} className="rounded-2xl bg-[#1E5B33] px-5 py-4 text-center text-base font-semibold text-white">
            Get the Gloceries app
          </a>
        )}
        <p className="text-xs text-[#5B6457]">
          {info.active
            ? "Your number is shared with Gloceries only, to credit the person who invited you. We never show it to them."
            : "This invite link is no longer active, but you can still use Gloceries."}{" "}
          <a href="/privacy" className="underline">Privacy policy</a>
        </p>
      </div>
    </main>
  );
}
