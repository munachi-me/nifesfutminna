import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Prose, Section } from "@/components/public/Section";
import { LOCAL_THEMES, SITE, STRATEGIES } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "About",
  description:
    "Who we are, why we exist, and how the NIFES FUTMinna chapter relates to the national Nigeria Fellowship of Evangelical Students.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About NIFES FUTMinna"
        title="A campus fellowship with a clear calling."
        intro="NIFES FUTMinna is the campus expression of the Nigeria Fellowship of Evangelical Students at the Federal University of Technology, Minna. We are a student-led, Christ-centred community at Gidan Kwano and Bosso."
        meta={
          <div className="flex flex-col gap-1 text-xs font-bold uppercase tracking-[0.16em] text-white/55 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <span>National movement since 1968</span>
            <span className="hidden text-[#ff8fc4] sm:inline" aria-hidden>•</span>
            <span>Two campuses</span>
            <span className="hidden text-[#ff8fc4] sm:inline" aria-hidden>•</span>
            <span>Students reaching students</span>
          </div>
        }
      />

      <Section className="py-16 sm:py-24" eyebrow="What NIFES is" title="An indigenous student movement, not a church denomination.">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <Prose>
            <p>
              The Nigeria Fellowship of Evangelical Students (NIFES) is an indigenous, non-governmental,
              interdenominational movement of evangelical Christian students in Nigeria&apos;s tertiary institutions.
              It reaches students through small-group Bible studies, evangelism, prayer meetings, large-group
              meetings, biblical discipleship, leadership training and conferences.
            </p>
            <p>
              NIFES is a specialised arm of the church on campus. It complements the ministry of local churches
              without becoming a denomination. Students from different church backgrounds gather around the truth of
              Scripture, the person of Jesus Christ and the mission of God.
            </p>
            <p>
              The FUTMinna chapter is part of that national movement. Our campus expression is shaped by the same
              vision, mission, values and doctrinal basis, but it is lived out in the particular context of Gidan
              Kwano and Bosso.
            </p>
          </Prose>
          <aside className="rounded-2xl border border-[#ded4c4] bg-[#fbf7ef] p-6">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c2186f]">At a glance</p>
            <dl className="mt-4 grid gap-4 text-sm">
              <div><dt className="font-semibold text-[#17162e]">National body</dt><dd className="mt-1 text-[#625b6d]">{SITE.national.name}</dd></div>
              <div><dt className="font-semibold text-[#17162e]">National inauguration</dt><dd className="mt-1 text-[#625b6d]">31 August 1968, Ilorin</dd></div>
              <div><dt className="font-semibold text-[#17162e]">National office</dt><dd className="mt-1 text-[#625b6d]">Jos, Plateau State</dd></div>
              <div><dt className="font-semibold text-[#17162e]">Campus presence</dt><dd className="mt-1 text-[#625b6d]">Gidan Kwano (GK) and Bosso</dd></div>
              <div><dt className="font-semibold text-[#17162e]">Global affiliation</dt><dd className="mt-1 text-[#625b6d]">International Fellowship of Evangelical Students (IFES)</dd></div>
            </dl>
          </aside>
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="eyebrow">How we live</p>
              <h2 className="mt-3 font-display text-3xl leading-tight text-[#17162e] sm:text-4xl">
                Word-centred. Community-shaped. Mission-minded.
              </h2>
              <p className="mt-4 text-sm leading-7 text-[#625b6d]">
                These three local themes are how the chapter has described its life publicly. They are not a
                replacement for the national values; they are a campus translation of them.
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-3">
              {LOCAL_THEMES.map((theme) => (
                <div key={theme.label}>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#c2186f]">{theme.label}</p>
                  <h3 className="mt-2 font-display text-xl text-[#17162e]">{theme.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-[#625b6d]">{theme.body}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <Section className="py-16 sm:py-24" eyebrow="National and local" title="One movement, two levels of responsibility.">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#ded4c4] p-6">
            <h3 className="font-display text-2xl text-[#17162e]">National NIFES</h3>
            <p className="mt-3 text-sm leading-7 text-[#625b6d]">
              The national movement holds the vision, mission, doctrinal basis, core values and cardinal strategies.
              It provides training, conferences, mission mobilisation and national leadership for campus groups across
              Nigeria.
            </p>
            <a href={SITE.national.url} target="_blank" rel="noreferrer noopener" className="public-link mt-4 inline-flex text-sm">
              Visit nifes.org.ng ↗
            </a>
          </div>
          <div className="rounded-2xl border border-[#ded4c4] p-6">
            <h3 className="font-display text-2xl text-[#17162e]">NIFES FUTMinna</h3>
            <p className="mt-3 text-sm leading-7 text-[#625b6d]">
              The chapter expresses that national identity locally through campus fellowship, units, families,
              discipleship groups, programmes, evangelism and service. Campus leadership is responsible for the
              particular needs and rhythms of GK and Bosso.
            </p>
            <Link href="/campuses" className="public-link mt-4 inline-flex text-sm">Explore our campuses →</Link>
          </div>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STRATEGIES.map((strategy) => (
            <div key={strategy.title} className="border-t border-[#dcd2c2] pt-4">
              <h3 className="font-display text-xl text-[#17162e]">{strategy.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#625b6d]">{strategy.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <section className="bg-[#17162e] py-16 text-white sm:py-20">
        <Container className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#ff8fc4]">Find your place</p>
            <h2 className="mt-3 font-display text-4xl leading-tight">The fellowship is incomplete without you.</h2>
            <p className="mt-4 max-w-2xl text-base leading-8 text-indigo-100/80">
              Whether you are exploring faith, newly committed to Christ or have been walking with him for years,
              there is a place for you to belong, grow and serve.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href="/register" className="rounded-full bg-white px-6 py-3 text-sm font-bold text-[#17162e] transition hover:bg-[#ff8fc4]">Join the fellowship</Link>
            <Link href="/contact" className="rounded-full border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">Contact us</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
