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
  // Programme name from config. Page titles and descriptions: [TBC] copy (PRD 9.5.4).
  title: config.programmeName,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
