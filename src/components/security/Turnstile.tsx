'use client';

import { useEffect, useRef } from 'react';
import { useFormStatus } from 'react-dom';
import Script from 'next/script';

type Api = { render: (el: HTMLElement, o: { sitekey: string }) => string; reset: (id: string) => void; remove: (id: string) => void };
const api = () => (window as unknown as { turnstile?: Api }).turnstile;
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Put inside a form: it adds the token field. A token works once, so it renews after each try. */
export function Turnstile({ busy = false }: { busy?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  const wasBusy = useRef(false);

  function show() {
    if (SITE_KEY && box.current && !id.current && api()) id.current = api()!.render(box.current, { sitekey: SITE_KEY });
  }

  useEffect(() => () => {
    if (id.current) api()?.remove(id.current);
    id.current = null;
  }, []);

  useEffect(() => {
    if (wasBusy.current && !busy && id.current) api()?.reset(id.current);
    wasBusy.current = busy;
  }, [busy]);

  if (!SITE_KEY) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={show} />
      <div ref={box} className="flex min-h-[65px] justify-center" />
    </>
  );
}

/** For forms that use a Server Action directly. */
export function FormTurnstile() {
  return <Turnstile busy={useFormStatus().pending} />;
}
