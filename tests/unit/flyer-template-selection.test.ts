import { describe, expect, it } from "vitest";
import {
  birthdayFlyerTemplateKey,
  birthdayProfileHash,
  DEFAULT_BIRTHDAY_TEMPLATE,
  type FlyerMember,
} from "@/modules/birthdays/birthday-flyer";
import {
  configuredFlyerMonths,
  FLYER_TEMPLATE_REGISTRY,
  InvalidFlyerMonthError,
  isFlyerTemplateConfigured,
  selectFlyerTemplate,
  selectFlyerTemplateFrom,
  validateFlyerTemplateRegistry,
  type FlyerTemplateRegistry,
} from "@/modules/birthdays/flyer/template-registry";
import type { FlyerTemplateConfig } from "@/modules/birthdays/flyer/template-config";
import { JANUARY_TEMPLATE } from "@/modules/birthdays/flyer/templates/january";

function monthConfig(month: number, id: string, overrides: Partial<FlyerTemplateConfig> = {}): FlyerTemplateConfig {
  return { ...JANUARY_TEMPLATE, id, month, ...overrides };
}

function registry(...configs: FlyerTemplateConfig[]): FlyerTemplateRegistry {
  const out: Partial<Record<number, FlyerTemplateConfig>> = {};
  for (const config of configs) out[config.month] = config;
  return out;
}

describe("exact-month template selection", () => {
  it("uses only the configured month and never falls back to January", () => {
    const reg = registry(monthConfig(1, "january"), monthConfig(3, "march"));
    expect(selectFlyerTemplateFrom(reg, 1)).toMatchObject({ requestedMonth: 1, templateMonth: 1 });
    expect(selectFlyerTemplateFrom(reg, 3)).toMatchObject({ requestedMonth: 3, templateMonth: 3 });
    expect(selectFlyerTemplateFrom(reg, 2)).toBeNull();
    expect(selectFlyerTemplateFrom(reg, 12)).toBeNull();
  });

  it("reports January as configured and other months as unavailable in the shipped registry", () => {
    expect(configuredFlyerMonths()).toEqual([1]);
    expect(isFlyerTemplateConfigured(1)).toBe(true);
    for (let month = 2; month <= 12; month += 1) expect(isFlyerTemplateConfigured(month)).toBe(false);
    expect(selectFlyerTemplate(7)).toBeNull();
  });

  it("returns null only when the selected month has no template", () => {
    expect(selectFlyerTemplateFrom({}, 5)).toBeNull();
    expect(configuredFlyerMonths(registry(monthConfig(9, "september")))).toEqual([9]);
  });

  it.each([0, 13, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "2" as unknown as number, null as unknown as number])(
    "rejects invalid month %s",
    (month) => {
      expect(() => selectFlyerTemplateFrom(registry(monthConfig(1, "january")), month)).toThrow(InvalidFlyerMonthError);
      expect(() => selectFlyerTemplate(month)).toThrow(InvalidFlyerMonthError);
    },
  );
});

describe("registry integrity", () => {
  it("flags a config registered under the wrong month", () => {
    const wrong = { ...monthConfig(2, "february"), month: 3 } as FlyerTemplateConfig;
    expect(validateFlyerTemplateRegistry({ 2: wrong })).toHaveLength(1);
    expect(validateFlyerTemplateRegistry(FLYER_TEMPLATE_REGISTRY)).toEqual([]);
  });
});

describe("cache identity", () => {
  const member: FlyerMember = {
    id: "m1",
    name: "Ada Lovelace",
    photoFileId: "photo-1",
    campusKey: "GK",
    campusName: "Gidan Kwano",
    familyName: "Glory",
    unitNames: [],
    academicLevel: null,
  };
  const birthday = { day: 14, month: 2 };

  it("changes when the template config, settings version or birthday date changes", () => {
    const selection = selectFlyerTemplateFrom(registry(monthConfig(2, "february")), 2)!;
    const base = birthdayFlyerTemplateKey(selection, 1, birthday);
    const bumped = { ...selection, config: { ...selection.config, configVersion: selection.config.configVersion + 1 } };
    expect(birthdayFlyerTemplateKey(bumped, 1, birthday)).not.toBe(base);
    expect(birthdayFlyerTemplateKey(selection, 2, birthday)).not.toBe(base);
    expect(birthdayFlyerTemplateKey(selection, 1, { day: 15, month: 2 })).not.toBe(base);
    expect(birthdayProfileHash(member, base, DEFAULT_BIRTHDAY_TEMPLATE)).not.toBe(
      birthdayProfileHash({ ...member, photoFileId: "photo-2" }, base, DEFAULT_BIRTHDAY_TEMPLATE),
    );
  });

  it("is stable for identical inputs", () => {
    const selection = selectFlyerTemplateFrom(registry(monthConfig(2, "february")), 2)!;
    expect(birthdayFlyerTemplateKey(selection, 1, birthday)).toBe(birthdayFlyerTemplateKey(selection, 1, birthday));
  });
});
