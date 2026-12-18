import Image from "next/image";
import { landing, SHOW_ASSESSMENT, START_HREF } from "@/content/landing";
import { Container, StartLink } from "./ui";

/** Dark top bar and the white header with lockup, section links and Start application (screen 01). */
export function Header() {
  const { topBar, nav, startButton, programmeName } = landing;
  const links = nav.filter((l) => SHOW_ASSESSMENT || !("assessment" in l && l.assessment));

  return (
    <header>
      <div className="bg-ink text-white">
        <Container className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 py-2.5 text-center text-sm">
          {/* Days left: hidden while no closing date is set (PRD 4.1). */}
          <p>{[topBar.closes, topBar.free].filter(Boolean).join(" · ")}</p>
          <a href={START_HREF} className="font-semibold underline underline-offset-4">
            {topBar.start}
          </a>
        </Container>
      </div>

      <div className="border-b border-off-white bg-page">
        <Container className="flex items-center justify-between gap-6 py-3">
          <a href="#top" className="shrink-0">
            <Image
              src="/brand/logo_white_bg.png"
              alt={programmeName}
              width={535}
              height={103}
              priority
              className="h-auto w-[180px] sm:w-[230px]"
            />
          </a>
          <nav aria-label="Sections" className="hidden lg:block">
            <ul className="flex flex-wrap gap-x-7 gap-y-1 text-[15px] text-ink">
              {links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="inline-block py-2 hover:text-blue hover:underline underline-offset-4">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <StartLink tone="blue" className="max-w-[180px] px-5 text-[13px] leading-tight">
            {startButton}
          </StartLink>
        </Container>
      </div>
    </header>
  );
}
