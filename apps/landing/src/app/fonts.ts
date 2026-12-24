import { DM_Sans, Inter } from "next/font/google";

// DM Sans for the site; Inter for the shop shelves (product cards, category
// tiles, shelf titles). Next.js self-hosts both: no Google Fonts request from
// the browser, no layout shift.
export const appFont = DM_Sans({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-app",
  display: "swap",
});

export const shelfFont = Inter({
  subsets: ["latin"],
  variable: "--font-shelf",
  display: "swap",
});
