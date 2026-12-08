import { Icon } from "@/components/dashboard/Icon";
import { filterHref, type FilterParams } from "@/lib/filters";

export type InventoryView = "grid" | "list";

export function MembershipInventoryViewToggle({
  basePath,
  params,
  view,
}: {
  basePath: string;
  params: FilterParams;
  view: InventoryView;
}) {
  const options: { key: InventoryView; label: string; icon: "grid" | "list" }[] = [
    { key: "grid", label: "Grid view", icon: "grid" },
    { key: "list", label: "List view", icon: "list" },
  ];

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2">
      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">View</span>
      <div className="inline-flex rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)] p-0.5" role="group" aria-label="Membership inventory view">
        {options.map((option) => {
          const selected = view === option.key;
          return (
            <a
              key={option.key}
              href={filterHref(basePath, params, { view: option.key === "grid" ? undefined : "list" })}
              aria-current={selected ? "page" : undefined}
              aria-label={option.label}
              title={option.label}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                selected
                  ? "bg-[var(--app-surface)] text-[var(--app-text)] shadow-sm"
                  : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"
              }`}
            >
              <Icon name={option.icon} className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{option.key === "grid" ? "Grid" : "List"}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
