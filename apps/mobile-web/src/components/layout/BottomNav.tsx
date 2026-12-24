"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CategoryIcon, DealsIcon, HomeIcon, OrderIcon } from "./NavIcons";

const TABS = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/categories", label: "Categories", Icon: CategoryIcon },
  { href: "/orders", label: "Order", Icon: OrderIcon },
  { href: "/deals", label: "Deals", Icon: DealsIcon },
] as const;

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

// Four equal tabs; active = bold icon + dark label, idle = outline + muted label.
export function BottomNav() {
  const pathname = usePathname();
  if (pathname === "/cart" || pathname === "/login" || pathname === "/checkout") return null;

  return (
    <nav
      aria-label="Main"
      className="relative flex border-t-[0.5px] border-ink/15 bg-white pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))]"
    >
      {TABS.map(({ href, label, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`press flex h-[52px] flex-1 flex-col items-center justify-center gap-1 text-[11px] leading-[13px] font-semibold ${
              active ? "text-ink" : "text-ink-3"
            }`}
          >
            <Icon active={active} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
