import { CrossPattern } from "./CrossPattern";

export function HeroArt() {
  return (
    <div className="relative mx-auto aspect-[4/5] w-full max-w-md" aria-hidden="true">
      <div className="absolute inset-0 rounded-[2.5rem] bg-[#ef476f]/15 blur-2xl" />
      <div className="absolute inset-4 overflow-hidden rounded-[2rem] border border-white/15 bg-[#23214a] shadow-[0_40px_90px_-40px_rgba(0,0,0,0.8)]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_18%,rgba(233,30,140,0.5),transparent_45%),radial-gradient(circle_at_20%_100%,rgba(59,59,152,0.9),transparent_55%)]" />
        <CrossPattern className="absolute inset-0 h-full w-full text-white/[0.06]" />
        <div className="absolute left-7 top-7 text-[10px] font-bold uppercase tracking-[0.3em] text-white/60">National movement</div>
        <div className="absolute right-7 top-7 text-[10px] font-bold uppercase tracking-[0.3em] text-white/60">1968</div>

        <div className="absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20" />
        <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative h-40 w-28">
            <div className="absolute left-1/2 top-0 h-40 w-4 -translate-x-1/2 rounded-full bg-[#ff8fc4]" />
            <div className="absolute left-0 top-11 h-4 w-28 rounded-full bg-[#ff8fc4]" />
          </div>
        </div>

        <div className="absolute bottom-9 left-7 right-7">
          <p className="font-display text-3xl leading-[1.05] text-white">Students reaching students.</p>
          <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-4 text-[10px] font-bold uppercase tracking-[0.22em] text-white/55">
            <span>GK</span>
            <span className="h-1 w-1 rounded-full bg-[#ff8fc4]" />
            <span>Bosso</span>
            <span className="h-1 w-1 rounded-full bg-[#ff8fc4]" />
            <span>FUTMinna</span>
          </div>
        </div>
      </div>
    </div>
  );
}
