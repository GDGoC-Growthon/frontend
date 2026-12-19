interface Props {
  radius: number
  width?: number
  dash?: string
  className?: string
}
export function DashedBorder({ radius, width = 2, dash = '10 8', className }: Props) {
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 size-full ${className ?? ''}`}
    >
      <rect
        width="100%"
        height="100%"
        rx={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={width * 2}
        strokeDasharray={dash}
      />
    </svg>
  )
}
