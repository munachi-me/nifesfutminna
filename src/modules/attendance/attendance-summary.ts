export interface AttendanceStatusCounts {
  PRESENT: number;
  ABSENT: number;
  EXCUSED: number;
}

export interface AttendanceSummary {
  eligible: number;
  present: number;
  absent: number;
  excused: number;
  pending: number;
  percentage: number | null;
}

export function emptyStatusCounts(): AttendanceStatusCounts {
  return { PRESENT: 0, ABSENT: 0, EXCUSED: 0 };
}

export function countAttendanceStatuses(records: Iterable<{ status: string }>): AttendanceStatusCounts {
  const counts = emptyStatusCounts();
  for (const record of records) {
    if (record.status === "PRESENT") counts.PRESENT += 1;
    else if (record.status === "ABSENT") counts.ABSENT += 1;
    else if (record.status === "EXCUSED") counts.EXCUSED += 1;
  }
  return counts;
}

/**
 * Eligible slots are session-member pairs, not only members with a record.
 * Unmarked slots stay pending; approved excuses leave the denominator.
 */
export function summarizeAttendance(eligibleSlots: number, counts: AttendanceStatusCounts): AttendanceSummary {
  const eligible = Math.max(0, eligibleSlots);
  const recorded = counts.PRESENT + counts.ABSENT + counts.EXCUSED;
  const denominator = Math.max(0, eligible - counts.EXCUSED);
  return {
    eligible,
    present: counts.PRESENT,
    absent: counts.ABSENT,
    excused: counts.EXCUSED,
    pending: Math.max(0, eligible - recorded),
    percentage: denominator > 0 ? Math.round((counts.PRESENT / denominator) * 100) : null,
  };
}
