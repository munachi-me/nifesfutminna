import Link from "next/link";
import { Container } from "./Container";

const RHYTHM = [
  { day: "Sunday", title: "Celebration service", time: "2:30 PM", place: "Chapel of Grace · GK & Bosso" },
  { day: "Tuesday", title: "Prayer & Bible study", time: "7:00 PM", place: "Chapel of Grace · GK & Bosso" },
  { day: "Through the week", title: "Discipleship Cell Groups", time: "GK campus", place: "Small groups, real care" },
] as const;

export function HomeRhythm() {
  return (
    <section className="bg-[#ece4d6] py-16 sm:py-24 lg:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
        <div>
          <p className="eyebrow">The weekly rhythm</p>
          <h2 className="display mt-4 max-w-[8ch] text-5xl text-[#111016] sm:text-6xl lg:text-[5.2rem]">Come as you are.</h2>
          <p className="mt-6 max-w-sm text-base leading-7 text-[#4d4852]">
            Walk in, sit with us, and bring your questions. You do not need to have it all figured out.
          </p>
          <Link href="/contact" className="public-btn public-btn-dark mt-7">
            Plan a visit <span aria-hidden>↗</span>
          </Link>
        </div>

        <div className="border-t border-[#111016]/20">
          {RHYTHM.map((item) => (
            <div key={item.title} className="grid gap-2 border-b border-[#111016]/20 py-5 sm:grid-cols-[7rem_1fr_auto] sm:items-baseline sm:gap-6">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#b01360]">{item.day}</p>
              <div>
                <h3 className="font-display text-xl font-extrabold tracking-[-0.03em] text-[#111016]">{item.title}</h3>
                <p className="mt-1 text-sm text-[#5c5661]">{item.place}</p>
              </div>
              <p className="font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016]">{item.time}</p>
            </div>
          ))}
          <p className="mt-4 text-[11px] leading-5 text-[#6c6570]">
            Times are shown as previously published. Confirm current details with campus leadership.
          </p>
        </div>
      </Container>
    </section>
  );
}
