import Link from "next/link";
import { CrossPattern } from "./CrossPattern";
import { Section } from "./Section";

type CampusSummary = {
  id: string;
  key: string;
  name: string;
  _count: { members: number; units: number; campusFamilies: number };
};

export function CampusesSection({ campuses }: { campuses: CampusSummary[] }) {
  return (
    <Section className="py-16 sm:py-24" eyebrow="Our campuses" title="One fellowship. Two distinct campus communities.">
      <div className="grid gap-6 lg:grid-cols-2">
        {campuses.map((campus) => (
          <Link
            key={campus.id}
            href={`/campuses/${campus.key.toLowerCase()}`}
            className="group relative overflow-hidden rounded-3xl bg-[#17162e] p-7 text-white transition hover:-translate-y-1 sm:p-9"
          >
            <CrossPattern className="absolute -right-12 -top-10 h-44 w-44 text-white/[0.07]" />
            <div className="relative">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8fc4]">{campus.key} campus</p>
              <h3 className="mt-2 font-display text-3xl">{campus.name}</h3>
              <p className="mt-3 max-w-md text-sm leading-7 text-indigo-100/75">
                A campus community with its own Main House Executive Council, units, families, programmes and
                announcements.
              </p>
              <div className="mt-6 flex flex-wrap gap-5 text-sm">
                {campus._count.members > 0 ? <span><strong className="text-lg">{campus._count.members}</strong> members</span> : null}
                <span><strong className="text-lg">{campus._count.units}</strong> units</span>
                <span><strong className="text-lg">{campus._count.campusFamilies}</strong> families</span>
              </div>
              <p className="mt-7 text-sm font-bold text-[#ff8fc4]">Visit {campus.key} campus →</p>
            </div>
          </Link>
        ))}
      </div>
    </Section>
  );
}
