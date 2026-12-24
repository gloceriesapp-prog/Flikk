import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/api";
import { safeNext } from "@/lib/session";
import { LoginFlow } from "@/components/auth/LoginFlow";

export const metadata: Metadata = { title: "Sign in — Gloceries" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, me] = await Promise.all([searchParams, getMe().catch(() => null)]);
  const destination = safeNext(next);
  if (me) redirect(destination);
  return <LoginFlow next={destination} />;
}
