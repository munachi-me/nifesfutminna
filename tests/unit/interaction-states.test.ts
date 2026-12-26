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
    expect(source).toContain("checkValidity()");
    expect(source).toContain("requestSubmit()");
    expect(source).toContain("aria-busy={pending || undefined}");
    expect(source).toContain("useFormStatus");
    expect(source).toContain("ConfirmDialog");
  });

  it("keeps shared dialogs accessible, focus-trapped and viewport-safe", () => {
    const source = read("src/components/crud/AppDialog.tsx");
    expect(source).toContain('role="dialog"');
    expect(source).toContain('aria-modal="true"');
    expect(source).toContain("event.key === \"Escape\"");
    expect(source).toContain("event.key !== \"Tab\"");
    expect(source).toContain("document.body.style.overflow = \"hidden\"");
    expect(source).toContain("restoreFocusRef.current?.focus");
    expect(source).toContain("overflow-y-auto");
    expect(source).toContain("app-dialog-footer");
  });

  it("provides a floating selection action pane and server-validated bulk submission", () => {
    const pane = read("src/components/crud/SelectionActionPane.tsx");
    expect(pane).toContain('role="toolbar"');
    expect(pane).toContain("createPortal");
    expect(pane).toContain("Clear selection");
    expect(pane).toContain("env(safe-area-inset-bottom)");
    const bulk = read("src/components/app/BulkActionBar.tsx");
    expect(bulk).toContain("SelectionActionPane");
    expect(bulk).toContain("ConfirmDialog");
    expect(bulk).toContain("form.requestSubmit()");
  });

  it("keeps inline bulk application decisions asynchronous and selection-aware", () => {
    const bulk = read("src/components/app/BulkApplicationActionBar.tsx");
    expect(bulk).toContain("router.refresh()");
    expect(bulk).toContain('data-bulk-record');
    expect(bulk).toContain("Unsuccessful selections remain selected");
    expect(bulk).toContain("busyRef.current");
    const row = read("src/components/tables/ClickableTableRow.tsx");
    expect(row).toContain("data-bulk-record={recordId}");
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

  it("keeps focus inside dialogs opened from row menus", () => {
    const trigger = read("src/components/crud/CrudDialogTrigger.tsx");
    expect(trigger).toContain("data-crud-dialog-trigger");
    const confirm = read("src/components/ConfirmSubmit.tsx");
    expect(confirm).toContain("data-crud-dialog-trigger");
    const menu = read("src/components/RowActionMenu.tsx");
    expect(menu).toContain('target.closest("[data-crud-dialog-trigger]")');
    expect(menu).toContain("closeMenu(false)");
  });

  it("edits announcements and programs through dialogs instead of query-driven inline forms", () => {
    const announcements = read("src/app/admin/(protected)/announcements/page.tsx");
    expect(announcements).toContain("CrudDialogTrigger");
    expect(announcements).toContain("updateAnnouncementAction");
    expect(announcements).not.toContain("announcements?edit=");
    expect(announcements).not.toContain("edit-announcement");
    const program = read("src/app/admin/(protected)/programs/[programId]/page.tsx");
    expect(program).toContain("CrudDialogTrigger");
    expect(program).toContain("updateProgramAction");
    expect(program).not.toContain("?edit=1#edit-program");
  });

  it("keeps row-menu submit actions visible while pending", () => {
    const source = read("src/components/RowActionMenu.tsx");
    expect(source).toContain('button[type="submit"], button:not([type])');
    expect(source).toContain("if (submit && !submit.disabled) return;");
  });
});
