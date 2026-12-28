import type { FlyerTemplateConfig } from "./template-config";
import { JANUARY_TEMPLATE } from "./templates/january";

/**
 * Monthly template registry and template selection.
 *
 * A birthday always gets a flyer if at least one usable template is registered.
 * Selection order (deterministic, independent of registration order):
 *   1. the birthday month's own template;
 *   2. otherwise the nearest preceding configured month;
 *   3. wrapping from January back to December when needed.
 * Only an empty registry yields no template at all.
 *
 * The selected template's full configuration (background, photo opening, text
 * boxes, fonts) is used as one unit. The birthday's real day and month are still
 * drawn on the flyer.
 */

export type FlyerTemplateRegistry = Readonly<Partial<Record<number, FlyerTemplateConfig>>>;

export interface FlyerTemplateSelection {
  /** Birthday month the flyer is for (1-12). */
  requestedMonth: number;
  /** Month whose template was actually used. Equals requestedMonth unless a fallback applied. */
  templateMonth: number;
  /** True when templateMonth differs from requestedMonth. */
  isFallback: boolean;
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

function assertValidMonth(month: unknown): asserts month is number {
  if (typeof month !== "number" || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new InvalidFlyerMonthError(month);
  }
}

/**
 * Pure selection over any registry. Exported so tests and future callers can
 * supply a registry; production code uses `selectFlyerTemplate`.
 * Returns null only when the registry holds no usable template.
 */
export function selectFlyerTemplateFrom(
  registry: FlyerTemplateRegistry,
  month: number,
): FlyerTemplateSelection | null {
  assertValidMonth(month);

  // Walk backwards from the requested month, wrapping January to December.
  // Distance 0 is the exact month; 1..11 are preceding months.
  for (let distance = 0; distance < 12; distance += 1) {
    const candidate = ((month - 1 - distance + 12) % 12) + 1;
    const config = registry[candidate];
    if (config) {
      return {
        requestedMonth: month,
        templateMonth: candidate,
        isFallback: distance !== 0,
        config,
      };
    }
  }
  return null;
}

/** Selects the template for a birthday month from the shipped registry. */
export function selectFlyerTemplate(month: number): FlyerTemplateSelection | null {
  return selectFlyerTemplateFrom(FLYER_TEMPLATE_REGISTRY, month);
}

/** True when at least one usable template is registered. */
export function hasUsableFlyerTemplate(registry: FlyerTemplateRegistry = FLYER_TEMPLATE_REGISTRY): boolean {
  return Object.values(registry).some((config) => Boolean(config));
}

/** True only when the exact birthday month has its own template. Diagnostics/tests. */
export function isFlyerTemplateConfigured(
  month: number,
  registry: FlyerTemplateRegistry = FLYER_TEMPLATE_REGISTRY,
): boolean {
  assertValidMonth(month);
  return Boolean(registry[month]);
}

/** Human-readable message used only when the registry has no template at all. */
export function flyerTemplateUnavailableMessage(): string {
  return "Birthday flyers are temporarily unavailable because no monthly flyer template is configured.";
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
