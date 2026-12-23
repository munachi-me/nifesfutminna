import { ProfileCardShell } from "@/components/profiles/ProfileCardShell";
import type { PublicBirthdayCelebrant } from "@/modules/birthdays/birthday-celebration.service";

function campusLabel(campusKey: string): string {
  return campusKey.trim().replace(/\s+campus$/i, "").toUpperCase();
}

export function PublicBirthdayCard({ celebrant }: { celebrant: PublicBirthdayCelebrant }) {
  const meta = [
    campusLabel(celebrant.campusKey),
    celebrant.familyName,
    celebrant.unitNames.join(", ") || null,
  ].filter(Boolean).join(" • ") || "NIFES FUTMinna";

  return (
    <ProfileCardShell
      name={celebrant.name}
      photoUrl={celebrant.photoUrl}
      href={celebrant.publicHref}
      ariaLabel={celebrant.publicHref ? `Open ${celebrant.name}'s birthday flyer` : `${celebrant.name}'s birthday`}
      badge={celebrant.dateLabel}
      tone="public"
      personRowVariant="birthday"
      sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 50vw"
    >
      <p className="mt-1 truncate text-[10px] font-semibold uppercase leading-4 tracking-[0.02em] text-[#6c6570]" title={meta}>
        {meta}
      </p>
      <p className="mt-1 truncate text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#8a6414]">
        {celebrant.flyerAvailable ? "Open birthday flyer" : "Birthday celebration"}
      </p>
    </ProfileCardShell>
  );
}
