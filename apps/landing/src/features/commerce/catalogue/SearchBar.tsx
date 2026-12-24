'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ChevronLeftIcon, CloseIcon } from '@/components/icons/iconly';

/** The search page's own bar: back, query, clear. */
export function SearchBar({ query }: { query: string }) {
  const router = useRouter();
  const [value, setValue] = useState(query);
  function submit(event: FormEvent) {
    event.preventDefault();
    const next = value.trim();
    router.push(next ? `/shop?q=${encodeURIComponent(next)}` : '/shop?search=1');
  }
  return (
    <form className="shop-pagebar shop-searchbar" role="search" onSubmit={submit}>
      <button type="button" aria-label="Back" onClick={() => router.push('/')}>
        <ChevronLeftIcon size={20} />
      </button>
      <input
        type="search"
        aria-label="Search groceries"
        placeholder="Search for groceries"
        autoFocus={!query}
        maxLength={100}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => setValue('')}>
          <CloseIcon size={20} />
        </button>
      )}
    </form>
  );
}
