import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Attendance } from '../session/Attendance'
import { readySeconds, type ClassroomSession, type Session } from '../session/session'
import { SlidingDoor } from './SlidingDoor'
import { TurningTeacher } from './TurningTeacher'
import { panelEdge, step, teacherPose, type Pose } from './motion'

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
  const bob = 10 * swing * swing
  const arm = 23 * swing * stride.strength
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

const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)')
function subscribe(listener: () => void) {
  preference?.addEventListener('change', listener)
  return () => preference?.removeEventListener('change', listener)
}
function reducedMotion() {
  return preference?.matches ?? true
}

// Session ticks are whole seconds. Keep the sub-second offset through attendance pauses.
function usePose(session: Session) {
  const reduced = useSyncExternalStore(subscribe, reducedMotion)
  const { phase, elapsed, interruption } = session
  const [sample, setSample] = useState({ phase, time: elapsed })
  const clock = useRef({ phase, origin: 0, time: elapsed, paused: true })
  useEffect(() => {
    const current = clock.current
    if (interruption || reduced) {
      current.paused = true
      return
    }
    const now = performance.now()
    const changed = current.phase !== phase
    if (changed || Math.abs(current.time - elapsed) > 1.2) {
      current.phase = phase
      current.time = elapsed
      current.paused = true
    }
    if (current.paused || Math.abs((now - current.origin) / 1000 - elapsed) > 1.2) {
      current.origin = now - 1000 * current.time
      current.paused = false
    }
    function draw(timestamp: number) {
      const time = Math.max(current.time, (timestamp - current.origin) / 1000)
      current.time = time
      setSample({ phase, time })
      const moving =
        phase !== 'class' ||
        teacherPose(session, time).stride ||
        teacherPose(session, elapsed + 0.1).stride
      if (moving && time < elapsed + 1.2) frame = requestAnimationFrame(draw)
    }
    let frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [session, phase, elapsed, interruption, reduced])
  if (reduced)
    return teacherPose(session, phase === 'finished' ? 2 : phase === 'ready' ? readySeconds : 0)
  const time =
    sample.phase === phase && Math.abs(sample.time - elapsed) < 1.5 ? sample.time : elapsed
  return teacherPose(session, time)
}

export function Teacher({
  session,
  name,
  resume,
}: {
  session: ClassroomSession
  name: string
  resume: () => void
}) {
  const { x, floor, door, stride } = usePose(session)
  const expression =
    session.interruption === 'rollCall'
      ? 'call'
      : session.interruption === 'caught'
        ? 'angry'
        : session.interruption === 'warning' || session.interruption === 'copy'
          ? 'warning'
          : undefined
  return (
    <>
      <SlidingDoor open={door} />
      <div
        className="pointer-events-none absolute inset-0"
        role="img"
        aria-label="선생님"
        style={{ clipPath: `inset(0 ${1920 - panelEdge(door)}px 0 0)` }}
      >
        <div className="absolute" style={{ transform: `translate3d(${x}px,${floor}px,0)` }}>
          {expression ? (
            <img
              className="absolute bottom-[-14px] left-[-85px] w-[170px] max-w-none"
              src={`/art/teacher-${expression}.svg`}
              alt=""
            />
          ) : stride && stride.turn === 1 && !session.interruption ? (
            <WalkingTeacher stride={stride} />
          ) : (
            <TurningTeacher
              turn={session.interruption || !stride ? 0 : stride.turn * stride.direction}
            />
          )}
        </div>
      </div>
      {session.interruption && (
        <Attendance session={session} name={name} resume={resume} teacherX={x} />
      )}
    </>
  )
}
