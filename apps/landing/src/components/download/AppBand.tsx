import { FooterAppBadges } from '@/components/footer/FooterAppBadges';

/** "Get the app" band; where it shows is set in the admin home layout. */
export function AppBand() {
  return (
    <section className="mt-9 rounded-2xl bg-slate-100 px-6 py-10 md:px-24">
      <h2 className="max-w-sm text-2xl font-bold tracking-tight text-slate-900">
        Shop on the go with the Gloceries app
      </h2>
      <FooterAppBadges className="mt-6 flex flex-wrap items-center gap-3" />
    </section>
  );
}
