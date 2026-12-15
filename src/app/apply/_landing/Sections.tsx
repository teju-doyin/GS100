import { landing } from "@/content/landing";
import { DaysLeft } from "./DaysLeft";
import { Container, Eyebrow, SectionTitle, StartLink } from "./ui";

/** The stats, with the Overview card (PRD 4.1) beside them on desktop and below them on mobile. */
export function Stats() {
  return (
    <section aria-label="At a glance" className="bg-cream">
      <Container className="grid items-start gap-10 py-12 lg:grid-cols-[1fr_360px]">
        <dl className="grid grid-cols-2 gap-8 self-center">
          {landing.stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end">
              <dt className="mt-2 max-w-[230px] text-sm text-ink">{s.label}</dt>
              <dd className="text-6xl font-bold tracking-tight text-blue">{s.value}</dd>
            </div>
          ))}
        </dl>
        <Overview />
      </Container>
    </section>
  );
}

/** PRD 4.1 Overview card. Days left and Closes only when a closing date is set. */
function Overview() {
  const o = landing.overview;
  return (
    <aside id="overview" aria-labelledby="overview-title" className="bg-page p-8 text-ink">
      <h2 id="overview-title" className="text-xs font-semibold tracking-[0.2em] text-blue uppercase">
        {o.title}
      </h2>
      {o.closingDateIso && (
        <div className="mt-4">
          <DaysLeft closingDateIso={o.closingDateIso} words={o.daysLeft} />
          {o.closes && <p className="mt-1">{o.closes}</p>}
        </div>
      )}
      <dl className="mt-2">
        {o.rows.map((r) => (
          <div key={r.label} className="flex justify-between gap-4 border-t border-off-white py-3 first:border-t-0">
            <dt>{r.label}</dt>
            <dd className="text-right font-semibold text-blue">{r.value}</dd>
          </div>
        ))}
      </dl>
      <StartLink tone="blue" className="mt-4 w-full">
        {landing.startButton}
      </StartLink>
    </aside>
  );
}

export function WhyApply() {
  const { title, items } = landing.whyApply;
  return (
    <section aria-labelledby="why-apply" className="bg-page">
      <Container className="py-20">
        <SectionTitle id="why-apply">{title}</SectionTitle>
        <ul className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((i) => (
            <li key={i.title} className="border-t-[5px] border-blue pt-6">
              <h3 className="text-xl font-semibold text-ink">{i.title}</h3>
              <p className="mt-2 leading-relaxed text-helper">{i.body}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export function WhoCanApply() {
  const { title, intro, items } = landing.whoCanApply;
  return (
    <section aria-labelledby="who-can-apply" className="scroll-mt-4 bg-cream">
      <Container className="grid gap-10 py-20 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <SectionTitle id="who-can-apply">{title}</SectionTitle>
          <p className="mt-6 text-lg leading-relaxed text-ink">{intro}</p>
        </div>
        <ul>
          {items.map((i) => (
            <li key={i.title} className="flex gap-6 border-t border-off-white py-5 last:border-b">
              <svg aria-hidden="true" viewBox="0 0 32 32" className="size-8 shrink-0">
                <circle cx="16" cy="16" r="16" className="fill-blue" />
                <path d="M10.5 16.5l3.5 3.5 7.5-7.5" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div>
                <h3 className="font-semibold text-ink">{i.title}</h3>
                <p className="mt-1 text-helper">{i.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export function Categories() {
  const { title, intro, items } = landing.categories;
  return (
    <section aria-labelledby="categories" className="scroll-mt-4 bg-blue text-white">
      <Container className="py-20">
        <SectionTitle id="categories" light>
          {title}
        </SectionTitle>
        <p className="mt-6 max-w-3xl text-lg leading-relaxed text-white-soft">{intro}</p>
        <ul className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
          {items.map((c) => (
            <li key={c.code} className="border-t-[3px] border-white pt-6">
              <p className="text-4xl font-bold">{c.code}</p>
              <h3 className="mt-3 text-lg leading-snug font-semibold">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white-soft">{c.body}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export function HowItWorks() {
  const { title, steps } = landing.howItWorks;
  return (
    <section aria-labelledby="how-it-works" className="scroll-mt-4 bg-cream">
      <Container className="py-20">
        <SectionTitle id="how-it-works">{title}</SectionTitle>
        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((s, i) => {
            const dark = "highlight" in s && s.highlight;
            return (
              <li key={s.title} className={`p-6 ${dark ? "bg-blue text-white" : "bg-page text-ink"}`}>
                <p aria-hidden="true" className={`text-5xl font-bold ${dark ? "text-white" : "text-blue"}`}>
                  {i + 1}
                </p>
                <h3 className="mt-4 text-lg leading-snug font-semibold">{s.title}</h3>
                <p className={`mt-3 text-sm leading-relaxed ${dark ? "text-white-soft" : "text-helper"}`}>{s.body}</p>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}

/** Hidden while SHOW_ASSESSMENT is false (PRD open question 7). Self-contained so it can be removed. */
export function Assessment() {
  const { title, intro, criteria, spectrumTitle, spectrumIntro, levels } = landing.assessment;
  return (
    <section aria-labelledby="how-its-judged" className="scroll-mt-4 bg-page">
      <Container className="py-20">
        <SectionTitle id="how-its-judged">{title}</SectionTitle>
        <p className="mt-6 max-w-3xl text-lg leading-relaxed text-ink">{intro}</p>
        <ul className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {criteria.map((c) => (
            <li key={c.letter} className="border-t-[5px] border-blue pt-6">
              <p aria-hidden="true" className="text-6xl font-bold text-blue">
                {c.letter}
              </p>
              <p className="mt-1 text-xs font-semibold tracking-[0.15em] text-helper uppercase">{c.step}</p>
              <h3 className="mt-2 text-xl font-semibold text-ink">{c.title}</h3>
              <p className="mt-2 text-helper">{c.body}</p>
            </li>
          ))}
        </ul>

        <h3 className="mt-20 text-2xl font-bold tracking-tight text-ink uppercase">{spectrumTitle}</h3>
        <p className="mt-3 max-w-3xl text-ink">{spectrumIntro}</p>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {levels.map((l) => (
            <li key={l.value} className="border border-off-white p-5">
              <div aria-hidden="true" className="flex gap-1 border border-off-white px-5 py-4">
                {[1, 2, 3, 4].map((step) => (
                  <span key={step} className={`h-1.5 flex-1 ${step <= l.value ? "bg-blue" : "bg-off-white"}`} />
                ))}
              </div>
              <p className="mt-5 font-semibold text-ink">
                {l.value} · {l.label}
              </p>
              <p className="mt-2 text-sm text-helper">{l.description}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

export function Champions() {
  const { eyebrow, title, body, stats } = landing.champions;
  return (
    <section aria-labelledby="champions" className="scroll-mt-4 bg-ink text-white">
      <Container className="grid gap-12 py-20 lg:grid-cols-2">
        <div>
          <Eyebrow light>{eyebrow}</Eyebrow>
          <div className="mt-4">
            <SectionTitle id="champions" light>
              {title}
            </SectionTitle>
          </div>
          <p className="mt-6 text-lg leading-relaxed">{body}</p>
        </div>
        <dl className="grid grid-cols-3 gap-4 self-start">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end border-t-[3px] border-white pt-5">
              <dt className="mt-2 text-sm">{s.label}</dt>
              <dd className="text-5xl font-bold tracking-tight sm:text-6xl">{s.value}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}

export function Closing() {
  const { title, button } = landing.closing;
  return (
    <section aria-labelledby="closing" className="bg-blue text-white">
      <Container className="flex flex-col items-start justify-between gap-8 py-20 sm:flex-row sm:items-center">
        <SectionTitle id="closing" light>
          {title}
        </SectionTitle>
        <StartLink tone="white">{button}</StartLink>
      </Container>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="bg-page">
      <Container className="py-8 text-sm text-helper">
        <p>{landing.footer.organiser}</p>
      </Container>
    </footer>
  );
}
