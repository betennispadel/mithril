import type { SVGProps } from 'react';

/** AI shield-gear icon used for Mithrandir branding */
export function MithrandirIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {/* shield */}
      <path d="M32 4L8 16v16c0 14 10.7 23.4 24 28 13.3-4.6 24-14 24-28V16L32 4z" />
      {/* gear outer */}
      <path d="M32 20a12 12 0 1 0 0 24 12 12 0 0 0 0-24z" />
      <path d="M32 17v-1M32 48v-1M45 32h1M18 32h1M41.1 22.9l.7-.7M22.2 41.8l.7-.7M41.1 41.1l.7.7M22.2 22.2l.7.7" />
      {/* AI text */}
      <text
        x="32"
        y="36"
        textAnchor="middle"
        stroke="none"
        fill="currentColor"
        fontSize="11"
        fontWeight="bold"
        fontFamily="system-ui, sans-serif"
      >
        AI
      </text>
    </svg>
  );
}
