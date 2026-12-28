// Deliberately dark in both themes. The photo is a CSS background, so phones never download it twice.
export function BrandPanel() {
  return (
    <aside className="sticky top-0 hidden h-screen flex-col overflow-hidden bg-slate-900 p-7 text-white lg:flex">
      <div aria-hidden className="absolute inset-0 opacity-10 [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:76px_76px]" />
      <div className="relative flex min-h-0 flex-1 items-end rounded-3xl bg-slate-800 bg-cover bg-[position:52%_center] p-4 [background-image:url(/login-hero.webp)]">
        <div className="w-full rounded-2xl border border-white/20 bg-slate-900/80 p-5 backdrop-blur">
          <p className="text-lg font-semibold">Kiosk &amp; guard time clock with automated payroll</p>
          <p className="mt-1 text-sm text-white/85">SSS, PhilHealth and Pag-IBIG computations for local teams.</p>
          <p className="mt-3 text-xs text-white/60">Made for security agencies, stores and offices.</p>
        </div>
      </div>
    </aside>
  );
}
