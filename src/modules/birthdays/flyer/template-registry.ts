import type { FlyerTemplateConfig } from "./template-config";
import { JANUARY_TEMPLATE } from "./templates/january";

/**
 * Monthly template registry. Only January is configured.
 *
 * There is deliberately no fallback: a month without a configured template
 * returns null, and the caller must show an "unavailable" state. Never use
 * another month's template for a different month.
 */
const REGISTRY: Partial<Record<number, FlyerTemplateConfig>> = {
  [JANUARY_TEMPLATE.month]: JANUARY_TEMPLATE,
};

export class FlyerTemplateUnavailableError extends Error {
  readonly code = "TEMPLATE_UNAVAILABLE";
  constructor(month: number) {
    super(`No birthday flyer template is configured for month ${month}.`);
    this.name = "FlyerTemplateUnavailableError";
  }
}

export function getFlyerTemplateConfig(month: number): FlyerTemplateConfig | null {
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  return REGISTRY[month] ?? null;
}

export function requireFlyerTemplateConfig(month: number): FlyerTemplateConfig {
  const config = getFlyerTemplateConfig(month);
  if (!config) throw new FlyerTemplateUnavailableError(month);
  return config;
}

export function configuredFlyerMonths(): number[] {
  return Object.keys(REGISTRY)
    .map(Number)
    .sort((a, b) => a - b);
}
