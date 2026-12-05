export function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 p-4 shadow-sm">
      {title ? <h2 className="mb-2 text-lg font-semibold">{title}</h2> : null}
      {children}
    </section>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    VERIFIED: "bg-green-100 text-green-800",
    PENDING_VERIFICATION: "bg-amber-100 text-amber-800",
    REJECTED: "bg-red-100 text-red-800",
    SUSPENDED: "bg-red-100 text-red-800",
    GRADUATED: "bg-slate-200 text-slate-700",
    DEACTIVATED: "bg-slate-200 text-slate-500",
  };
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? "bg-slate-100 text-slate-700"}`}>
      {status.replaceAll("_", " ").toLowerCase()}
    </span>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">{message}</p>;
}
