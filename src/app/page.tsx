import Link from 'next/link';
import { RouteDiagram } from '@/components/home/RouteDiagram';

const STEPS = [
  {
    title: 'Start a session',
    body: 'Name it and choose what you’re after: dinner, coffee, drinks. You get a link to send to the group.',
  },
  {
    title: 'Everyone adds where they’re coming from',
    body: 'Each person opens the link and types an address or uses their phone’s location. Nobody needs an account.',
  },
  {
    title: 'Pick a place together',
    body: 'Suggestions update as people join, with each person’s travel time. Choose one and everyone sees it.',
  },
];

export default function HomePage() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:pt-20 lg:pb-24">
        <div>
          <h1 className="display">Meet halfway.</h1>
          <p className="mt-6 max-w-[34ch] text-lg leading-relaxed text-ink-soft sm:text-[1.3125rem]">
            Add where everyone is starting from. We suggest places where the longest
            trip is as short as it can be.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/session/new" className="btn">
              Start a session
            </Link>
            <Link href="/quick" className="btn btn-quiet">
              Quick search
            </Link>
          </div>
          <p className="mt-5 max-w-[46ch] text-[0.9375rem] text-ink-soft">
            A session gives you a link so everyone can add their own location. Quick
            search lets you type them all in yourself.
          </p>
        </div>

        <RouteDiagram />
      </section>

      <section className="border-t border-rule-soft">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <h2 className="heading">How it works</h2>

          <ol className="mt-10 grid gap-8 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="relative grid grid-cols-[2.25rem_1fr] gap-x-4 sm:block">
                <span
                  aria-hidden
                  className="tabular relative z-10 flex size-9 items-center justify-center rounded-full border-[3px] border-ink bg-surface pt-[3px] font-extrabold leading-none"
                >
                  {i + 1}
                </span>
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute left-4 top-9 -bottom-8 w-1 bg-ink sm:left-9 sm:-right-8 sm:top-4 sm:bottom-auto sm:h-1 sm:w-auto"
                  />
                )}
                <div className="sm:mt-5">
                  <h3 className="text-xl font-bold leading-snug">{step.title}</h3>
                  <p className="mt-2 max-w-[34ch] text-ink-soft">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-rule-soft">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-14">
          <h2 className="heading max-w-[18ch]">Halfway on the map isn’t halfway on the road.</h2>
          <div className="max-w-[62ch] space-y-4 text-[1.0625rem] leading-relaxed">
            <p>
              Averaging everyone’s coordinates gives you a point that looks central,
              but it can still leave one person with a much longer ride than the rest.
            </p>
            <p>
              We start from the point with the smallest total distance to everyone,
              shift it towards whoever is farthest away, and look for places around
              it, widening the search if that spot is empty. Then we check real driving
              times from each person to each place and list first the places where
              the longest trip is shortest, so you can see who travels how far before
              you decide.
            </p>
            <p className="text-[0.9375rem] text-ink-soft">
              Travel times, ratings and opening hours come from Google Maps.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-rule-soft">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-ink-soft sm:flex-row sm:justify-between sm:px-6">
          <span className="font-semibold text-ink">Meet me in the middle</span>
          <span>No sign-up. Sessions expire after 24 hours.</span>
        </div>
      </footer>
    </>
  );
}
