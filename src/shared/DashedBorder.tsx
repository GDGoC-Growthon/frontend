interface Props {
  radius: number
  width?: number
  dash?: string
}
export function DashedBorder({ radius, width = 2, dash = '10 8' }: Props) {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">
      <rect
        x={width / 2}
        y={width / 2}
        style={{ width: `calc(100% - ${width}px)`, height: `calc(100% - ${width}px)` }}
        rx={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={width}
        strokeDasharray={dash}
      />
    </svg>
  )
}
