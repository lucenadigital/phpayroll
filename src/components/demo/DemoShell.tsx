'use client';

import { useEffect, useState } from 'react';
import { Logo } from '@/components/site/Logo';
import { SiteLinks } from '@/components/site/SiteLinks';
import { PhotoSlider, type Slide } from '@/components/ui/PhotoSlider';

const SLIDES: Slide[] = [
  { name: 'demo-guard', title: 'For security agencies', text: 'Guards clock in from their phones, with 12-hour duty and overtime.', position: '59% 15%' },
  { name: 'demo-store', title: 'For stores and offices', text: 'Staff clock in with a PIN on one shared screen.', position: '64% 20%' },
];

/** Pointing at a choice with data-slide shows its photo; otherwise the photos take turns. */
export function DemoShell({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setActive((a) => (a + 1) % SLIDES.length), 5000);
    return () => clearInterval(timer);
  }, [paused, active]);

  function follow(e: React.SyntheticEvent) {
    const choice = (e.target as HTMLElement).closest<HTMLElement>('[data-slide]');
    setPaused(Boolean(choice));
    if (choice) setActive(Number(choice.dataset.slide));
  }

  return (
    <main className="flex min-h-screen flex-col bg-card text-ink lg:grid lg:grid-cols-2">
      <aside className="relative h-64 shrink-0 sm:h-80 lg:sticky lg:top-0 lg:order-2 lg:h-screen lg:bg-slate-900 lg:p-7">
        <div aria-hidden className="absolute inset-0 hidden opacity-10 [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:76px_76px] lg:block" />
        <div className="relative h-full">
          <PhotoSlider slides={SLIDES} active={active} onSelect={setActive} />
        </div>
      </aside>
      <div onPointerOver={follow} onFocus={follow} onPointerLeave={() => setPaused(false)}
        className="relative -mt-8 flex flex-1 items-center justify-center rounded-t-3xl bg-card px-5 py-14 lg:mt-0 lg:rounded-none">
        <div className="absolute left-5 top-10 lg:left-9 lg:top-9"><Logo /></div>
        <div className="w-full max-w-md space-y-5 pt-16 text-center">{children}<SiteLinks /></div>
      </div>
    </main>
  );
}
