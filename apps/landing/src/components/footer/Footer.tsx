import Image from "next/image";
import Link from "next/link";
import { AREAS } from "@/lib/seo/areas";
import { POLICIES, POLICY_ORDER, policyHref } from "@/lib/legal/policies";
import { COMPANY as LEGAL_ENTITY } from "@/lib/legal/company";
import { SITE } from "@/lib/seo/config";
import { FooterAppBadges } from "./FooterAppBadges";
import { FooterSocialLinks } from "./FooterSocialLinks";

type FooterLink = { label: string; href: string };

// Same QR the app banner has always used.
const QR_SRC = "https://i.pinimg.com/736x/05/43/e7/0543e7cb27b3ba4045b94e3ca0d55e0e.jpg";

// The app's live home categories (GET /category-sections), each opening the
// web shop filtered to it.
const CATEGORIES: FooterLink[] = [
  ["Fruits & Veg", "80000000-0000-4000-8000-000000000001"],
  ["Meat & Fish", "80000000-0000-4000-8000-000000000002"],
  ["Dairy & Eggs", "80000000-0000-4000-8000-000000000003"],
  ["Rice, Atta & Dal", "80000000-0000-4000-8000-000000000004"],
  ["Oil & Masala", "80000000-0000-4000-8000-000000000005"],
  ["Cooking Needs", "80000000-0000-4000-8000-000000000006"],
  ["Breakfast", "80000000-0000-4000-8000-000000000007"],
  ["Tea & Coffee", "80000000-0000-4000-8000-000000000008"],
].map(([label, id]) => ({ label, href: `/shop?category=${id}` }));
const COMPANY: FooterLink[] = [
  { label: "About Gloceries", href: "/about" },
  { label: "Partner with us", href: "/partner" },
  { label: "Ride with us", href: "/rider" },
];
const LEGAL: FooterLink[] = POLICY_ORDER.filter((slug) => slug !== "contact").map((slug) => ({
  label: POLICIES[slug].label,
  href: policyHref(slug),
}));
const CONTACT: FooterLink[] = [
  { label: "Help & Support", href: policyHref("contact") },
  ...(LEGAL_ENTITY.supportEmail ? [{ label: LEGAL_ENTITY.supportEmail, href: `mailto:${LEGAL_ENTITY.supportEmail}` }] : []),
];

const HEADING = "mb-4 text-[20px] font-semibold leading-6 tracking-[-0.5px] text-white/92";
const LINK = "rounded-sm text-[16px] leading-[21px] tracking-[-0.4px] text-white/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#5B8CFF]";

function Column({ title, items }: { title: string; items: FooterLink[] }) {
  return (
    <nav aria-label={title}>
      <h3 className={HEADING}>{title}</h3>
      <ul className="space-y-4">
        {items.map((item) => (
          <li key={item.label}>
            <Link href={item.href} className={LINK}>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mx-auto mt-10 w-full max-w-[1000px]">
      {/* Download band: the target of every "get the app" link. */}
      <section
        id="app-download-banner"
        aria-labelledby="app-banner-heading"
        className="flex scroll-mt-28 flex-col gap-6 bg-[#F0F0F5] px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-20"
      >
        <div>
          <h2 id="app-banner-heading" className="max-w-[400px] text-[24px] font-semibold leading-[28px] tracking-[-0.6px] text-[rgba(2,6,12,0.92)]">
            For a better experience, download the Gloceries app now
          </h2>
          <FooterAppBadges className="mt-5 flex flex-wrap items-center gap-3" />
        </div>
        <div className="hidden shrink-0 rounded-2xl bg-white p-2 sm:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={QR_SRC} alt="QR code to download the Gloceries app" className="h-[104px] w-[104px] rounded-lg object-cover" draggable={false} />
        </div>
      </section>

      <div className="bg-[#02060C] px-6 pb-10 pt-12 text-white sm:px-20">
        <div className="flex items-center gap-3">
          <Image src={SITE.logoPath} alt="" width={40} height={40} className="rounded-[11px]" />
          <span className="text-[26px] font-bold tracking-[-0.8px] text-white">Gloceries</span>
        </div>
        <p className="mt-3 text-[16px] leading-[21px] tracking-[-0.4px] text-white/60">© {year} Gloceries</p>

        <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[240px_1fr_1fr_1fr]">
          <Column title="Categories" items={CATEGORIES} />
          <nav aria-label="We deliver to">
            <h3 className={HEADING}>We deliver to</h3>
            <ul className="space-y-4">
              {AREAS.map((area) => (
                <li key={area.slug}>
                  <Link href={area.active ? `/?area=${area.slug}` : `/delivery/${area.slug}`} className={`${LINK} inline-flex items-center gap-2`}>
                    {area.area}
                    {area.active ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#A8D93A]" aria-label="Available now" />
                    ) : (
                      <span className="rounded border border-white/25 px-1 text-[10px] font-medium uppercase leading-4 tracking-wide text-white/50">Soon</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Column title="Company" items={COMPANY} />
          <div className="space-y-10">
            <Column title="Legal" items={LEGAL} />
            <Column title="Contact us" items={CONTACT} />
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[18px] leading-[22px] tracking-[-0.45px] text-white/92">© {year} Gloceries</p>
          <FooterSocialLinks />
        </div>
        <p className="mt-6 text-[13px] leading-relaxed text-white/45">
          “Gloceries” is a technology platform{LEGAL_ENTITY.legalName ? ` owned & managed by ${LEGAL_ENTITY.legalName}` : ""} connecting customers with trusted local kirana stores. All products are sold by independent partner stores, and Gloceries does not own or maintain product inventory. Prices, availability and delivery times may vary by store and location. Made in Udupi.
        </p>
      </div>
    </footer>
  );
}
