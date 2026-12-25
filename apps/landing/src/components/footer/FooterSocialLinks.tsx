import { SITE } from "@/lib/seo/config";

// Round dark buttons for the accounts listed in the site settings.
const ICONS = [
  { match: "facebook", label: "Facebook", path: "M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.87.25-1.46 1.5-1.46h1.6V4.45c-.28-.04-1.23-.12-2.34-.12-2.31 0-3.9 1.41-3.9 4V10.5H7.75v3h2.61V21h3.14z" },
  { match: "instagram", label: "Instagram", path: "M12 2.2c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92C2.17 15.62 2.16 15.25 2.16 12s.01-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.21 8.8 2.2 12 2.2zm0 3.64a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.41-11.85a1.44 1.44 0 1 0 0 2.89 1.44 1.44 0 0 0 0-2.89z" },
  { match: "linkedin", label: "LinkedIn", path: "M6.94 8.98H3.56V20h3.38V8.98zM5.25 3.5a1.96 1.96 0 1 0 0 3.92 1.96 1.96 0 0 0 0-3.92zM20.44 13.67c0-3.31-1.77-4.85-4.13-4.85-1.9 0-2.75 1.05-3.23 1.78V8.98H9.7V20h3.38v-6.15c0-.33.02-.66.12-.9.26-.66.86-1.34 1.86-1.34 1.31 0 2.0 1 2.0 2.47V20h3.38v-6.33z" },
];

export function FooterSocialLinks() {
  return (
    <ul className="flex items-center gap-3" aria-label="Social media">
      {ICONS.map((icon) => {
        const href = SITE.socials.find((url) => url.includes(icon.match));
        return href ? (
          <li key={icon.label}>
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={icon.label} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1B1B1B] text-white transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155DFC]">
              <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d={icon.path} />
              </svg>
            </a>
          </li>
        ) : null;
      })}
    </ul>
  );
}
