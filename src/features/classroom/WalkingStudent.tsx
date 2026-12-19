import type { Facing, Walker } from './movement'

function Head({ facing }: { facing: Facing }) {
  if (facing === 'up')
    return <image href="/art/student-back.svg" x="-52.5" y="0" width="105" height="100" />
  const side = facing !== 'down'
  return (
    <g>
      <ellipse cy="49" rx="46" ry="47" fill="#282326" />
      <path
        d="M-35 29Q-30 14 -13 12M10 12Q29 16 35 32"
        fill="none"
        stroke="#a87e68"
        strokeWidth="2.5"
      />
      <g transform={side ? 'translate(-9 0)' : undefined}>
        <ellipse cy="63" rx={side ? 37 : 42} ry="35" fill="#ffdfc6" />
        <path
          d={
            side
              ? 'M-44 47 Q-22 44 -19 29 Q-15 49 8 52 L14 70 L36 71 Q49 24 0 22 Q-35 18 -44 47Z'
              : 'M-42 52 Q-25 53 -18 37 L-18 49 Q7 48 15 35 Q21 48 42 53 Q38 19 0 23 Q-36 19 -42 52Z'
          }
          fill="#282326"
          stroke="none"
        />
        <ellipse cx={side ? -24 : -16} cy="64" rx="3.5" ry="5" fill="#282326" stroke="none" />
        {!side && <ellipse cx="16" cy="64" rx="3.5" ry="5" fill="#282326" stroke="none" />}
        <path d={side ? 'M-40 77 q5 6 11 0' : 'M-8 77 q8 9 16 0'} fill="none" strokeWidth="3" />
        <ellipse cx={side ? -11 : 24} cy="75" rx="7" ry="3.5" fill="#f3ad98" stroke="none" />
        {side && <path d="M9 62 C17 48 32 64 19 75 Q14 79 10 77" fill="#ffdfc6" />}
      </g>
    </g>
  )
}

export function WalkingStudent({ player, walking }: { player: Walker; walking: boolean }) {
  const side = player.facing === 'left' || player.facing === 'right'
  const phase = (player.distance * Math.PI) / 94
  const swing = walking ? Math.sin(phase) : 0
  const bob = walking ? Math.cos(phase) ** 2 * 5 : 0
  function leg(sign: number) {
    const lift = walking ? Math.max(0, -sign * Math.cos(phase)) * 18 : 0
    const x = side ? swing * sign * 47 : sign * 24
    const hip = side ? 0 : sign * 22
    const y = 364 - lift
    const knee = (x + hip) / 2 - (side ? lift : 0)
    const path = `M${hip} 216 L${knee} ${291 - lift / 2} L${x} ${y}`
    return (
      <g>
        <path d={path} fill="none" strokeWidth="40" />
        <path d={path} fill="none" strokeWidth="32" stroke={sign === 1 ? '#443b3a' : '#373030'} />
        <g transform={`translate(${x} ${y})`}>
          <rect
            x={side ? -32 : -21}
            y="-5"
            width={side ? 52 : 42}
            height="22"
            rx="10"
            fill="#fffaf0"
          />
          <path d={side ? 'M-31 9 H19 M-11 -4 L-14 8' : 'M-20 9 H20'} fill="none" strokeWidth="3" />
        </g>
      </g>
    )
  }
  function arm(sign: number) {
    const x = side ? sign * 4 : sign * 46
    const angle = side ? sign * swing * 27 : -sign * (7 + swing * 4)
    return (
      <g transform={`translate(${x} 129) rotate(${angle})`}>
        <rect x="-12" y="26" width="24" height="76" rx="12" fill="#ffdfc6" />
        <path d="M-17 56 V5 A17 17 0 1 1 17 5 V56Z" fill="#e98a8a" />
        <path d="M-16 46 H16" strokeWidth="2.5" />
      </g>
    )
  }
  return (
    <svg
      className="absolute bottom-0 left-[-100px] h-[385px] w-[200px]"
      viewBox="-100 -2 200 385"
      stroke="#2e2a2b"
      strokeWidth="4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <ellipse cy="371" rx="70" ry="12" fill="#382a2333" stroke="none" />
      <g transform={player.facing === 'right' ? 'scale(-1 1)' : undefined}>
        {leg(-1)}
        {leg(1)}
        <g transform={`translate(0 ${bob})`}>
          {side && arm(-1)}
          <g transform={side ? 'scale(.75 1)' : undefined}>
            <rect x="-14" y="79" width="28" height="42" fill="#ffdfc6" />
            <path
              d="M-21 107 Q-53 108 -47 150 L-47 224 Q0 232 47 224 L47 150 Q53 108 21 107Z"
              fill="#e98a8a"
            />
            <path d="M-46 213 Q0 220 46 213" fill="none" strokeWidth="2.5" />
            <path d="M-26 107 L-16 99 Q0 108 16 99 L26 107 Q0 130 -26 107Z" fill="#fffaf0" />
          </g>
          {!side && arm(-1)}
          {arm(1)}
          <Head facing={player.facing} />
        </g>
      </g>
    </svg>
  )
}
