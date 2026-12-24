"use client";

import { useRouter } from "next/navigation";
import { Icon } from "./Icon";

// Back-arrow header for inner pages. Falls back to home when there is no
// in-site history (deep link opened directly).
export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const router = useRouter();
  const back = () => (window.history.length > 1 ? router.back() : router.push("/"));
  return (
    <header className="sticky top-[var(--top-bar)] z-20 flex h-14 items-center gap-2 border-b border-line bg-white px-2">
      <button type="button" onClick={back} aria-label="Back" className="grid h-10 w-10 place-items-center">
        <Icon name="back" size={22} />
      </button>
      <h1 className="flex-1 truncate text-[17px] font-bold">{title}</h1>
      {children}
    </header>
  );
}
