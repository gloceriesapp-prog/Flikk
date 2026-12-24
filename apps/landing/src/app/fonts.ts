import { Inter_Tight } from "next/font/google";

// Inter Tight for the whole website (variable, weights 100-900). Next.js
// self-hosts it: no Google Fonts request from the browser, no layout shift.
export const appFont = Inter_Tight({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-app",
  display: "swap",
});
