import { duration, readySeconds, type Session } from '../session/session'

const podium = 688
const windowSide = 268
const doorway = 1718
const outside = 1960

type Door = 'closed' | 'half' | 'open'
export interface Pose {
  x: number
  floor: number
  door: Door
  stride?: { direction: 1 | -1; cycle: number; length: number; strength: number; turn: number }
}

function stand(x: number, door: Door = 'closed'): Pose {
  return { x, floor: 617, door }
}

// Ease only the first and last step. The feet follow distance, not a separate clock.
function traverse(from: number, to: number, progress: number, steps: number): Pose {
  if (progress <= 0) return stand(from)
  if (progress >= 1) return stand(to)
  const ramp = 0.75 / steps
  const start = Math.min(progress, 1 - progress)
  // A cosine ramp brings speed and acceleration to zero at each endpoint.
  const eased =
    start < ramp
      ? (start - (ramp * Math.sin((Math.PI * start) / ramp)) / Math.PI) / 2
      : start - ramp / 2
  const distance = eased / (1 - ramp)
  const fraction = progress < 0.5 ? distance : 1 - distance
  const x = from + (to - from) * fraction
  return {
    x,
    floor: 617 + 22 * Math.min(1, Math.max(0, (x - doorway) / 110)),
    door: 'closed',
    stride: {
      direction: to < from ? 1 : -1,
      cycle: (0.25 + (fraction * steps) / 2) % 1,
      length: Math.abs(to - from) / steps,
      // Let the head lead while the feet are still close together.
      turn: Math.min(1, (start * steps) / 0.44),
      strength: Math.min(1, distance * steps * 2),
    },
  }
}

export function teacherPose(s: Session, time: number): Pose {
  if (s.phase === 'ready') {
    const pose = traverse(outside, podium, (time - 0.22) / (readySeconds - 0.34), 11)
    pose.door = time < 0.1 || time > 2.05 ? 'closed' : time < 0.3 || time > 1.82 ? 'half' : 'open'
    return pose
  }
  if (s.phase === 'finished') {
    const pose = traverse(doorway, outside, (time - 0.14) / 1.62, 2)
    pose.door = time < 0.08 || time > 1.98 ? 'closed' : time < 0.32 || time > 1.8 ? 'half' : 'open'
    return pose
  }
  // Both lesson lengths contain an integral number of 25-second patrols.
  const remaining = duration(s) - time
  if (remaining <= 7) return traverse(podium, doorway, (7 - remaining) / 6.55, 10)
  const beat = time % 25
  return beat < 12
    ? traverse(podium, windowSide, (beat - 7) / 3, 4)
    : traverse(windowSide, podium, (beat - 12) / 3, 4)
}

export function step(cycle: number, length: number, strength: number) {
  const swing = cycle > 0.5
  const t = swing ? (cycle - 0.5) * 2 : cycle * 2
  // The supporting foot travels backwards at the same rate as the body moves forward.
  const offset = swing ? 0.5 + t - 2 * t * t * (3 - 2 * t) : t - 0.5
  const lift = swing ? Math.sin(Math.PI * t) ** 2 * (23 - 8 * t) * strength : 0
  return {
    x: offset * length,
    lift,
    angle: swing ? -24 * Math.sin(Math.PI * 2 * t) * Math.sin(Math.PI * t) * strength : 0,
  }
}
