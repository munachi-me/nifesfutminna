import type { FlyerTemplateConfig } from "./template-config";
import { JANUARY_TEMPLATE } from "./templates/january";

/**
 * Monthly template registry and template selection.
 *
 * A birthday month must have its own configured template. January is never
 * reused for another month: an unconfigured month is reported as unavailable
 * instead of producing a flyer with the wrong design.
 */

export type FlyerTemplateRegistry = Readonly<Partial<Record<number, FlyerTemplateConfig>>>;

export interface FlyerTemplateSelection {
  /** Birthday month the flyer is for (1-12). */
  requestedMonth: number;
  /** Month whose template is used. Always the requested month. */
  templateMonth: number;
  config: FlyerTemplateConfig;
}

export class InvalidFlyerMonthError extends Error {
  readonly code = "INVALID_MONTH";
  constructor(month: unknown) {
    super(`Birthday month must be an integer from 1 to 12, received ${String(month)}.`);
    this.name = "InvalidFlyerMonthError";
  }
}

/** The shipped registry. Add a month by adding its config here (see docs/birthday-flyers.md). */
export const FLYER_TEMPLATE_REGISTRY: FlyerTemplateRegistry = {
  [JANUARY_TEMPLATE.month]: JANUARY_TEMPLATE,
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function assertValidMonth(month: unknown): asserts month is number {
  if (typeof month !== "number" || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new InvalidFlyerMonthError(month);
  }
}

/**
 * Pure selection over any registry. Exact month only: a missing template
 * returns null so the caller can show a clear unavailable message.
 */
export function selectFlyerTemplateFrom(
  registry: FlyerTemplateRegistry,
  month: number,
): FlyerTemplateSelection | null {
  assertValidMonth(month);
  const config = registry[month];
  if (!config) return null;
  return { requestedMonth: month, templateMonth: month, config };
}

/** Selects the template for a birthday month from the shipped registry. */
export function selectFlyerTemplate(month: number): FlyerTemplateSelection | null {
  return selectFlyerTemplateFrom(FLYER_TEMPLATE_REGISTRY, month);
}

/** True when the exact birthday month has a configured template. */
export function isFlyerTemplateConfigured(month: number, registry: FlyerTemplateRegistry = FLYER_TEMPLATE_REGISTRY): boolean {
  return Boolean(selectFlyerTemplateFrom(registry, month));
}

/** Human-readable message for a month whose artwork has not been supplied. */
export function flyerTemplateUnavailableMessage(month: number): string {
  assertValidMonth(month);
  return `${MONTH_NAMES[month - 1]} birthday flyers are not available yet. The official ${MONTH_NAMES[month - 1]} design has not been added.`;
}

/** Months with their own registered template, ascending. */
export function configuredFlyerMonths(registry: FlyerTemplateRegistry = FLYER_TEMPLATE_REGISTRY): number[] {
  return Object.keys(registry)
    .map(Number)
    .filter((month) => Boolean(registry[month]))
    .sort((a, b) => a - b);
}

/**
 * Guards against a config registered under the wrong key, which would silently
 * select the wrong template. Run in tests and at startup of the template module.
 */
export function validateFlyerTemplateRegistry(registry: FlyerTemplateRegistry = FLYER_TEMPLATE_REGISTRY): string[] {
  const problems: string[] = [];
  for (const key of Object.keys(registry)) {
    const config = registry[Number(key)];
    if (!config) continue;
    if (config.month !== Number(key)) problems.push(`${config.id} is registered under month ${key} but declares month ${config.month}`);
  }
  return problems;
}
