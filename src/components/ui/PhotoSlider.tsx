'use client';

export interface Slide { name: string; title: string; text: string; position: string }

/** Slides /public/{name}.webp with an elastic bounce. */
export function PhotoSlider({ slides, active, onSelect }: { slides: Slide[]; active: number; onSelect: (i: number) => void }) {
  return (
    <div className="relative h-full overflow-hidden bg-slate-800 lg:rounded-3xl">
      <div
        className="flex h-full transition-transform duration-[900ms] ease-[cubic-bezier(0.68,-0.35,0.27,1.35)] motion-reduce:transition-none"
        style={{ transform: `translateX(-${active * 100}%)` }}
      >
        {slides.map((s, i) => (
          <figure key={s.name} aria-hidden={i !== active} className="relative h-full w-full shrink-0">
            <img src={`/${s.name}.webp`} srcSet={`/${s.name}-small.webp 800w, /${s.name}.webp 1344w`}
              sizes="(min-width: 1024px) 100vw, (min-width: 640px) 100vw, 200vw" alt=""
              className="h-full w-full object-cover" style={{ objectPosition: s.position }} />
            <figcaption className="absolute inset-x-4 bottom-12 hidden rounded-2xl border border-white/20 bg-slate-900/80 p-5 text-white backdrop-blur lg:block">
              <p className="text-lg font-semibold">{s.title}</p>
              <p className="mt-1 text-sm text-white/85">{s.text}</p>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-10 flex justify-center gap-2 lg:bottom-4">
        {slides.map((s, i) => (
          <button key={s.name} type="button" onClick={() => onSelect(i)} aria-label={`Show photo ${i + 1}`} aria-current={i === active}
            className={`h-2.5 rounded-full shadow transition-all ${i === active ? 'w-7 bg-white' : 'w-2.5 bg-white/60'}`} />
        ))}
      </div>
    </div>
  );
}
