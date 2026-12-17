"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ProfileCard } from "@/components/members/ProfileCard";
import { PublicReveal } from "./PublicReveal";

export interface LeadershipTabMember {
  userId: string;
  name: string;
  positions: string[];
  phone: string | null;
  email: string | null;
  photoUrl: string | null;
  department: string | null;
  academicLevel: string | null;
}

export interface LeadershipTabCouncil {
  campus: { id: string; key: string; name: string };
  members: LeadershipTabMember[];
}

export function CampusLeadershipTabs({ councils, defaultCampus }: { councils: LeadershipTabCouncil[]; defaultCampus: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState(defaultCampus);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const active = councils.find((council) => council.campus.key === selected) ?? councils[0];

  function select(key: string) {
    setSelected(key);
    router.replace(`/leadership?campus=${key.toLowerCase()}`, { scroll: false });
  }

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? councils.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + councils.length) % councils.length;
    const key = councils[next]!.campus.key;
    select(key);
    tabRefs.current[key]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label="Campus leadership" className="flex gap-1 border-b border-[#111016]/15">
        {councils.map((council, index) => {
          const selectedTab = council.campus.key === active?.campus.key;
          return (
            <button
              key={council.campus.id}
              ref={(element) => { tabRefs.current[council.campus.key] = element; }}
              type="button"
              role="tab"
              id={`leadership-tab-${council.campus.key.toLowerCase()}`}
              aria-selected={selectedTab}
              aria-controls={`leadership-panel-${council.campus.key.toLowerCase()}`}
              tabIndex={selectedTab ? 0 : -1}
              onClick={() => select(council.campus.key)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-xs font-bold transition sm:px-4 sm:text-sm ${
                selectedTab
                  ? council.campus.key === "GK"
                    ? "border-[#111016] text-[#111016]"
                    : "border-[#c2186f] text-[#c2186f]"
                  : "border-transparent text-[#6c6570] hover:text-[#111016]"
              }`}
            >
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${council.campus.key === "GK" ? "bg-[#111016]" : "bg-[#c2186f]"}`} />
              {council.campus.key} Campus
            </button>
          );
        })}
      </div>

      {active ? (
        <div
          role="tabpanel"
          id={`leadership-panel-${active.campus.key.toLowerCase()}`}
          aria-labelledby={`leadership-tab-${active.campus.key.toLowerCase()}`}
          className="mt-6"
        >
          {active.members.length === 0 ? (
            <div className="rounded-xl border border-[#111016]/15 bg-[#faf7f0] p-5 text-sm text-[#5c5661]">
              Current leadership records for this campus are being updated.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
              {active.members.map((member, index) => (
                <PublicReveal key={member.userId} delay={(index % 4) * 60} className="h-full">
                  <ProfileCard
                    tone="public"
                    compact
                    href={`/directory/${member.userId}`}
                    imageFit="cover"
                    imagePosition="center 18%"
                    contact={{ phone: member.phone, email: member.email }}
                    member={{
                      id: member.userId,
                      name: member.name,
                      photoUrl: member.photoUrl,
                      positions: member.positions,
                      campus: `${active.campus.key} Campus`,
                      department: member.department,
                      academicLevel: member.academicLevel,
                      personRowVariant: "leadership",
                    }}
                  />
                </PublicReveal>
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-4">
            <Link href={`/campuses/${active.campus.key.toLowerCase()}`} className="text-sm font-bold text-[#c2186f] hover:text-[#111016]">
              Explore {active.campus.key} campus →
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
