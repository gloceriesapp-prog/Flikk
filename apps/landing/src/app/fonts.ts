import { Outfit } from "next/font/google";

// Outfit for the whole website (variable, weights 100-900). Next.js
// self-hosts it: no Google Fonts request from the browser, no layout shift.
export const appFont = Outfit({
  subsets: ["latin"],
  variable: "--font-app",
  display: "swap",
});
