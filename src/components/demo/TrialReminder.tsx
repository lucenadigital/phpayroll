'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { askConfirm } from '@/components/ui/Dialog';

const EVERY_MS = 30 * 60_000;
const TICK_MS = 15_000;
const KEY = 'trialActiveMs';

/** Counts time actually spent using the app, not time with an idle or hidden tab. */
export function TrialReminder() {
  const router = useRouter();

  useEffect(() => {
    let lastInput = Date.now();
    const touch = () => { lastInput = Date.now(); };
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll'];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));

    const timer = setInterval(async () => {
      if (document.hidden || Date.now() - lastInput > 60_000) return;
      const total = Number(localStorage.getItem(KEY) ?? 0) + TICK_MS;
      localStorage.setItem(KEY, String(total >= EVERY_MS ? 0 : total));
      if (total >= EVERY_MS && (await askConfirm('Do you enjoy the app? Register now to keep your work.', 'Register now', "No, I'll keep trying first"))) {
        router.push('/demo/register');
      }
    }, TICK_MS);

    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, touch));
    };
  }, [router]);

  return null;
}
