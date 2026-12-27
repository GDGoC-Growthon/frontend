import type { SchoolServer } from '../../api/school'
import { useEffect, useEffectEvent, useReducer, useRef, useState } from 'react'
import {
  alarmNumber,
  breakLength,
  demoResponseSeconds,
  caughtSeconds,
  duration,
  initialSession,
  bellAt,
  readySeconds,
  responseSeconds,
  sessionReducer,
  type ClassroomSession,
  type Session,
} from './session'
import { notificationsEnabled, showNotice } from './notifications'
import { alarms, ring, soundEnabled, stopBell } from './sound'

type AttendanceDemo = {
  interruption: 'caught' | 'rollCall' | 'copy'
  pausedFor: number
}

function advanceDemo(
  demo: AttendanceDemo | undefined,
  seconds: number,
): AttendanceDemo | undefined {
  if (!demo || demo.interruption === 'copy') return demo
  const pausedFor = demo.pausedFor + seconds
  const limit = demo.interruption === 'rollCall' ? demoResponseSeconds : caughtSeconds
  return pausedFor >= limit ? { interruption: 'copy', pausedFor: 0 } : { ...demo, pausedFor }
}

function chime(s: Session) {
  if (s.phase === 'nap') return alarms[alarmNumber(s) - 1]
  if (s.phase === 'ready' && s.elapsed >= bellAt) return 'start'
  if (s.phase === 'finished') return 'finish'
  if (s.phase === 'break' && breakLength(s) - s.elapsed <= 30) return 'soon'
  return 0
}

export function useSession(name: string, computer: boolean, streak: number, server?: SchoolServer) {
  const [local, localDispatch] = useReducer(sessionReducer, streak, initialSession)
  const current = server?.snapshot().session ?? local
  const [demo, setDemo] = useState<AttendanceDemo>()
  const demonstrating = !!demo && current.phase === 'class' && !current.interruption
  // A delayed server response may have ended the class or started a real inspection.
  if (demo && !demonstrating) setDemo(undefined)
  const session: ClassroomSession = demonstrating
    ? { ...current, ...demo, attendanceDemo: true }
    : current
  const dispatch = server?.dispatch ?? localDispatch
  const outside = useRef<number | null>(null)
  const checks = useRef<{ scheduledSecond: number; inspectionId: number }[]>([])
  const previous = useRef(0)
  const sound = chime(session)
  const playAlarm = useEffectEvent(() => {
    const stage = alarmNumber(session)
    if (stage === session.playedAlarm) return
    ring(alarms[stage - 1])
    dispatch({ type: 'alarmPlayed', stage })
  })
  useEffect(() => {
    if (sound === 'start') {
      const source = ring(sound)
      if (!soundEnabled()) return
      // Ended also fires for stop(). Remove the listener before cancelling playback.
      function finish() {
        clearTimeout(timeout)
        source?.removeEventListener('ended', finish)
        previous.current = Date.now()
        dispatch({ type: 'bellEnded' })
      }
      source?.addEventListener('ended', finish)
      // Recover if playback is blocked, suspended indefinitely or the MP3 failed to load.
      const timeout = window.setTimeout(
        () => {
          finish()
          stopBell()
        },
        source?.buffer ? source.buffer.duration * 1000 + 1500 : (readySeconds - bellAt) * 1000,
      )
      return () => {
        clearTimeout(timeout)
        source?.removeEventListener('ended', finish)
        stopBell()
      }
    }
    if (session.phase === 'nap' && sound) {
      playAlarm()
      return stopBell
    }
    if (sound) ring(sound)
    if (session.phase === 'early') stopBell()
  }, [sound, session.phase, dispatch])
  useEffect(() => stopBell, [])

  const periodId = server?.snapshot().period?.sessionId
  const studying = session.phase === 'class'
  const checking = studying && !session.interruption
  const length = duration(session)
  useEffect(() => {
    if (!studying) return
    // One unpredictable check per 25-minute interval, leaving 30s to answer.
    checks.current = [
      ...(server?.snapshot().period?.scheduledInspections ??
        Array.from({ length: length / 1500 }, (_, i) => ({
          inspectionId: i,
          scheduledSecond: i * 1500 + 30 + Math.floor(Math.random() * 1400),
        }))),
    ]
  }, [studying, length, server, periodId])
  const [noticeFailed, setNoticeFailed] = useState(false)
  const rollCall = session.interruption === 'rollCall'
  const replyBy = session.replyBy
  useEffect(() => {
    if (!rollCall || (replyBy && Date.now() >= replyBy)) return
    const title = document.title
    document.title = '🔔 출석 확인 중 · 뽀모고등학교'
    ring('attendance')
    return () => {
      document.title = title
      stopBell()
    }
  }, [rollCall, replyBy])
  useEffect(() => {
    if (!replyBy) return
    if (Date.now() >= replyBy) {
      dispatch({ type: 'reply', at: Date.now() })
      return
    }
    return showNotice('attendance', name + ', 선생님이 불렀어요! 알림을 눌러 출석해 주세요.', {
      onClick: () => dispatch({ type: 'reply', at: Date.now() }),
      onError: () => setNoticeFailed(true),
    })
  }, [dispatch, replyBy, name])

  // Changing mode must not tear down the active notice or reset the departure time.
  const isComputer = useEffectEvent(() => computer)
  useEffect(() => {
    if (!checking) return
    let closeNotice: (() => void) | undefined
    function track(event?: Event) {
      if (event?.type === 'blur' || document.hidden || !document.hasFocus()) {
        if (outside.current !== null) return
        outside.current = Date.now()
        // Resuming after a roll call in the background isn't another departure.
        if (event) {
          closeNotice = showNotice(
            'away',
            isComputer()
              ? '수업이 진행 중이에요. 선생님의 호명을 놓치지 마세요!'
              : '수업 중이에요! 10초 안에 교실로 돌아와 주세요.',
            { onError: () => setNoticeFailed(true) },
          )
        }
        return
      }
      closeNotice?.()
      closeNotice = undefined
      if (!isComputer() && outside.current !== null && Date.now() - outside.current > 10000)
        dispatch({ type: 'caught' })
      outside.current = null
    }
    track()
    window.addEventListener('focus', track)
    window.addEventListener('blur', track)
    document.addEventListener('visibilitychange', track)
    return () => {
      window.removeEventListener('focus', track)
      window.removeEventListener('blur', track)
      document.removeEventListener('visibilitychange', track)
      closeNotice?.()
      outside.current = null
    }
  }, [checking, dispatch])

  const inspect = useEffectEvent((now: number, seconds: number) => {
    if (replyBy && now >= replyBy) {
      dispatch({ type: 'reply', at: now })
      return
    }
    if (!checking || session.elapsed + seconds >= length) return
    const scheduled = checks.current[0]
    if (!scheduled || scheduled.scheduledSecond > session.elapsed + seconds) return
    checks.current.shift()
    const ask = computer && outside.current !== null
    const deadline = ask && notificationsEnabled() ? now + responseSeconds * 1000 : undefined
    if (server) server.inspect(scheduled.inspectionId, ask, deadline)
    else if (ask) dispatch({ type: 'check', replyBy: deadline })
  })
  useEffect(() => {
    previous.current = Date.now()
    function update() {
      const now = Date.now()
      const seconds = Math.floor((now - previous.current) / 1000)
      if (seconds < 1) return
      previous.current += seconds * 1000
      // Pause the real clock and scheduled inspections while rehearsing.
      if (demonstrating) {
        setDemo((state) => advanceDemo(state, seconds))
        return
      }
      // The interval preceding an attendance prompt still belongs to the class.
      dispatch({ type: 'tick', seconds, waitForBell: soundEnabled() })
      inspect(now, seconds)
    }
    const timer = setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [dispatch, demonstrating])

  function resume() {
    if (demonstrating) setDemo(undefined)
    else
      dispatch(
        session.interruption === 'rollCall'
          ? { type: 'reply', at: Date.now() }
          : { type: 'resume' },
      )
  }

  function startAttendanceDemo() {
    if (current.phase !== 'class' || current.interruption || demo) return
    setDemo({ interruption: computer ? 'rollCall' : 'caught', pausedFor: 0 })
  }

  return {
    session,
    dispatch,
    resume,
    startAttendanceDemo,
    noticeFailed,
    dismissNoticeError: () => setNoticeFailed(false),
  }
}
