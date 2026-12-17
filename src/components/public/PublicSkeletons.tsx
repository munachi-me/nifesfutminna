import { Container } from "./Container";

function Bar({ className = "", tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  return <div className={`public-skeleton ${tone === "dark" ? "public-skeleton--dark" : ""} ${className}`} />;
}

function Status({ label }: { label: string }) {
  return (
    <span className="sr-only" role="status" aria-live="polite" aria-busy="true">
      {label}
    </span>
  );
}

function HeroSkeleton({ label }: { label: string }) {
  return (
    <section className="relative isolate overflow-hidden bg-[#111016] text-white">
      <Status label={label} />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_12%,rgba(233,30,140,0.22),transparent_28rem),radial-gradient(circle_at_12%_95%,rgba(59,59,152,0.48),transparent_34rem)]" />
      <Container className="relative flex min-h-[22rem] flex-col justify-end py-10 sm:min-h-[26rem] sm:py-14 lg:min-h-[30rem]">
        <Bar tone="dark" className="h-2.5 w-28" />
        <Bar tone="dark" className="mt-4 h-12 w-full max-w-3xl sm:h-16" />
        <Bar tone="dark" className="mt-3 h-12 w-3/4 max-w-2xl sm:h-16" />
        <Bar tone="dark" className="mt-5 h-3.5 w-full max-w-xl" />
      </Container>
    </section>
  );
}

function SectionHeadingSkeleton() {
  return (
    <div>
      <Bar className="h-2.5 w-24" />
      <Bar className="mt-3 h-8 w-72 max-w-full" />
      <Bar className="mt-3 h-3.5 w-full max-w-xl" />
    </div>
  );
}

function ProgramCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[1.4rem] border border-[#111016]/10 bg-[#faf7f0]">
      <Bar className="aspect-[16/10] w-full rounded-none" />
      <div className="space-y-3 p-4 sm:p-5">
        <Bar className="h-2.5 w-28" />
        <Bar className="h-6 w-5/6" />
        <Bar className="h-3 w-full" />
        <Bar className="h-3 w-4/5" />
        <div className="flex items-center justify-between border-t border-[#111016]/10 pt-3">
          <Bar className="h-3 w-20" />
          <Bar className="h-3 w-24" />
        </div>
      </div>
    </div>
  );
}

export function PublicProgramsSkeleton() {
  return (
    <>
      <HeroSkeleton label="Loading programs…" />
      <section className="py-12 sm:py-16">
        <Container>
          <SectionHeadingSkeleton />
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => <ProgramCardSkeleton key={index} />)}
          </div>
        </Container>
      </section>
    </>
  );
}

export function PublicProgramDetailSkeleton() {
  return (
    <div className="pb-12 pt-6 sm:pb-16 sm:pt-8">
      <Container className="max-w-5xl">
        <Status label="Loading program…" />
        <Bar className="h-3 w-28" />
        <div className="mt-5 overflow-hidden rounded-3xl border border-[#111016]/10 bg-[#faf7f0]">
          <div className="grid lg:grid-cols-[1.1fr_0.9fr]">
            <Bar className="aspect-[16/10] w-full rounded-none lg:min-h-[360px]" />
            <div className="space-y-4 p-5 sm:p-7">
              <Bar className="h-2.5 w-28" />
              <Bar className="h-9 w-5/6" />
              <Bar className="h-3 w-full" />
              <Bar className="h-3 w-4/5" />
              <div className="grid gap-3 pt-4 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="space-y-2">
                    <Bar className="h-2 w-16" />
                    <Bar className="h-3.5 w-28" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}

export function PublicAnnouncementsSkeleton() {
  return (
    <>
      <HeroSkeleton label="Loading announcements…" />
      <section className="py-12 sm:py-16">
        <Container>
          <SectionHeadingSkeleton />
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="overflow-hidden rounded-2xl border border-[#111016]/10 bg-[#faf7f0]">
                <Bar className="aspect-[16/10] w-full rounded-none" />
                <div className="space-y-3 p-4">
                  <Bar className="h-2.5 w-32" />
                  <Bar className="h-5 w-5/6" />
                  <Bar className="h-3 w-full" />
                  <Bar className="h-3 w-4/5" />
                  <div className="flex justify-between border-t border-[#111016]/10 pt-3">
                    <Bar className="h-3 w-16" />
                    <Bar className="h-3 w-20" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}

export function PublicAnnouncementDetailSkeleton() {
  return (
    <article className="pb-12 pt-6 sm:pb-16 sm:pt-8">
      <Container className="max-w-3xl">
        <Status label="Loading announcement…" />
        <Bar className="h-3 w-28" />
        <Bar className="mt-5 h-9 w-full" />
        <Bar className="mt-3 h-9 w-4/5" />
        <div className="mt-4 flex gap-3">
          <Bar className="h-2.5 w-24" />
          <Bar className="h-2.5 w-20" />
        </div>
        <div className="mt-8 space-y-3">
          {Array.from({ length: 6 }).map((_, index) => <Bar key={index} className={`h-3.5 ${index % 3 === 2 ? "w-4/5" : "w-full"}`} />)}
        </div>
        <Bar className="mt-8 aspect-[16/10] w-full" />
      </Container>
    </article>
  );
}

export function PublicCampusesSkeleton() {
  return (
    <>
      <HeroSkeleton label="Loading campuses…" />
      <section className="py-12 sm:py-16">
        <Container>
          <SectionHeadingSkeleton />
          <div className="mt-7 grid gap-4 lg:grid-cols-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="relative min-h-[22rem] overflow-hidden rounded-[1.4rem] bg-[#111016] sm:min-h-[27rem]">
                <Bar tone="dark" className="absolute inset-0 rounded-none" />
                <div className="absolute inset-x-0 bottom-0 space-y-3 p-5">
                  <Bar tone="dark" className="h-8 w-48" />
                  <Bar tone="dark" className="h-3 w-full max-w-sm" />
                  <Bar tone="dark" className="h-3 w-4/5 max-w-xs" />
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}

export function PublicCampusSkeleton() {
  return (
    <>
      <HeroSkeleton label="Loading campus…" />
      <section className="border-b border-[#111016]/15 bg-[#faf7f0]">
        <Container className="grid gap-6 py-6 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <Bar className="h-2.5 w-20" />
              <Bar className="h-3.5 w-44" />
            </div>
          ))}
        </Container>
      </section>
      <section className="py-12 sm:py-16">
        <Container className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr]">
          <SectionHeadingSkeleton />
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => <Bar key={index} className="h-3.5 w-full" />)}
          </div>
        </Container>
      </section>
    </>
  );
}

export function PublicLeadershipSkeleton() {
  return (
    <>
      <HeroSkeleton label="Loading leadership…" />
      <div className="py-8 sm:py-12">
        <Container className="max-w-6xl">
          <div className="flex gap-2 border-b border-[#111016]/15 pb-3">
            <Bar className="h-9 w-28" />
            <Bar className="h-9 w-28" />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="rounded-xl border border-[#111016]/10 bg-[#faf7f0] p-2">
                <Bar className="aspect-square w-full" />
                <Bar className="mt-2 h-3 w-4/5" />
                <Bar className="mt-1.5 h-2.5 w-3/5" />
              </div>
            ))}
          </div>
        </Container>
      </div>
    </>
  );
}

export function PublicServicesSkeleton() {
  return (
    <>
      <HeroSkeleton label="Loading services…" />
      <section className="py-12 sm:py-16">
        <Container>
          <SectionHeadingSkeleton />
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="rounded-2xl border border-[#111016]/10 bg-[#faf7f0] p-5">
                <Bar className="h-9 w-9 rounded-full" />
                <Bar className="mt-4 h-5 w-2/3" />
                <Bar className="mt-3 h-3 w-full" />
                <Bar className="mt-2 h-3 w-4/5" />
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}

export function PublicUpdatesSkeleton() {
  return (
    <section className="py-12 sm:py-16">
      <Status label="Loading the latest fellowship updates…" />
      <Container>
        <div className="flex items-end justify-between gap-4">
          <SectionHeadingSkeleton />
          <Bar className="hidden h-3 w-32 sm:block" />
        </div>
        <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-12">
          {Array.from({ length: 2 }).map((_, column) => (
            <div key={column}>
              <Bar className="h-2.5 w-24" />
              <div className="mt-4 border-t border-[#111016]/15">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="space-y-2 border-b border-[#111016]/15 py-4">
                    <Bar className="h-2.5 w-32" />
                    <Bar className="h-4 w-5/6" />
                    <Bar className="h-3 w-full" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

export function PublicCampusesSectionSkeleton() {
  return (
    <section className="pb-12 sm:pb-16">
      <Status label="Loading campus information…" />
      <Container>
        <SectionHeadingSkeleton />
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="relative min-h-[22rem] overflow-hidden rounded-[1.4rem] bg-[#111016] sm:min-h-[27rem]">
              <Bar tone="dark" className="absolute inset-0 rounded-none" />
              <div className="absolute inset-x-0 bottom-0 space-y-3 p-5">
                <Bar tone="dark" className="h-8 w-48" />
                <Bar tone="dark" className="h-3 w-full max-w-sm" />
                <Bar tone="dark" className="h-3 w-4/5 max-w-xs" />
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
