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
  hasUsableFlyerTemplate,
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

function selected(reg: FlyerTemplateRegistry, month: number): string {
  const selection = selectFlyerTemplateFrom(reg, month);
  if (!selection) throw new Error(`No template for month ${month}`);
  return `${selection.templateMonth}:${selection.isFallback ? "fallback" : "exact"}:${selection.config.id}`;
}

describe("exact-month template selection", () => {
  it("uses the exact month when it is registered", () => {
    const reg = registry(monthConfig(1, "january"), monthConfig(3, "march"), monthConfig(9, "september"));
    expect(selectFlyerTemplateFrom(reg, 1)).toMatchObject({ requestedMonth: 1, templateMonth: 1, isFallback: false });
    expect(selectFlyerTemplateFrom(reg, 3)).toMatchObject({ requestedMonth: 3, templateMonth: 3, isFallback: false });
    expect(selectFlyerTemplateFrom(reg, 9)).toMatchObject({ requestedMonth: 9, templateMonth: 9, isFallback: false });
  });

  it("reports January as configured and February as not exact in the shipped registry", () => {
    expect(configuredFlyerMonths()).toEqual([1]);
    expect(isFlyerTemplateConfigured(1)).toBe(true);
    expect(isFlyerTemplateConfigured(2)).toBe(false);
    expect(selectFlyerTemplate(2)).toMatchObject({ requestedMonth: 2, templateMonth: 1, isFallback: true });
  });
});

describe("nearest previous month fallback", () => {
  it("uses the closest preceding month when the exact month is missing", () => {
    const reg = registry(monthConfig(1, "january"), monthConfig(3, "march"));
    expect(selected(reg, 2)).toBe("1:fallback:january");
    expect(selected(reg, 4)).toBe("3:fallback:march");
    expect(selected(reg, 12)).toBe("3:fallback:march");
  });

  it("handles multiple configured templates without depending on registration order", () => {
    const first = registry(monthConfig(1, "january"), monthConfig(2, "february"), monthConfig(9, "september"));
    const reversed = registry(monthConfig(9, "september"), monthConfig(2, "february"), monthConfig(1, "january"));
    for (let month = 1; month <= 12; month += 1) {
      expect(selected(first, month)).toBe(selected(reversed, month));
    }
    expect(selected(first, 3)).toBe("2:fallback:february");
    expect(selected(first, 8)).toBe("2:fallback:february");
    expect(selected(first, 9)).toBe("9:exact:september");
    expect(selected(first, 12)).toBe("9:fallback:september");
  });
});

describe("calendar wraparound", () => {
  it("wraps January back through December to find a later-configured month", () => {
    const reg = registry(monthConfig(9, "september"));
    expect(selected(reg, 1)).toBe("9:fallback:september");
    expect(selected(reg, 2)).toBe("9:fallback:september");
    expect(selected(reg, 8)).toBe("9:fallback:september");
    expect(selected(reg, 9)).toBe("9:exact:september");
    expect(selected(reg, 10)).toBe("9:fallback:september");
    expect(selected(reg, 12)).toBe("9:fallback:september");
  });

  it("selects the closest available month across the wrap boundary", () => {
    const reg = registry(monthConfig(2, "february"), monthConfig(9, "september"));
    expect(selected(reg, 1)).toBe("9:fallback:september");
    expect(selected(reg, 2)).toBe("2:exact:february");
    expect(selected(reg, 8)).toBe("2:fallback:february");
    expect(selected(reg, 9)).toBe("9:exact:september");
  });

  it("uses January for every month when it is the only configured template", () => {
    const reg = registry(monthConfig(1, "january"));
    expect(selected(reg, 1)).toBe("1:exact:january");
    for (let month = 2; month <= 12; month += 1) expect(selected(reg, month)).toBe("1:fallback:january");
  });

  it("uses a later template for all months when it is the only configured template", () => {
    const reg = registry(monthConfig(6, "june"));
    expect(selected(reg, 6)).toBe("6:exact:june");
    for (const month of [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12]) expect(selected(reg, month)).toBe("6:fallback:june");
  });
});

describe("adding templates changes selection deterministically", () => {
  it("moves fallback months to a newly added closer template", () => {
    const januaryOnly = registry(monthConfig(1, "january"));
    expect(selected(januaryOnly, 2)).toBe("1:fallback:january");
    expect(selected(januaryOnly, 12)).toBe("1:fallback:january");

    const januaryFebruary = registry(monthConfig(1, "january"), monthConfig(2, "february"));
    expect(selected(januaryFebruary, 2)).toBe("2:exact:february");
    expect(selected(januaryFebruary, 3)).toBe("2:fallback:february");
    expect(selected(januaryFebruary, 12)).toBe("2:fallback:february");

    const januaryFebruarySeptember = registry(
      monthConfig(1, "january"),
      monthConfig(2, "february"),
      monthConfig(9, "september"),
    );
    expect(selected(januaryFebruarySeptember, 8)).toBe("2:fallback:february");
    expect(selected(januaryFebruarySeptember, 9)).toBe("9:exact:september");
    expect(selected(januaryFebruarySeptember, 10)).toBe("9:fallback:september");
    expect(selected(januaryFebruarySeptember, 12)).toBe("9:fallback:september");
  });
});

describe("empty registry and invalid months", () => {
  it("returns null only when the registry contains no usable template", () => {
    expect(selectFlyerTemplateFrom({}, 5)).toBeNull();
    expect(hasUsableFlyerTemplate({})).toBe(false);
    expect(hasUsableFlyerTemplate(registry(monthConfig(12, "december")))).toBe(true);
    expect(configuredFlyerMonths(registry(monthConfig(9, "september")))).toEqual([9]);
    expect(configuredFlyerMonths(FLYER_TEMPLATE_REGISTRY)).toEqual([1]);
  });

  it.each([0, 13, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "2" as unknown as number, null as unknown as number])(
    "rejects invalid month %s",
    (month) => {
      expect(() => selectFlyerTemplateFrom(registry(monthConfig(1, "january")), month)).toThrow(InvalidFlyerMonthError);
      expect(() => selectFlyerTemplate(month)).toThrow(InvalidFlyerMonthError);
      expect(() => isFlyerTemplateConfigured(month)).toThrow(InvalidFlyerMonthError);
    },
  );
});

describe("registry integrity and complete template identity", () => {
  it("flags a config registered under the wrong month", () => {
    const wrong = { ...monthConfig(2, "february"), month: 3 } as FlyerTemplateConfig;
    expect(validateFlyerTemplateRegistry({ 2: wrong })).toHaveLength(1);
    expect(validateFlyerTemplateRegistry(FLYER_TEMPLATE_REGISTRY)).toEqual([]);
  });

  it("returns the selected template's complete configuration, not a mixed one", () => {
    const january = monthConfig(1, "january");
    const selection = selectFlyerTemplateFrom(registry(january), 12)!;
    expect(selection.config).toBe(january);
    expect(selection.config.photo).toBe(january.photo);
    expect(selection.config.date).toBe(january.date);
    expect(selection.config.name).toBe(january.name);
    expect(selection.config.family).toBe(january.family);
    expect(selection.config.message).toBe(january.message);
    expect(selection.config.fonts).toBe(january.fonts);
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

  it("changes when a fallback template changes to the exact monthly template", () => {
    const january = monthConfig(1, "january");
    const february = monthConfig(2, "february");
    const fallback = selectFlyerTemplateFrom(registry(january), 2)!;
    const exact = selectFlyerTemplateFrom(registry(january, february), 2)!;
    expect(fallback.templateMonth).toBe(1);
    expect(exact.templateMonth).toBe(2);
    expect(birthdayFlyerTemplateKey(fallback, 1, birthday)).not.toBe(birthdayFlyerTemplateKey(exact, 1, birthday));
  });

  it("changes when the selected config version, settings version or birthday changes", () => {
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
