import { useId } from 'react'

export function Sigil({
  size = 40,
  className = '',
  animated = false,
}: {
  size?: number
  className?: string
  animated?: boolean
}) {
  const gradientId = useId()
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="10" x2="58" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6EE7F9" />
          <stop offset="0.55" stopColor="#9A7DFF" />
          <stop offset="1" stopColor="#E879F9" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" stroke={`url(#${gradientId})`} strokeOpacity="0.42" strokeWidth="1" />
      <circle
        cx="32"
        cy="32"
        r="23"
        stroke={`url(#${gradientId})`}
        strokeOpacity="0.24"
        strokeWidth="0.8"
        strokeDasharray="1 5"
        className={animated ? 'animate-spin-slow' : ''}
        style={{ transformOrigin: '32px 32px' }}
      />
      <path
        d="M8.5 32c6.4-9.4 14.2-14.2 23.5-14.2S49.1 22.6 55.5 32C49.1 41.4 41.3 46.2 32 46.2S14.9 41.4 8.5 32Z"
        stroke={`url(#${gradientId})`}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="7.4" stroke={`url(#${gradientId})`} strokeWidth="1.2" />
      <circle cx="32" cy="32" r="3.5" fill={`url(#${gradientId})`} />
      <circle cx="33.4" cy="30.7" r="1.2" fill="#05030f" />
      <path d="M32 6v5M32 53v5M6 32h5M53 32h5" stroke={`url(#${gradientId})`} strokeWidth="1" strokeLinecap="round" opacity="0.6" />
    </svg>
  )
}
