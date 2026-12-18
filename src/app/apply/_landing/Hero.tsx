import { landing, SHOW_ASSESSMENT } from "@/content/landing";
import { Container, Eyebrow, StartLink } from "./ui";

/**
 * Blue hero with the key dates card. The screenshot's live countdown and
 * "Applications close" line are left out while no closing date is set (PRD 4.1).
 */
export function Hero() {
  const { hero, datesCard, startButton } = landing;
  return (
    <section aria-labelledby="hero-title" className="bg-blue text-white">
      <Container className="grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <Eyebrow light>{hero.eyebrow}</Eyebrow>
          <h1
            id="hero-title"
            className="mt-5 text-5xl leading-[0.98] font-bold tracking-tight uppercase sm:text-6xl lg:text-[64px]"
          >
            {hero.title}
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-white-soft">{hero.body}</p>
          <div className="mt-9 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
            <StartLink tone="white" className="w-full sm:w-auto">
              {startButton}
            </StartLink>
            {SHOW_ASSESSMENT && (
              <a href="#how-its-judged" className="font-semibold underline underline-offset-4">
                {hero.judgedLink}
              </a>
            )}
          </div>
        </div>

        <div className="bg-page p-8 text-ink">
          <h2 className="text-xs font-semibold tracking-[0.2em] text-blue uppercase">{datesCard.title}</h2>
          {datesCard.closesLine && <p className="mt-4">{datesCard.closesLine}</p>}
          <dl className="mt-2">
            {datesCard.rows.map((r) => (
              <div key={r.label} className="flex justify-between gap-4 border-t border-off-white py-4 first:border-t-0">
                <dt>{r.label}</dt>
                <dd className="text-right font-semibold text-blue">{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Container>
    </section>
  );
}
