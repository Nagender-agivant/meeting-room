/** The RoomBook mark: a calendar grid inside a rounded square. Single colour, follows the text colour. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="2" y="3" width="20" height="19" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="2" y="3" width="20" height="5" rx="2" fill="currentColor" />
      <rect x="6" y="11" width="4" height="3" rx="0.8" fill="currentColor" />
      <rect x="14" y="11" width="4" height="3" rx="0.8" fill="currentColor" />
      <rect x="6" y="16" width="4" height="3" rx="0.8" fill="currentColor" />
    </svg>
  );
}
