import Link from "next/link";
import { AREAS } from "@/lib/seo/areas";
import { POLICIES, POLICY_ORDER, policyHref } from "@/lib/legal/policies";
import { COMPANY as LEGAL_ENTITY } from "@/lib/legal/company";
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

// Ready-made searches, so the footer is a way back into the shop. Plain
// product words only: no brands or "popular" claims we cannot back up.
const terms = (...labels: string[]): FooterLink[] =>
  labels.map((label) => ({ label, href: `/shop?q=${encodeURIComponent(label.toLowerCase())}` }));
const SEARCHES: { title: string; rows: { label: string; items: FooterLink[] }[] }[] = [
  {
    title: "Shop Searches",
    rows: [
      { label: "Fresh", items: terms("Onion", "Tomato", "Potato", "Carrot", "Banana", "Lemon", "Coconut", "Fresh fish", "Chicken") },
      { label: "Dairy", items: terms("Milk", "Curd", "Butter", "Paneer", "Ghee", "Eggs", "Bread") },
    ],
  },
  {
    title: "Kitchen Searches",
    rows: [
      { label: "Staples", items: terms("Rice", "Atta", "Toor dal", "Sugar", "Salt", "Poha", "Rava") },
      { label: "Cooking", items: terms("Coconut oil", "Sunflower oil", "Chilli powder", "Turmeric", "Sambar powder", "Jaggery") },
      { label: "Daily", items: terms("Tea powder", "Coffee", "Biscuits", "Noodles", "Soap", "Detergent") },
    ],
  },
];

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155DFC]";
const HEADING = "text-[17px] font-semibold tracking-[-0.3px] text-black";
const LINK = `rounded-sm text-[15px] leading-[21px] text-[#5E6270] transition-colors hover:text-[#155DFC] ${FOCUS}`;

/** "Label : one | two | three", wrapping under the first link. */
function SearchRow({ label, items }: { label: string; items: FooterLink[] }) {
  return (
    <div className="grid grid-cols-[92px_1fr] items-baseline text-[14px] leading-[30px] md:grid-cols-[112px_1fr]">
      <span className="font-semibold text-black">{label}</span>
      <div className="flex">
        <span aria-hidden="true" className="pr-2 text-[#8B8E99]">:</span>
        <ul className="flex flex-wrap">
          {items.map((item, index) => (
            <li key={item.label} className="whitespace-nowrap">
              <Link href={item.href} className={`rounded-sm text-[#5E6270] transition-colors hover:text-[#155DFC] ${FOCUS}`}>
                {item.label}
              </Link>
              {index < items.length - 1 && <span aria-hidden="true" className="px-2 text-[#C3C6CF]">|</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function LinkColumn({ items }: { items: FooterLink[] }) {
  return (
    <ul className="space-y-3.5">
      {items.map((item) => (
        <li key={item.label}>
          <Link href={item.href} className={LINK}>
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

const USEFUL: FooterLink[][] = [
  COMPANY,
  [
    { label: "Help & Support", href: policyHref("contact") },
    { label: "Your orders", href: "/orders" },
    { label: "Your cart", href: "/cart" },
    { label: "Mobile app", href: "#app-download-banner" },
    ...(LEGAL_ENTITY.supportEmail ? [{ label: "Email us", href: `mailto:${LEGAL_ENTITY.supportEmail}` }] : []),
  ],
  LEGAL,
];
const CATEGORY_LINKS: FooterLink[] = [...CATEGORIES, { label: "All products", href: "/shop" }];
const CATEGORY_COLUMNS = [0, 3, 6].map((start) => CATEGORY_LINKS.slice(start, start + 3));
const PAYMENTS = ["UPI", "Cards", "Net banking", "Cash on delivery"];

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-14 w-full bg-white">
      <div className="mx-auto w-full max-w-[1000px] px-4 md:px-[22px] min-[1051px]:!px-0">
        {/* Download card: the target of every "get the app" link. */}
        <section
          id="app-download-banner"
          aria-labelledby="app-banner-heading"
          className="relative flex scroll-mt-28 flex-col gap-6 overflow-hidden rounded-[28px] border border-[#E4ECFF] bg-gradient-to-br from-[#F2F6FF] via-white to-[#FFF6E0] px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-12"
        >
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#155DFC]">Local shops at home</p>
            <h2 id="app-banner-heading" className="mt-2 max-w-[420px] text-[26px] font-semibold leading-[31px] tracking-[-0.7px] text-black">
              Your neighbourhood shops, in your pocket
            </h2>
            <FooterAppBadges className="mt-5 flex flex-wrap items-center gap-3" />
          </div>
          <div className="hidden shrink-0 rotate-3 rounded-2xl bg-white p-3 shadow-[0_14px_40px_rgba(21,93,252,0.14)] sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={QR_SRC} alt="QR code to download the Gloceries app" className="h-[112px] w-[112px] rounded-lg object-cover" draggable={false} />
          </div>
        </section>

        <div className="mt-12 space-y-9">
          {SEARCHES.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h3 className="mb-4 text-[19px] font-semibold tracking-[-0.4px] text-black">{group.title}</h3>
              <div className="space-y-3">
                {group.rows.map((row) => (
                  <SearchRow key={row.label} {...row} />
                ))}
              </div>
            </nav>
          ))}
        </div>

        <nav aria-label="We deliver to" className="mt-9">
          <h3 className="mb-4 text-[19px] font-semibold tracking-[-0.4px] text-black">We deliver to</h3>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {AREAS.map((area) => (
              <li key={area.slug}>
                <Link href={area.active ? `/?area=${area.slug}` : `/delivery/${area.slug}`} className={LINK}>
                  {area.area}
                  {!area.active && <span className="text-[12px] text-[#8B8E99]"> (soon)</span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-10 grid gap-12 border-t border-[#EEF0F4] pt-12 md:grid-cols-[1fr_1.2fr]">
          <nav aria-label="Useful links">
            <h3 className={`${HEADING} mb-7`}>Useful Links</h3>
            <div className="grid grid-cols-2 gap-x-5 gap-y-3.5 sm:grid-cols-3">
              {USEFUL.map((items, index) => (
                <LinkColumn key={index} items={items} />
              ))}
            </div>
          </nav>
          <div>
            <nav aria-label="Categories">
              <div className="mb-7 flex items-baseline gap-4">
                <h3 className={HEADING}>Categories</h3>
                <Link href="/categories" className={`rounded-sm text-[15px] text-[#155DFC] hover:underline ${FOCUS}`}>
                  see all
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-x-5 gap-y-3.5 sm:grid-cols-3">
                {CATEGORY_COLUMNS.map((items, index) => (
                  <LinkColumn key={index} items={items} />
                ))}
              </div>
            </nav>
            <ul aria-label="Ways to pay" className="mt-9 flex flex-wrap gap-2.5 border-t border-[#EEF0F4] pt-7">
              {PAYMENTS.map((label) => (
                <li key={label} className="rounded-md border border-[#E2E4EA] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#5E6270]">
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-12 text-[12.5px] leading-relaxed text-[#8B8E99]">
          “Gloceries” is a technology platform{LEGAL_ENTITY.legalName ? ` owned & managed by ${LEGAL_ENTITY.legalName}` : ""} connecting customers with trusted local kirana stores. All products are sold by independent partner stores, and Gloceries does not own or maintain product inventory. Prices, availability and delivery times may vary by store and location.
        </p>
        <div className="mb-6 mt-5 flex flex-col gap-4 rounded-2xl bg-[#F8F9FB] px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-9">
          <p className="text-[14px] text-[#5E6270]">© {year} Gloceries. All rights reserved. Made in Udupi.</p>
          <FooterSocialLinks />
        </div>
      </div>
    </footer>
  );
}
