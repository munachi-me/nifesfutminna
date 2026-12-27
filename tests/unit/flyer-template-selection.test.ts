import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  birthdayFlyerTemplateKey,
  birthdayProfileHash,
  DEFAULT_BIRTHDAY_TEMPLATE,
  type FlyerMember,
} from "@/modules/birthdays/birthday-flyer";
import { renderBirthdayFlyer } from "@/modules/birthdays/flyer/render";
import {
  FLYER_TEMPLATE_REGISTRY,
  InvalidFlyerMonthError,
  configuredFlyerMonths,
  hasUsableFlyerTemplate,
  selectFlyerTemplate,
  selectFlyerTemplateFrom,
  validateFlyerTemplateRegistry,
  type FlyerTemplateRegistry,
} from "@/modules/birthdays/flyer/template-registry";
import type { FlyerTemplateConfig } from "@/modules/birthdays/flyer/template-config";
import { JANUARY_TEMPLATE } from "@/modules/birthdays/flyer/templates/january";

/** A config for another month that reuses January's artwork but is otherwise its own. */
function monthConfig(month: number, id: string, overrides: Partial<FlyerTemplateConfig> = {}): FlyerTemplateConfig {
  return { ...JANUARY_TEMPLATE, id, month, ...overrides };
}

const JAN = monthConfig(1, "january");
const FEB = monthConfig(2, "february", { configVersion: 3 });
const SEP = monthConfig(9, "september");

function registry(...configs: FlyerTemplateConfig[]): FlyerTemplateRegistry {
  const out: Partial<Record<number, FlyerTemplateConfig>> = {};
  for (const config of configs) out[config.month] = config;
  return out;
}

function monthOf(reg: FlyerTemplateRegistry, month: number) {
  return selectFlyerTemplateFrom(reg, month)?.templateMonth;
}

describe("fallback selection with only January configured", () => {
  it("uses January for every birthday month", () => {
    const reg = registry(JAN);
    for (let month = 1; month <= 12; month += 1) {
      expect(monthOf(reg, month)).toBe(1);
    }
  });

  it("marks only non-January months as fallbacks", () => {
    const reg = registry(JAN);
    expect(selectFlyerTemplateFrom(reg, 1)).toMatchObject({ requestedMonth: 1, templateMonth: 1, isFallback: false });
    expect(selectFlyerTemplateFrom(reg, 2)).toMatchObject({ requestedMonth: 2, templateMonth: 1, isFallback: true });
    expect(selectFlyerTemplateFrom(reg, 12)).toMatchObject({ requestedMonth: 12, templateMonth: 1, isFallback: true });
  });
});

describe("fallback selection as months are added", () => {
  it("prefers the exact month, then the nearest preceding month, after February is added", () => {
    const reg = registry(JAN, FEB);
    expect(monthOf(reg, 1)).toBe(1);
    expect(monthOf(reg, 2)).toBe(2);
    expect(monthOf(reg, 3)).toBe(2);
    expect(monthOf(reg, 4)).toBe(2);
    expect(monthOf(reg, 6)).toBe(2);
    // December has no preceding template after wraparound counting from its own month,
    // so the nearest preceding is February (Dec -> Nov ... -> Feb), not January.
    expect(monthOf(reg, 12)).toBe(2);
  });

  it("switches to September from September onward once September is added", () => {
    const reg = registry(JAN, FEB, SEP);
    expect(monthOf(reg, 8)).toBe(2);
    expect(monthOf(reg, 9)).toBe(9);
    expect(monthOf(reg, 10)).toBe(9);
    expect(monthOf(reg, 12)).toBe(9);
    expect(monthOf(reg, 1)).toBe(1);
    expect(monthOf(reg, 2)).toBe(2);
    expect(monthOf(reg, 3)).toBe(2);
  });

  it("does not depend on registration order", () => {
    const forward = registry(JAN, FEB, SEP);
    const shuffled = registry(SEP, JAN, FEB);
    const reversedKeys: Partial<Record<number, FlyerTemplateConfig>> = {};
    for (const month of [9, 2, 1]) reversedKeys[month] = forward[month];
    for (let month = 1; month <= 12; month += 1) {
      expect(monthOf(shuffled, month)).toBe(monthOf(forward, month));
      expect(monthOf(reversedKeys, month)).toBe(monthOf(forward, month));
    }
  });
});

describe("calendar wraparound", () => {
  it("wraps from January back to December when no earlier month is configured", () => {
    // Only a late month is configured: January must search backwards through December, November, etc.
    const reg = registry(monthConfig(11, "november"));
    expect(monthOf(reg, 1)).toBe(11);
    // October has no earlier template either: it wraps through December and back to November.
    expect(monthOf(reg, 10)).toBe(11);
    expect(monthOf(reg, 11)).toBe(11);
    expect(monthOf(reg, 12)).toBe(11);
  });

  it("finds the nearest preceding month across the year boundary", () => {
    // Configured: Feb and Nov. January's nearest preceding is December (none), then November.
    const reg = registry(FEB, monthConfig(11, "november"));
    expect(monthOf(reg, 1)).toBe(11);
    expect(monthOf(reg, 2)).toBe(2);
    expect(monthOf(reg, 10)).toBe(2);
    expect(monthOf(reg, 11)).toBe(11);
  });

  it("only wraps when no earlier month exists in the calendar", () => {
    const reg = registry(JAN, monthConfig(12, "december"));
    expect(monthOf(reg, 1)).toBe(1);
    expect(monthOf(reg, 11)).toBe(1);
    expect(monthOf(reg, 12)).toBe(12);
  });
});

describe("empty and invalid inputs", () => {
  it("returns null only when the registry is empty", () => {
    expect(selectFlyerTemplateFrom({}, 5)).toBeNull();
    expect(hasUsableFlyerTemplate({})).toBe(false);
    expect(hasUsableFlyerTemplate(registry(JAN))).toBe(true);
    expect(configuredFlyerMonths(registry(JAN, SEP))).toEqual([1, 9]);
  });

  it("the shipped registry has January and no usability gap", () => {
    expect(hasUsableFlyerTemplate()).toBe(true);
    expect(configuredFlyerMonths()).toEqual([1]);
    expect(selectFlyerTemplate(7)).toMatchObject({ templateMonth: 1, isFallback: true });
  });

  it.each([0, 13, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "2" as unknown as number, null as unknown as number])(
    "rejects invalid month %s",
    (month) => {
      expect(() => selectFlyerTemplateFrom(registry(JAN), month)).toThrow(InvalidFlyerMonthError);
      expect(() => selectFlyerTemplate(month)).toThrow(InvalidFlyerMonthError);
    },
  );
});

describe("registry integrity", () => {
  it("flags a config registered under the wrong month", () => {
    const wrong = { ...FEB, month: 3 } as FlyerTemplateConfig;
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

  it("changes when the selected template changes from fallback to the month's own template", () => {
    const fallback = selectFlyerTemplateFrom(registry(JAN), 2)!;
    const own = selectFlyerTemplateFrom(registry(JAN, FEB), 2)!;
    const keyFallback = birthdayFlyerTemplateKey(fallback, 1, birthday);
    const keyOwn = birthdayFlyerTemplateKey(own, 1, birthday);
    expect(keyFallback).not.toBe(keyOwn);
    expect(birthdayProfileHash(member, keyFallback, DEFAULT_BIRTHDAY_TEMPLATE)).not.toBe(
      birthdayProfileHash(member, keyOwn, DEFAULT_BIRTHDAY_TEMPLATE),
    );
  });

  it("changes when the template's configVersion, the settings version, or the birthday date changes", () => {
    const selection = selectFlyerTemplateFrom(registry(JAN), 2)!;
    const base = birthdayFlyerTemplateKey(selection, 1, birthday);
    const bumped = { ...selection, config: { ...selection.config, configVersion: selection.config.configVersion + 1 } };
    expect(birthdayFlyerTemplateKey(bumped, 1, birthday)).not.toBe(base);
    expect(birthdayFlyerTemplateKey(selection, 2, birthday)).not.toBe(base);
    expect(birthdayFlyerTemplateKey(selection, 1, { day: 15, month: 2 })).not.toBe(base);
  });

  it("is stable for identical inputs", () => {
    const selection = selectFlyerTemplateFrom(registry(JAN), 2)!;
    expect(birthdayFlyerTemplateKey(selection, 1, birthday)).toBe(birthdayFlyerTemplateKey(selection, 1, birthday));
  });
});

describe("fallback rendering keeps the real birthday and uses the selected template", () => {
  const content = {
    day: 14,
    month: 2,
    name: "Ada Lovelace",
    familyName: "Glory",
    message: "Happy birthday, may your year be blessed.",
  };

  async function pixels(buffer: Buffer) {
    return sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  }

  it("draws the actual birthday date, not the template's month", async () => {
    const fallback = selectFlyerTemplateFrom(registry(JAN), 2)!;
    const february = await renderBirthdayFlyer({ config: fallback.config, content, photo: null, format: "png" });
    const january = await renderBirthdayFlyer({
      config: fallback.config,
      content: { ...content, month: 1 },
      photo: null,
      format: "png",
    });
    const [a, b] = await Promise.all([pixels(february.buffer), pixels(january.buffer)]);
    const width = a.info.width;
    let minX = width;
    let minY = a.info.height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < a.info.height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const o = (y * width + x) * 4;
        if (a.data[o] !== b.data[o] || a.data[o + 1] !== b.data[o + 1] || a.data[o + 2] !== b.data[o + 2]) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    // The only visual difference is the date slot in the top-right corner.
    expect(maxX).toBeGreaterThan(minX);
    const scale = JANUARY_TEMPLATE.outputWidth / JANUARY_TEMPLATE.canvas.width;
    const box = JANUARY_TEMPLATE.date.box;
    expect(minX).toBeGreaterThanOrEqual(Math.floor(box.x * scale) - 2);
    expect(maxX).toBeLessThanOrEqual(Math.ceil((box.x + box.width) * scale) + 2);
    expect(minY).toBeGreaterThanOrEqual(Math.floor(box.y * scale) - 2);
    expect(maxY).toBeLessThanOrEqual(Math.ceil((box.y + box.height) * scale) + 2);
  }, 60_000);

  it("uses the selected template's own text coordinates, not another month's", async () => {
    // A February template with the date slot moved far to the left.
    const movedDate = { ...JANUARY_TEMPLATE.date, box: { ...JANUARY_TEMPLATE.date.box, x: 900 } };
    const ownFeb = monthConfig(2, "february-moved", { date: movedDate });

    const viaFallback = selectFlyerTemplateFrom(registry(JAN), 2)!;
    const viaOwn = selectFlyerTemplateFrom(registry(JAN, ownFeb), 2)!;
    expect(viaOwn.templateMonth).toBe(2);
    expect(viaOwn.isFallback).toBe(false);

    const [a, b] = await Promise.all([
      renderBirthdayFlyer({ config: viaFallback.config, content, photo: null, format: "png" }),
      renderBirthdayFlyer({ config: viaOwn.config, content, photo: null, format: "png" }),
    ]);
    const [pa, pb] = await Promise.all([pixels(a.buffer), pixels(b.buffer)]);
    // Each config draws its date in its own slot: the two renders must differ.
    expect(pa.data.equals(pb.data)).toBe(false);
  }, 60_000);
});
