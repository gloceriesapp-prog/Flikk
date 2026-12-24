import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMe, getOnboarding } from "@/lib/api";
import { safeNext } from "@/lib/session";
import { ProfileSetup } from "@/components/auth/ProfileSetup";

export const metadata: Metadata = { title: "Welcome — Gloceries" };

// First sign-in: the backend marks new customers as needing setup (name,
// optional email), exactly like the app's account gate. Everyone else passes
// straight through to where they were going.
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const destination = safeNext((await searchParams).next);
  const me = await getMe().catch(() => null);
  if (!me) redirect(`/login?next=${encodeURIComponent(destination)}`);
  // Setup unreadable (backend hiccup): don't trap the shopper here.
  const setup = await getOnboarding().catch(() => null);
  if (!setup?.required) redirect(destination);
  return <ProfileSetup next={destination} name={setup.name ?? me.name ?? ""} email={setup.email ?? ""} />;
}
