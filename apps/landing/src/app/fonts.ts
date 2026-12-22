import { Figtree } from "next/font/google";

// Figtree (SIL OFL), the same family the Gloceries apps use. Next.js
// self-hosts it; weights 300–900 and real italics, no browser CSS imports.
export const appFont = Figtree({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-app",
  display: "swap",
});
