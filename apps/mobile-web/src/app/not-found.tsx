import Link from "next/link";

export default function NotFound() {
  return (
    <main className="px-8 pt-24 text-center">
      <p className="text-[48px]" aria-hidden="true">🧺</p>
      <h1 className="mt-3 text-[18px] font-bold">This page isn&apos;t on the shelf</h1>
      <Link href="/" className="press mt-6 inline-flex h-11 items-center rounded-xl bg-action px-6 text-[14px] font-bold text-white">
        Back to home
      </Link>
    </main>
  );
}
