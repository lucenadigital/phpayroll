import Link from 'next/link';
import { Shield } from 'lucide-react';
import { SiteLinks } from './SiteLinks';
import { SITE } from '@/lib/site';

// Same header, width and cards as the dashboard
export function InfoPage({ title, updated, sections }: { title: string; updated?: string; sections: [string, string][] }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-card/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-ink"><Shield className="h-4 w-4" /></span>
            {SITE.name}
          </Link>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link href="/login" className="text-ink-muted hover:text-ink">Log in</Link>
            <Link href="/demo" className="rounded-lg bg-accent px-3 py-2 text-accent-ink hover:bg-accent-hover">Try it free</Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          {updated && <p className="text-sm text-ink-muted">Last updated: {updated}</p>}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {sections.map(([heading, text]) => (
            <section key={heading} className="rounded-xl border border-line bg-card p-5 shadow-xs">
              <h2 className="mb-2 text-sm font-semibold">{heading}</h2>
              <p className="text-sm leading-relaxed text-ink-muted">{text}</p>
            </section>
          ))}
        </div>
        <p className="text-sm">Contact: <a className="text-accent underline" href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a></p>
      </main>
      <footer className="border-t border-line bg-card py-4"><SiteLinks /></footer>
    </div>
  );
}
