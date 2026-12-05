import Link from "next/link";
import { Section } from "./Section";

const ACTIVITIES: ReadonlyArray<readonly [string, string]> = [
  ["Evangelism", "Helping students meet Jesus Christ through personal witness, campus outreach and clear gospel conversations."],
  ["Discipleship", "Walking with new believers and growing members through follow-up, accountability and practical obedience."],
  ["Bible study", "Opening Scripture together, learning to study it carefully and letting the Word shape conviction and conduct."],
  ["Prayer", "Seeking God together for the campus, the church, the nation and the needs we carry as students."],
  ["Missions", "Learning God's heart for the nations and helping students find their place in his global mission."],
  ["Leadership", "Forming servant-leaders who can carry responsibility with character, competence and humility."],
  ["Fellowship", "Building a community where students are known, cared for and strengthened in their faith."],
  ["Academic life", "Encouraging excellence, vocational stewardship and faithful presence in the classroom and beyond."],
];

export function ActivitiesSection() {
  return (
    <div id="what-we-do">
      <Section className="py-16 sm:py-24" eyebrow="What we do" title="The ordinary work of a living fellowship." intro="Evangelism and discipleship are not programmes we announce and move past. They are practices we return to: prayer, Scripture, relationships, service and mission.">
        <div className="grid gap-0 border-y border-[#dcd2c2] sm:grid-cols-2 lg:grid-cols-4">
          {ACTIVITIES.map(([title, body], index) => (
            <div key={title} className="border-b border-[#dcd2c2] px-0 py-6 sm:px-6 sm:odd:border-r lg:border-r lg:last:border-r-0 lg:even:border-r">
              <span className="text-[11px] font-bold tracking-[0.2em] text-[#c2186f]">{String(index + 1).padStart(2, "0")}</span>
              <h3 className="mt-2 font-display text-xl text-[#17162e]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#625b6d]">{body}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-4 text-sm font-semibold">
          <Link href="/fellowship" className="public-link">Fellowship life →</Link>
          <Link href="/fellowship/units" className="public-link">Units →</Link>
          <Link href="/fellowship/families" className="public-link">Families →</Link>
        </div>
      </Section>
    </div>
  );
}
