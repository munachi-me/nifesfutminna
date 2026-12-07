export function PositionBadges({ positions, max = 2 }: { positions: string[]; max?: number }) {
  if (positions.length === 0) return <span className="text-[var(--app-text-subtle)]">—</span>;
  const shown = positions.slice(0, max);
  const remaining = positions.length - shown.length;
  return (
    <span className="app-position-list">
      {shown.map((position) => (
        <span key={position} className="app-position-badge">{position}</span>
      ))}
      {remaining > 0 ? <span className="app-position-more" title={positions.slice(max).join(", ")}>+{remaining}</span> : null}
    </span>
  );
}
