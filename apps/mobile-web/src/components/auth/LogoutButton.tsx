"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
        router.replace("/");
        router.refresh();
      }}
      className="press mx-4 mt-3 flex h-12 w-[calc(100%-2rem)] items-center justify-center rounded-xl border border-line bg-white text-[15px] font-bold text-danger"
    >
      {busy ? "Logging out…" : "Log out"}
    </button>
  );
}
