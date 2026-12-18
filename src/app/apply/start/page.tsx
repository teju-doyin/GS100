import type { Metadata } from "next";
import Image from "next/image";
import { landing } from "@/content/landing";
import { StartForm } from "./StartForm";

/**
 * /apply/start: Start application (PRD 5.7). A plain page with no side
 * effects of its own, so crawlers and link previews that follow the landing
 * page's link create nothing. The session and draft are created only when
 * the form is submitted (automatically with JavaScript).
 */
export const metadata: Metadata = {
  title: landing.startButton,
  robots: { index: false, follow: false },
};

export default function StartPage() {
  return (
    <>
      <header className="border-b border-off-white bg-page">
        <div className="mx-auto w-full max-w-[1120px] px-5 py-3 sm:px-8">
          <a href="/apply" className="inline-block">
            <Image
              src="/brand/logo_white_bg.png"
              alt={landing.programmeName}
              width={535}
              height={103}
              priority
              className="h-auto w-[180px] sm:w-[230px]"
            />
          </a>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto outline-none w-full max-w-[1120px] px-5 py-16 sm:px-8">
        <h1 className="mb-6 text-2xl font-semibold text-ink">{landing.startButton}</h1>
        <StartForm buttonLabel={landing.startButton} />
      </main>
    </>
  );
}
