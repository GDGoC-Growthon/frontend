export type Minutes = 25 | 50
export type Phase =
  | 'setup'
  | 'ready'
  | 'class'
  | 'finished'
  | 'break'
  | 'lunch'
  | 'meal'
  | 'nap'
  | 'overslept'
  | 'extra'
  | 'closing'
  | 'report'
  | 'early'
export type Interruption = 'away' | 'late' | 'caught' | 'warning' | 'copy' | 'rollCall'
export type Session = {
  phase: Phase
  preset: Minutes
  minutes: Minutes
  breakSeconds?: number
  playedAlarm?: number
  lunchTimeNext?: boolean
  optional: boolean
  elapsed: number
  studied: number
  completed: number
  cleanStreak: number
  warnings: number
  warnedThisClass: boolean
  passesUsed: number
  earlyFrom?: 'class' | 'break'
  interruption?: Interruption
  pausedFor: number
  replyBy?: number
  remainingToiletChances?: number
  penalty?: { inspectionId: number; copySentences: string[] }
}
export function initialSession(cleanStreak = 0): Session {
  return {
    phase: 'setup',
    preset: 50,
    minutes: 50,
    optional: false,
    elapsed: 0,
    studied: 0,
    completed: 0,
    cleanStreak,
    warnings: 0,
    warnedThisClass: false,
    passesUsed: 0,
    pausedFor: 0,
  }
}
// The teacher reaches the lectern in six seconds. Audio can hold the ready pose longer.
export const readySeconds = 6
export const bellAt = readySeconds - 2
export const responseSeconds = 30
export const demoResponseSeconds = 5
export const caughtSeconds = 2
// Only the classroom view receives this flag. It never enters the saved session.
export type ClassroomSession = Session & { attendanceDemo?: boolean }
export const duration = (s: Session) => s.minutes * 60
// Older checkpoints may not have saved the previous period's break yet.
export const breakLength = (s: Session) => s.breakSeconds ?? duration(s) / 5
export const canLeave = (s: Session) =>
  s.phase === 'class' &&
  (s.remainingToiletChances !== undefined
    ? s.remainingToiletChances > 0
    : s.passesUsed < Math.floor(s.completed)) &&
  !s.interruption
export const alarmNumber = (s: Session) => Math.max(0, Math.floor((s.elapsed - 1200) / 60) + 1)
export function clock(seconds: number) {
  const n = Math.max(0, seconds)
  return [Math.floor(n / 60), n % 60].map((part) => String(part).padStart(2, '0')).join(':')
}
export function studyTime(seconds: number) {
  return Math.floor(seconds / 3600) + '시간 ' + (Math.floor(seconds / 60) % 60) + '분'
}

export type Action =
  | { type: 'tick'; seconds: number; waitForBell?: boolean }
  | { type: 'bellEnded' }
  | { type: 'alarmPlayed'; stage: number }
  | { type: 'skip'; phase: Phase }
  | { type: 'start' | 'extend'; minutes: Minutes }
  | { type: 'go'; phase: 'extra' | 'meal' | 'nap' | 'closing' | 'early' }
  | { type: 'check'; replyBy?: number }
  | { type: 'reply'; at: number }
  | { type: 'leave' | 'resume' | 'caught' | 'missed' }

function change(s: Session, phase: Phase): Session {
  return { ...s, phase, elapsed: 0, interruption: undefined, pausedFor: 0 }
}
function pause(s: Session, interruption?: Interruption): Session {
  return { ...s, interruption, pausedFor: 0, replyBy: undefined }
}
function warn(s: Session, late = false): Session {
  return pause(
    { ...s, warnings: s.warnings + 1, warnedThisClass: true, cleanStreak: 0 },
    late ? 'late' : s.warnings ? 'copy' : 'warning',
  )
}

// Advance across timed transitions even after a background tab was throttled.
// Stop at decisions, which always require the student's input.
function advance(s: Session, seconds: number, waitForBell = false): Session {
  if (seconds <= 0) return s
  if (s.interruption) {
    const pausedFor = s.pausedFor + seconds
    switch (s.interruption) {
      case 'rollCall': {
        if (!s.replyBy) return s
        // Only the response window counts as study time when a tab wakes up late.
        const credited = Math.max(
          0,
          Math.min(seconds, responseSeconds - s.pausedFor, duration(s) - s.elapsed - 1),
        )
        return { ...s, pausedFor, elapsed: s.elapsed + credited, studied: s.studied + credited }
      }
      case 'away':
        return pausedFor >= 300 ? warn(s, true) : { ...s, pausedFor }
      case 'caught':
        return pausedFor >= caughtSeconds ? warn(s) : { ...s, pausedFor }
      case 'late':
      case 'warning':
        return pausedFor >= 3 ? pause(s) : { ...s, pausedFor }
      default:
        return s
    }
  }
  const elapsed = s.elapsed + seconds
  switch (s.phase) {
    case 'class': {
      const limit = duration(s)
      const updated = { ...s, studied: s.studied + Math.min(seconds, limit - s.elapsed) }
      if (elapsed < limit) return { ...updated, elapsed }
      const finished = change(
        {
          ...updated,
          breakSeconds: duration(s) / 5,
          lunchTimeNext: undefined,
          completed: s.completed + s.minutes / 50,
          cleanStreak: s.warnedThisClass ? 0 : s.cleanStreak + s.minutes / 50,
        },
        'finished',
      )
      return advance(finished, elapsed - limit, waitForBell)
    }
    case 'finished': {
      const lunch = s.lunchTimeNext ?? s.completed >= 2
      const next = s.optional ? 'extra' : lunch ? 'lunch' : 'break'
      return elapsed >= 4 ? advance(change(s, next), elapsed - 4, waitForBell) : { ...s, elapsed }
    }
    case 'break':
      return elapsed >= breakLength(s)
        ? advance(change(s, 'ready'), elapsed - breakLength(s), waitForBell)
        : { ...s, elapsed }
    case 'ready':
      if (waitForBell)
        return s.elapsed >= readySeconds ? s : { ...s, elapsed: Math.min(readySeconds, elapsed) }
      return elapsed >= readySeconds
        ? advance(change({ ...s, warnedThisClass: false }, 'class'), elapsed - readySeconds)
        : { ...s, elapsed }
    case 'nap':
      return elapsed >= 1380 ? change(s, 'overslept') : { ...s, elapsed }
    case 'meal':
      return { ...s, elapsed }
    case 'closing':
      return elapsed >= 3 ? change(s, 'report') : { ...s, elapsed }
    default:
      return s
  }
}

export function sessionReducer(s: Session, action: Action): Session {
  switch (action.type) {
    case 'start':
      return change({ ...s, preset: action.minutes, minutes: action.minutes }, 'ready')
    case 'skip':
      if (s.phase !== action.phase || s.interruption) return s
      if (s.phase === 'class') return advance(s, duration(s) - s.elapsed)
      if (s.phase === 'break') return advance(s, breakLength(s) - s.elapsed)
      return s
    case 'tick':
      return advance(s, action.seconds, action.waitForBell)
    case 'bellEnded':
      return s.phase === 'ready' && s.elapsed >= bellAt
        ? change({ ...s, warnedThisClass: false }, 'class')
        : s
    case 'alarmPlayed':
      return s.phase === 'nap' && action.stage === alarmNumber(s)
        ? { ...s, playedAlarm: action.stage }
        : s
    case 'go':
      if (action.phase === 'nap') return change({ ...s, playedAlarm: undefined }, 'nap')
      if (action.phase === 'early')
        return { ...s, phase: 'early', earlyFrom: s.phase === 'break' ? 'break' : 'class' }
      return change(s, action.phase)
    case 'extend':
      return change(
        { ...s, optional: true, breakSeconds: breakLength(s), minutes: action.minutes },
        'break',
      )
    case 'leave':
      return canLeave(s) ? pause({ ...s, passesUsed: s.passesUsed + 1 }, 'away') : s
    case 'resume':
      return pause(s)
    case 'reply':
      if (s.interruption !== 'rollCall') return s
      return s.replyBy && action.at >= s.replyBy ? warn(s) : pause(s)
    case 'check':
      if (s.phase !== 'class' || s.interruption) return s
      return { ...pause(s, 'rollCall'), replyBy: action.replyBy }
    case 'caught':
    case 'missed':
      if (s.phase !== 'class' || s.interruption) return s
      return action.type === 'missed' ? warn(s) : pause(s, 'caught')
  }
}
