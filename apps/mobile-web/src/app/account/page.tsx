import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { currentPin, getMe } from "@/lib/api";
import { APP_PAGE, PLAY_STORE } from "@/components/layout/AppBanner";
import { Icon } from "@/components/layout/Icon";
import { OrderIcon, DealsIcon, ProfileIcon } from "@/components/layout/NavIcons";
import { PageHeader } from "@/components/layout/PageHeader";
import { LogoutButton } from "@/components/auth/LogoutButton";

export const metadata: Metadata = { title: "Your account — Gloceries" };

// Signed in: who you are, your orders, log out. Guest: a sign-in card.
export default async function AccountPage() {
  const [pin, requestHeaders, me] = await Promise.all([currentPin(), headers(), getMe().catch(() => null)]);
  const appHref = /android/i.test(requestHeaders.get("user-agent") ?? "") ? PLAY_STORE : APP_PAGE;

  const rows = [
    { href: "/orders", label: "Your orders", hint: "Track and reorder", icon: <OrderIcon active={false} /> },
    { href: "/deals", label: "Deals near you", hint: "Today's offers from local stores", icon: <DealsIcon active={false} /> },
    { href: "/", label: "Delivery location", hint: pin ? pin.label : "Not set", icon: <Icon name="pin" size={22} /> },
    { href: "/account/addresses", label: "Saved addresses", hint: "Add, edit or choose your default", icon: <Icon name="home" size={22} /> },
  ];

  return (
    <main className="min-h-dvh bg-surface">
      <PageHeader title="Your account" />

      <section className="m-4 flex items-center gap-3 rounded-2xl bg-white p-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink/80 text-white">
          <ProfileIcon active />
        </span>
        {me ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] leading-[22px] font-extrabold tracking-[-0.02em]">{me.name || "Gloceries customer"}</p>
            <p className="mt-0.5 text-[13.5px] leading-[17px] text-ink-3">{me.phone.replace(/^\+91/, "+91 ")}</p>
          </div>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] leading-[21px] font-bold">Login or sign up</p>
              <p className="mt-0.5 text-[13px] leading-[17px] text-ink-3">See your orders and check out faster.</p>
            </div>
            <Link href="/login?next=/account" className="press flex h-10 shrink-0 items-center rounded-xl bg-action px-4 text-[14px] font-bold text-white">
              Login
            </Link>
          </>
        )}
      </section>

      <nav aria-label="Account" className="mx-4 overflow-hidden rounded-2xl bg-white">
        {rows.map((row) => (
          <Link key={row.label} href={row.href} className="press flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-0">
            <span className="text-ink-2">{row.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] leading-[19px] font-semibold">{row.label}</span>
              <span className="block truncate text-[13px] leading-[17px] text-ink-3">{row.hint}</span>
            </span>
            <Icon name="chevronRight" size={18} className="text-ink-4" />
          </Link>
        ))}
      </nav>

      <a href={appHref} target="_blank" rel="noopener" className="press mx-4 mt-4 flex h-12 items-center justify-center rounded-xl bg-action text-[15px] font-bold text-white">
        Get the Gloceries app
      </a>
      {me && <LogoutButton />}
    </main>
  );
}
