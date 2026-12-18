import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { config } from "@/lib/config";
import "./globals.css";

// Self-hosted: downloaded at build time and served from our own domain, so
// visitors' browsers never contact Google (PRD 9.5.6, 10.2).
const poppins = Poppins({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  // Programme name from config (PRD 9.5.4). Each page sets its own title:
  // "Step 4 of 11 · Leadership · {programme name}" (WCAG 2.4.2).
  title: { default: config.programmeName, template: `%s · ${config.programmeName}` },
};

/** WCAG 2.4.1. Wording: the project lead, 15 Dec 2026. */
const SKIP_LINK = "Skip to main content";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {/* The first stop on every page; shown when focused. Each page's <main> has id="main-content". */}
        <a
          href="#main-content"
          id="skip-link"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-page focus:px-5 focus:font-medium focus:text-blue focus:shadow-lg"
        >
          {SKIP_LINK}
        </a>
        {children}
      </body>
    </html>
  );
}
