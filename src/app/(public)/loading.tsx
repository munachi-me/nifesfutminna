/**
 * Public pages render their server-ready content immediately. Route-specific
 * loading files provide content-shaped skeletons only for genuinely dynamic
 * public sections, so this group-level fallback stays out of the way.
 */
export default function PublicLoading() {
  return null;
}
