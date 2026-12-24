"use client";

import { useEffect, useRef } from "react";

// One fixed stack (cart bar above nav) so the two never overlap. Its live
// height goes into --bottom-stack, which the page reserves as bottom padding
// so the last row of products is never hidden behind it.
export function BottomStack({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--bottom-stack", `${el.offsetHeight}px`));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-[480px] flex-col">
      {children}
    </div>
  );
}
