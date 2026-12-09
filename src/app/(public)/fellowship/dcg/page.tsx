import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Discipleship Cell Groups (DCG)",
  description:
    "Discipleship Cell Groups at NIFES FUTMinna: smaller settings for Bible study, care and accountability, currently at the GK campus.",
  path: "/fellowship/dcg",
});

export default function DcgPage() {
  return (
    <>
      <div className="border-b border-[#111016]/10 bg-[#faf7f0]">
        <Container className="py-3">
          <PublicBackLink fallback="/fellowship" label="Fellowship" />
        </Container>
      </div>
      <PageHero
        eyebrow="Discipleship Cell Groups"
        title="Small enough to know you. Serious enough to change you."
        intro="DCG stands for Discipleship Cell Group. These are smaller fellowship settings where students study Scripture, pray, care for one another and practise accountability. DCG currently operates at the GK campus."
      />

      <Section className="py-16 sm:py-24" eyebrow="Why small groups" title="Growth is personal before it is public.">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div className="space-y-5 text-base leading-8 text-[#4a4558]">
            <p>
              A large gathering can teach, inspire and unite. It cannot easily notice the student who is quietly
              drifting, the new believer who has questions, or the leader who is carrying too much. Smaller groups
              make care possible.
            </p>
            <p>
              DCG is where Bible study becomes conversation, prayer becomes specific and discipleship becomes a
              relationship rather than a programme. It reflects the national NIFES value of promoting Christian
              maturity through small groups.
            </p>
            <p>
              DCG groups share a common discipleship outline, while remaining part of the campus fellowship&apos;s
              life and oversight. Group membership and facilitator responsibilities are handled through authorised
              campus processes.
            </p>
          </div>
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#ded4c4] bg-[#fbf7ef] p-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c2186f]">Currently</p>
              <p className="mt-2 font-display text-2xl text-[#17162e]">GK campus only</p>
              <p className="mt-2 text-sm leading-7 text-[#625b6d]">
                DCG is not presented as running at Bosso. We do not publish speculative group assignments, locations
                or meeting times.
              </p>
            </div>
            <div className="rounded-2xl bg-[#17162e] p-6 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8fc4]">For members</p>
              <p className="mt-2 text-sm leading-7 text-indigo-100/80">
                Sign in to see DCG information available to you. Public pages do not expose private member data.
              </p>
              <Link href="/login" className="mt-4 inline-flex text-sm font-bold text-[#ff8fc4]">Member login →</Link>
            </div>
          </div>
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-20">
        <Container>
          <div className="grid gap-8 md:grid-cols-3">
            <div><h3 className="font-display text-xl text-[#17162e]">Study</h3><p className="mt-2 text-sm leading-7 text-[#625b6d]">A shared discipleship outline keeps groups grounded in Scripture and aligned with the fellowship&apos;s teaching.</p></div>
            <div><h3 className="font-display text-xl text-[#17162e]">Care</h3><p className="mt-2 text-sm leading-7 text-[#625b6d]">Facilitators create space to know members, pray for real needs and follow up with gentleness and truth.</p></div>
            <div><h3 className="font-display text-xl text-[#17162e]">Accountability</h3><p className="mt-2 text-sm leading-7 text-[#625b6d]">Students are encouraged to live out what they learn, with honest relationships that help faith become practice.</p></div>
          </div>
        </Container>
      </section>
    </>
  );
}
