export function Logo({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      className={`logo ${className}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="114" height="114" rx="31" fill="#FFC926" />
      <path
        d="M29 82 49 59l14 9 27-34"
        stroke="#1a1a17"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="29" cy="82" r="6.5" fill="#1a1a17" />
      <circle cx="90" cy="34" r="7" fill="#188145" />
    </svg>
  );
}
