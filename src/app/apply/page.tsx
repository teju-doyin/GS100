/**
 * Landing page, /apply (PRD 4.1, design screen 01).
 *
 * The only indexed application page (PRD 9.5.2). Fully static: rendered at
 * build time, no client components, readable without JavaScript (9.5.3).
 * Copy: src/content/landing.ts. Dates and counts: config.
 */
import type { Metadata } from "next";
import { indexingOn } from "@/lib/indexing";
import { landing, SHOW_ASSESSMENT } from "@/content/landing";
import { siteUrl } from "@/lib/config";
import { Header } from "./_landing/Header";
import { Hero } from "./_landing/Hero";
import {
  Assessment,
  Categories,
  Champions,
  Closing,
  Footer,
  HowItWorks,
  Stats,
  WhoCanApply,
  WhyApply,
} from "./_landing/Sections";

const PATH = "/apply";

// PRD 9.5.4. Canonical and og:url need the domain, which is [TBC]: left out until NEXT_PUBLIC_SITE_URL is set.
// og:image / share image: [TBC] (PRD 9.5.4, depends on the hero image).
// Not indexed unless SITE_INDEXING is "on" (src/lib/indexing.ts); the header comes from next.config.ts.
export const metadata: Metadata = {
  ...(siteUrl && { metadataBase: siteUrl, alternates: { canonical: PATH } }),
  ...(!indexingOn() && { robots: { index: false, follow: false } }),
  title: { absolute: landing.meta.title },
  description: landing.meta.description,
  openGraph: {
    type: "website",
    title: landing.meta.title,
    description: landing.meta.description,
    siteName: landing.programmeName,
    locale: "en_GB",
    ...(siteUrl && { url: PATH }),
  },
  twitter: {
    card: "summary_large_image",
    title: landing.meta.title,
    description: landing.meta.description,
  },
};

/** PRD 9.5.5: WebSite and Organization. Event markup only once the Summit is confirmed. */
function StructuredData() {
  const website = {
    "@type": "WebSite",
    name: landing.programmeName,
    ...(siteUrl && { url: new URL(PATH, siteUrl).toString() }),
  };
  const organization = { "@type": "Organization", name: "Alitheia Capital" };
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": [website, organization] });
  return (
    <script
      type="application/ld+json"
      // Escape "<" so the JSON can never close the script tag.
      dangerouslySetInnerHTML={{ __html: json.replace(/</g, "\\u003c") }}
    />
  );
}

export default function LandingPage() {
  return (
    <>
      <StructuredData />
      <div id="top">
        <Header />
        <main id="main-content" tabIndex={-1} className="outline-none">
          <Hero />
          <Stats />
          <WhyApply />
          <WhoCanApply />
          <Categories />
          <HowItWorks />
          {SHOW_ASSESSMENT && <Assessment />}
          <Champions />
          <Closing />
        </main>
        <Footer />
      </div>
    </>
  );
}
