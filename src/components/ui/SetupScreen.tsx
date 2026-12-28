import { ShieldCheck } from 'lucide-react';

/** Centered card over a light blue grid that fades out toward the top. */
export function SetupScreen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center bg-surface p-4 text-ink">
      <div aria-hidden className="absolute inset-0 -z-10 [background-image:linear-gradient(rgb(56_189_248/0.35)_1px,transparent_1px),linear-gradient(90deg,rgb(56_189_248/0.35)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:linear-gradient(to_top,black,transparent_85%)]" />
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-card p-6 text-center shadow-sm">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-accent-ink">
          <ShieldCheck className="h-7 w-7" />
        </span>
        <h1 className="text-lg font-bold">{title}</h1>
        {children}
      </div>
    </main>
  );
}
