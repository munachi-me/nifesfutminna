import { describe, expect, it } from "vitest";
import { aggregateAttendanceKpis, computeAttendanceKpis, type KpiRecord, type KpiSession, type KpiUser } from "@/modules/attendance/attendance-kpi.service";

const user: KpiUser = {
  id: "user-1",
  status: "ACTIVE",
  campusId: "campus-gk",
  unitMemberships: [{ unitId: "unit-prayer" }],
  familyMemberships: [{ familyId: "family-parah" }],
  dcgMemberships: [{ dcgGroupId: "dcg-1" }],
};

const campusSession: KpiSession = {
  id: "session-campus",
  program: { scope: "CAMPUS", campusId: "campus-gk", unitId: null, familyId: null, dcgGroupId: null, unit: null, family: null, dcgGroup: null },
};
const unitSession: KpiSession = {
  id: "session-unit",
  program: { scope: "UNIT", campusId: null, unitId: "unit-prayer", familyId: null, dcgGroupId: null, unit: { campusId: "campus-gk" }, family: null, dcgGroup: null },
};

describe("attendance KPI calculation", () => {
  it("returns N/A when there are no eligible finalized sessions", () => {
    const result = computeAttendanceKpis([user], [], []).get(user.id)!;
    expect(result).toEqual({ percentage: null, attended: 0, eligible: 0, exempted: 0 });
  });

  it("returns zero percent when eligible sessions were all missed", () => {
    const result = computeAttendanceKpis([user], [campusSession], []).get(user.id)!;
    expect(result.percentage).toBe(0);
    expect(result.attended).toBe(0);
    expect(result.eligible).toBe(1);
  });

  it("computes partial and full attendance from PRESENT records", () => {
    const records: KpiRecord[] = [{ sessionId: "session-campus", userId: user.id, status: "PRESENT" }];
    const partial = computeAttendanceKpis([user], [campusSession, unitSession], records).get(user.id)!;
    expect(partial).toEqual({ percentage: 50, attended: 1, eligible: 2, exempted: 0 });

    const full = computeAttendanceKpis(
      [user],
      [campusSession, unitSession],
      [...records, { sessionId: "session-unit", userId: user.id, status: "PRESENT" }],
    ).get(user.id)!;
    expect(full).toEqual({ percentage: 100, attended: 2, eligible: 2, exempted: 0 });
  });

  it("excludes approved excuses from the denominator", () => {
    const records: KpiRecord[] = [
      { sessionId: "session-campus", userId: user.id, status: "PRESENT" },
      { sessionId: "session-unit", userId: user.id, status: "EXCUSED" },
    ];
    const result = computeAttendanceKpis([user], [campusSession, unitSession], records).get(user.id)!;
    expect(result).toEqual({ percentage: 100, attended: 1, eligible: 1, exempted: 1 });
  });

  it("does not count sessions outside the member's campus or membership scope", () => {
    const otherCampus: KpiSession = {
      id: "session-bosso",
      program: { scope: "CAMPUS", campusId: "campus-bosso", unitId: null, familyId: null, dcgGroupId: null, unit: null, family: null, dcgGroup: null },
    };
    const otherUnit: KpiSession = {
      id: "session-choir",
      program: { scope: "UNIT", campusId: null, unitId: "unit-choir", familyId: null, dcgGroupId: null, unit: { campusId: "campus-gk" }, family: null, dcgGroup: null },
    };
    const result = computeAttendanceKpis([user], [otherCampus, otherUnit], []).get(user.id)!;
    expect(result.percentage).toBeNull();
    expect(result.eligible).toBe(0);
  });

  it("counts a joint campus programme once per member session", () => {
    const joint = (id: string, campusId: string | null): KpiSession => ({
      id,
      campusId,
      program: { scope: "BOTH_CAMPUSES", campusId: null, unitId: null, familyId: null, dcgGroupId: null, unit: null, family: null, dcgGroup: null },
    });
    const records: KpiRecord[] = [
      { sessionId: "joint-gk", userId: user.id, status: "PRESENT" },
      { sessionId: "joint-bosso", userId: user.id, status: "PRESENT" },
    ];
    const result = computeAttendanceKpis([user], [joint("joint-gk", "campus-gk"), joint("joint-bosso", "campus-bosso")], records).get(user.id)!;
    expect(result).toEqual({ percentage: 100, attended: 1, eligible: 1, exempted: 0 });

    const shared = computeAttendanceKpis(
      [user],
      [joint("joint-shared", null)],
      [{ sessionId: "joint-shared", userId: user.id, status: "PRESENT" }],
    ).get(user.id)!;
    expect(shared).toEqual({ percentage: 100, attended: 1, eligible: 1, exempted: 0 });
  });

  it("counts a session once even if duplicate records are supplied", () => {
    const records: KpiRecord[] = [
      { sessionId: "session-campus", userId: user.id, status: "PRESENT" },
      { sessionId: "session-campus", userId: user.id, status: "PRESENT" },
    ];
    const result = computeAttendanceKpis([user], [campusSession], records).get(user.id)!;
    expect(result).toEqual({ percentage: 100, attended: 1, eligible: 1, exempted: 0 });
  });

  it("aggregates member KPIs without double-counting and returns N/A when empty", () => {
    expect(aggregateAttendanceKpis([])).toEqual({ percentage: null, attended: 0, eligible: 0, exempted: 0 });
    const aggregate = aggregateAttendanceKpis([
      { percentage: 50, attended: 1, eligible: 2, exempted: 0 },
      { percentage: 100, attended: 2, eligible: 2, exempted: 1 },
    ]);
    expect(aggregate).toEqual({ percentage: 75, attended: 3, eligible: 4, exempted: 1 });
  });

  it("does not treat another member's record as this member's attendance", () => {
    const records: KpiRecord[] = [{ sessionId: "session-campus", userId: "other-user", status: "PRESENT" }];
    const result = computeAttendanceKpis([user], [campusSession], records).get(user.id)!;
    expect(result.percentage).toBe(0);
  });
});
