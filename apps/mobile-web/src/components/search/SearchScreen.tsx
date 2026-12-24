"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/lib/products";
import { createPersistedStore } from "@/store/persisted";
import { Icon } from "@/components/layout/Icon";
import { Notice } from "@/components/layout/Notice";
import { ProductGrid } from "@/components/product/ProductGrid";

const MAX_RECENT = 6;
const DEBOUNCE_MS = 300;
const SUGGESTIONS = ["Milk", "Fish", "Chicken", "Eggs", "Rice", "Coconut oil", "Bread", "Onion"];

const recentStore = createPersistedStore<string[]>("gloceries.mobile-web.recent-searches.v1", [], (raw) =>
  Array.isArray(raw) ? raw.filter((item): item is string => typeof item === "string").slice(0, MAX_RECENT) : [],
);
const remember = (term: string) =>
  recentStore.set((list) => [term, ...list.filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(0, MAX_RECENT));

type Result = { status: "idle" | "loading" } | { status: "done"; q: string; products: Product[] } | { status: "error"; q: string; message: string };

function Pill({ label, icon, onClick }: { label: string; icon: "search" | "history"; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-[13px] font-medium text-ink-2">
      <Icon name={icon} size={14} />
      {label}
    </button>
  );
}

export function SearchScreen({ etaMinutes, initialQuery = "" }: { etaMinutes?: number; initialQuery?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<Result>({ status: "idle" });
  const recent = recentStore.use();
  const q = query.trim();

  // Debounced, abortable fetch: only the latest query's response is shown.
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setResult({ status: "loading" });
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const body = await res.json();
        if (res.status === 400) setResult({ status: "error", q, message: "Set your delivery location on Home to search nearby stores." });
        else if (!res.ok) setResult({ status: "error", q, message: "Search is unavailable right now. Try again in a moment." });
        else setResult({ status: "done", q, products: body.products });
      } catch (error) {
        if ((error as Error).name !== "AbortError") setResult({ status: "error", q, message: "Check your connection and try again." });
      }
    }, DEBOUNCE_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [q]);

  const back = () => (window.history.length > 1 ? router.back() : router.push("/"));
  const pick = (term: string) => {
    setQuery(term);
    remember(term);
  };

  return (
    <main className="min-h-dvh pb-40">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (q) remember(q);
          (document.activeElement as HTMLElement | null)?.blur();
        }}
        className="sticky top-[var(--top-bar)] z-20 rounded-b-2xl bg-white p-3 shadow-[0_2px_8px_rgb(16_28_16/0.05)]"
      >
        <div className="flex h-12 items-center rounded-xl bg-surface pr-1 pl-1">
          <button type="button" onClick={back} aria-label="Back" className="grid h-10 w-10 place-items-center">
            <Icon name="back" size={20} />
          </button>
          <input
            autoFocus
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search fish, milk, atta…"
            aria-label="Search products"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:text-ink-4 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="grid h-10 w-10 place-items-center text-ink-3">
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
      </form>

      {q.length < 2 ? (
        <div className="px-4">
          {recent.length > 0 && (
            <section className="mt-5" aria-label="Recent searches">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold">Recent searches</h2>
                <button type="button" onClick={() => recentStore.set([])} className="text-[13px] font-semibold text-action">
                  Clear
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {recent.map((term) => (
                  <Pill key={term} label={term} icon="history" onClick={() => setQuery(term)} />
                ))}
              </div>
            </section>
          )}
          <section className="mt-6" aria-label="Popular searches">
            <h2 className="text-[15px] font-bold">Popular searches</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((term) => (
                <Pill key={term} label={term} icon="search" onClick={() => pick(term)} />
              ))}
            </div>
          </section>
        </div>
      ) : result.status === "error" && result.q === q ? (
        <Notice icon="📍" title="Can't search right now" body={result.message} />
      ) : result.status === "done" && result.q === q ? (
        result.products.length === 0 ? (
          <Notice icon="🔍" title={`No results for "${q}"`} body="Check the spelling or try a simpler word, like “atta” or “fish”." />
        ) : (
          <section className="p-4" aria-label="Search results">
            <p className="mb-3 text-[13px] font-semibold text-ink-3" aria-live="polite">
              {result.products.length} {result.products.length === 1 ? "result" : "results"} for &ldquo;{q}&rdquo;
            </p>
            <ProductGrid products={result.products} columns={3} etaMinutes={etaMinutes} />
          </section>
        )
      ) : (
        <div className="grid grid-cols-3 gap-3 p-4" aria-busy="true" aria-label="Loading results">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="animate-pulse">
              <div className="aspect-square rounded-xl bg-surface" />
              <div className="mt-2 h-3 w-4/5 rounded bg-surface" />
              <div className="mt-1.5 h-3 w-1/2 rounded bg-surface" />
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
