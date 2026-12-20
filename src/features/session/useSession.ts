import type { SchoolServer } from '../../api/school'
import { useEffect, useEffectEvent, useReducer, useRef } from 'react'
import {
  alarmNumber,
  breakLength,
  duration,
  initialSession,
  readySeconds,
  responseSeconds,
  sessionReducer,
  type Session,
} from './session'
import { notificationsEnabled } from './notifications'
import { ring, stopBell } from './sound'

function chime(s: Session) {
  if (s.phase === 'nap') return alarmNumber(s)
  if (s.phase === 'ready' && s.elapsed >= readySeconds - 2) return 'start'
  if (s.phase === 'finished') return 'finish'
  if (s.phase === 'break' && breakLength(s) - s.elapsed <= 30) return 'soon'
  return 0
}

export function useSession(name: string, computer: boolean, streak: number, server?: SchoolServer) {
  const [local, localDispatch] = useReducer(sessionReducer, streak, initialSession)
  const session = server?.snapshot().session ?? local
  const dispatch = server?.dispatch ?? localDispatch
  const outside = useRef<number | null>(null)
  const checks = useRef<{ scheduledSecond: number; inspectionId: number }[]>([])
  const sound = chime(session)
  useEffect(() => {
    if (sound) ring(typeof sound === 'number' ? 'alarm' : sound)
    if (session.phase === 'early') stopBell()
  }, [sound, session.phase])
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
  const replyBy = session.replyBy
  useEffect(() => {
    if (!replyBy) return
    if (Date.now() >= replyBy) {
      dispatch({ type: 'reply', at: Date.now() })
      return
    }
    let message: Notification
    try {
      message = new Notification('뽀모고등학교', {
        body: name + ', 너 딴짓 하는거 아니지?',
        tag: 'ppomogo-attendance',
      })
    } catch {
      // The same prompt remains available in class.
      return
    }
    message.onclick = () => {
      dispatch({ type: 'reply', at: Date.now() })
      window.focus()
    }
    return () => {
      message.onclick = null
      message.close()
    }
  }, [dispatch, replyBy, name])

  useEffect(() => {
    if (!checking) return
    function track() {
      if (document.hidden || !document.hasFocus()) {
        outside.current ??= Date.now()
      } else {
        if (!computer && outside.current !== null && Date.now() - outside.current > 10000)
          dispatch({ type: 'caught' })
        outside.current = null
      }
    }
    track()
    window.addEventListener('focus', track)
    window.addEventListener('blur', track)
    document.addEventListener('visibilitychange', track)
    return () => {
      window.removeEventListener('focus', track)
      window.removeEventListener('blur', track)
      document.removeEventListener('visibilitychange', track)
      outside.current = null
    }
  }, [checking, computer, dispatch])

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
    let previous = Date.now()
    function update() {
      const now = Date.now()
      const seconds = Math.floor((now - previous) / 1000)
      if (seconds < 1) return
      previous += seconds * 1000
      // The interval preceding an attendance prompt still belongs to the class.
      dispatch({ type: 'tick', seconds })
      inspect(now, seconds)
    }
    const timer = setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [dispatch])
  return { session, dispatch }
}
