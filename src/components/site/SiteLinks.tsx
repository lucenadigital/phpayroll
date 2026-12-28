import Link from 'next/link';

export function SiteLinks() {
  return (
    <nav className="flex justify-center gap-4 text-xs text-ink-muted">
      {[['/about', 'About'], ['/privacy', 'Privacy'], ['/terms', 'Terms']].map(([href, label]) => (
        <Link key={href} href={href} className="underline">{label}</Link>
      ))}
    </nav>
  );
}
