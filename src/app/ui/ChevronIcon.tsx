type Props = {
  className?: string;
};

/** The arrow on anything that opens a list below it. */
export function ChevronIcon({ className }: Props) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
