import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(join(root, relativePath), "utf8");
}

describe("route loading skeletons", () => {
  it("announces loading state without exposing stale content", () => {
    const source = read("src/components/system/RouteSkeletons.tsx");
    expect(source).toContain('role="status"');
    expect(source).toContain('aria-busy="true"');
    expect(source).toContain("Loading page…");
    expect(source).toContain("WorkspacePageSkeleton");
    expect(source).toContain("PublicPageSkeleton");
    expect(source).toContain("AuthPageSkeleton");
  });

  it("provides loading and error boundaries for every route group", () => {
    const groups = [
      "src/app/(auth)",
      "src/app/(public)",
      "src/app/(member)",
      "src/app/admin/(protected)",
      "src/app/super-admin/(protected)",
    ];

    for (const group of groups) {
      expect(existsSync(join(root, group, "loading.tsx")), `${group}/loading.tsx`).toBe(true);
      expect(existsSync(join(root, group, "error.tsx")), `${group}/error.tsx`).toBe(true);
    }

    expect(existsSync(join(root, "src/app/loading.tsx"))).toBe(true);
    expect(existsSync(join(root, "src/app/error.tsx"))).toBe(true);
  });
});

describe("interaction primitives", () => {
  it("keeps pending buttons disabled, busy and announced", () => {
    const source = read("src/components/PendingButton.tsx");
    expect(source).toContain("useFormStatus");
    expect(source).toContain("disabled={disabled || pending}");
    expect(source).toContain("aria-busy={pending || undefined}");
    expect(source).toContain('role="status"');
    expect(source).toContain('className="sr-only"');
  });

  it("confirms destructive actions before submitting and validates the form", () => {
    const source = read("src/components/ConfirmSubmit.tsx");
    expect(source).toContain('role="dialog"');
    expect(source).toContain("checkValidity()");
    expect(source).toContain("requestSubmit()");
    expect(source).toContain("aria-busy={pending || undefined}");
    expect(source).toContain("useFormStatus");
  });

  it("defines consistent pointer, focus, danger and pending styles", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain("--app-danger:");
    expect(css).toContain(".btn-danger {");
    expect(css).toContain(".btn-danger-soft {");
    expect(css).toContain(".btn-pending {");
    expect(css).toContain("button:not(:disabled)");
    expect(css).toContain("button:disabled");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain(".loading-skeleton");
    expect(css).toContain(".app-route-skeleton");
  });

  it("keeps row-menu submit actions visible while pending", () => {
    const source = read("src/components/RowActionMenu.tsx");
    expect(source).toContain('button[type="submit"], button:not([type])');
    expect(source).toContain("if (submit && !submit.disabled) return;");
  });
});
