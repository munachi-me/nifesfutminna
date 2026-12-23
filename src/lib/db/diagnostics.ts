import { Prisma } from "@prisma/client";

function redact(value: string): string {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\+?\d[\d\s()-]{7,}\d/g, "[redacted-phone]");
}

export interface PrismaFailureDetails {
  name: string;
  code?: string;
  meta?: unknown;
  clientVersion?: string;
  message: string;
  stack?: string;
}

/** Captures the Prisma error shape without logging query arguments or user data. */
export function describePrismaFailure(error: unknown): PrismaFailureDetails {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return {
      name: error.name,
      code: error.code,
      meta: error.meta,
      clientVersion: error.clientVersion,
      message: redact(error.message),
      stack: error.stack ? redact(error.stack) : undefined,
    };
  }
  if (error instanceof Prisma.PrismaClientValidationError) {
    return { name: error.name, clientVersion: error.clientVersion, message: redact(error.message), stack: error.stack ? redact(error.stack) : undefined };
  }
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return { name: error.name, clientVersion: error.clientVersion, message: redact(error.message), stack: error.stack ? redact(error.stack) : undefined };
  }
  if (error instanceof Error) {
    return { name: error.name, message: redact(error.message), stack: error.stack ? redact(error.stack) : undefined };
  }
  return { name: "UnknownError", message: String(error) };
}

const TRANSIENT_CODES = new Set(["P2024", "P2034"]);

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Logs the operation and Prisma code/meta before rethrowing. Transient pool and
 * write-conflict failures are retried once with a short backoff. This never
 * hides a persistent failure.
 */
export async function withPrismaDiagnostics<T>(
  operation: string,
  run: () => Promise<T>,
  context: Record<string, string | undefined> = {},
): Promise<T> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      const details = describePrismaFailure(error);
      console.error(`[prisma] ${operation} failed`, { ...details, context, attempt });
      if (attempt === 1 && details.code && TRANSIENT_CODES.has(details.code)) {
        await wait(250);
        continue;
      }
      throw error;
    }
  }
  throw new Error(`[prisma] ${operation} failed without an error`);
}
