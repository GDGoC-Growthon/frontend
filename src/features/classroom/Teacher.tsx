import { useEffect, useRef, useState } from 'react'
import type { Session } from '../session/session'
import { step, teacherPose, type Pose } from './motion'

type Stride = NonNullable<Pose['stride']>

function Leg({ stride, hip, near = false }: { stride: Stride; hip: number; near?: boolean }) {
  const foot = step((stride.cycle + (near ? 0 : 0.5)) % 1, stride.length, stride.strength)
  const x = 85 + foot.x
  const y = 318 - foot.lift
  // Bend the knee towards the direction of travel, keeping both leg segments equal.
  const dy = y - hip
  const reach = Math.hypot(foot.x, dy)
  const bend = Math.sqrt(Math.max(0, 63 ** 2 - (reach / 2) ** 2)) / reach
  const kneeX = 85 + foot.x / 2 - dy * bend
  const kneeY = hip + dy / 2 + foot.x * bend
  const path = 'M85 ' + hip + ' L' + kneeX + ' ' + kneeY + ' L' + x + ' ' + y
  return (
    <g strokeLinejoin="round" fill="none">
      <path d={path} stroke="#2e2a2b" strokeWidth="32" />
      <path d={path} stroke={near ? '#302f32' : '#403c3e'} strokeWidth="26" />
      <image
        href="/art/teacher-shoe.svg"
        width="52"
        height="26"
        x={x - 36}
        y={y - 4}
        transform={`rotate(${foot.angle} ${x} ${y})`}
      />
    </g>
  )
}

function WalkingTeacher({ stride }: { stride: Stride }) {
  const swing = Math.cos(stride.cycle * 2 * Math.PI)
  const bob = 13 * swing * swing
  const arm = 26 * swing * stride.strength
  return (
    <svg
      className="absolute bottom-[-13px] left-[-105px] h-[350px] w-[210px]"
      viewBox="-20 0 210 350"
      style={{ transform: `scaleX(${stride.direction})` }}
    >
      <image
        href="/art/teacher-arm.svg"
        x="49"
        y={109 + bob}
        width="44"
        height="112"
        transform={`rotate(${arm - 5} 69 ${132 + bob})`}
      />
      <Leg stride={stride} hip={193 + bob} />
      <Leg stride={stride} hip={193 + bob} near />
      <g transform={`translate(0 ${bob})`}>
        <image href="/art/teacher-side.svg" width="170" height="220" />
        <image
          href="/art/teacher-arm.svg"
          x="80"
          y="109"
          width="44"
          height="112"
          transform={`rotate(${-arm + 4} 100 132)`}
        />
      </g>
    </svg>
  )
}

// Interpolate the timer's whole seconds only while the teacher or the door moves.
function usePose(s: Session) {
  const [sample, setSample] = useState({ phase: s.phase, time: s.elapsed })
  const origin = useRef<number | null>(null)
  const { phase, elapsed, interruption } = s
  useEffect(() => {
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!motion || motion.matches) return
    let frame = 0
    const now = performance.now()
    if (origin.current === null || Math.abs((now - origin.current) / 1000 - elapsed) > 0.8)
      origin.current = now - elapsed * 1000
    const start = origin.current
    function draw(timestamp: number) {
      const time = Math.max(0, (timestamp - start) / 1000)
      setSample({ phase, time })
      if (
        phase === 'ready' ||
        phase === 'finished' ||
        teacherPose(s, time).stride ||
        teacherPose(s, elapsed + 0.1).stride
      )
        frame = requestAnimationFrame(draw)
    }
    if (!interruption) frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [phase, elapsed, interruption, s])
  if (!window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    return teacherPose(s, phase === 'finished' ? 2 : phase === 'ready' ? 5 : 0)
  const time =
    sample.phase === phase && Math.abs(sample.time - elapsed) < 1.5 ? sample.time : elapsed
  return teacherPose(s, time)
}

export function Teacher({ session }: { session: Session }) {
  const { x, floor, door, stride } = usePose(session)
  return (
    <div className="teacher pointer-events-none absolute inset-0" role="img" aria-label="선생님">
      {door !== 'closed' && (
        <img
          className="absolute inset-0"
          src={door === 'open' ? '/art/door.svg' : '/art/door-half.svg'}
          alt=""
        />
      )}
      <div className="absolute" style={{ transform: `translate3d(${x}px,${floor}px,0)` }}>
        {stride && !session.interruption ? (
          <WalkingTeacher stride={stride} />
        ) : (
          <img
            src="/art/teacher.svg"
            alt=""
            className="absolute bottom-0 -left-[60px] w-[120px] max-w-none"
          />
        )}
      </div>
    </div>
  )
}
