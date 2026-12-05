import { WEEKLY_SCHEDULE, WEEKLY_SCHEDULE_NOTE } from "@/content/site";

export function WeeklySchedule({ compact = false }: { compact?: boolean }) {
  return (
    <div className="border-t border-[#111016]/20">
      {WEEKLY_SCHEDULE.map((item) => (
        <div
          key={item.day}
          className={`grid gap-2 border-b border-[#111016]/20 ${
            compact
              ? "grid-cols-[5.5rem_1fr_auto] items-baseline gap-4 py-4"
              : "py-5 sm:grid-cols-[7rem_1fr_auto] sm:items-baseline sm:gap-6"
          }`}
        >
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#b01360]">{item.day}</p>
          <div>
            <h3 className={`font-display font-extrabold tracking-[-0.03em] text-[#111016] ${compact ? "text-lg" : "text-xl"}`}>
              {item.activity}
            </h3>
            <p className="mt-1 text-sm text-[#5c5661]">{item.campuses}</p>
          </div>
          <p className={`font-display font-extrabold tracking-[-0.03em] text-[#111016] ${compact ? "text-base" : "text-lg"}`}>
            {item.time}
          </p>
        </div>
      ))}
      <p className="mt-4 max-w-xl text-[11px] leading-5 text-[#6c6570]">{WEEKLY_SCHEDULE_NOTE}</p>
    </div>
  );
}
