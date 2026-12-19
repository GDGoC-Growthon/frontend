import { useEffect, useEffectEvent, useReducer, useRef } from 'react'
import {
  alarmNumber,
  breakLength,
  duration,
  initialSession,
  readySeconds,
  sessionReducer,
  type Session,
} from './session'
import { notificationsEnabled } from './notifications'
import { ring } from './sound'

function chime(s: Session) {
  if (s.phase === 'nap') return alarmNumber(s)
  if (s.phase === 'ready' && s.elapsed >= readySeconds - 2) return 'start'
  if (s.phase === 'finished') return 'finish'
  if (s.phase === 'break' && breakLength(s) - s.elapsed <= 30) return 'soon'
  return 0
}

export function useSession(name: string, computer: boolean, streak: number) {
  const [session, dispatch] = useReducer(sessionReducer, streak, initialSession)
  const outside = useRef<number | null>(null)
  const checks = useRef<number[]>([])
  const pending = useRef<{ message: Notification; deadline: number } | null>(null)
  const sound = chime(session)
  useEffect(() => {
    if (sound) ring(typeof sound === 'number')
  }, [sound])

  const studying = session.phase === 'class'
  const checking = studying && !session.interruption
  const length = duration(session)
  useEffect(() => {
    if (!studying) return
    // One unpredictable check per 25-minute interval, leaving 30s to answer.
    checks.current = Array.from(
      { length: length / 1500 },
      (_, i) => i * 1500 + 30 + Math.floor(Math.random() * 1400),
    )
  }, [studying, length])
  useEffect(() => {
    if (!checking) return
    return () => {
      pending.current?.message.close()
      pending.current = null
    }
  }, [checking])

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
  }, [checking, computer])

  const inspect = useEffectEvent((now: number, seconds: number) => {
    if (!checking) return
    if (pending.current && now >= pending.current.deadline) {
      pending.current.message.close()
      pending.current = null
      dispatch({ type: 'missed' })
      return
    }
    if (session.elapsed + seconds >= length) return
    if (!checks.current.length || checks.current[0] > session.elapsed + seconds) return
    checks.current.shift()
    if (!computer || outside.current === null || pending.current) return
    if (notificationsEnabled()) {
      try {
        const message = new Notification('뽀모고등학교', {
          body: name + ', 너 딴짓 하는거 아니지?',
          tag: 'ppomogo-attendance',
        })
        pending.current = { message, deadline: now + 30000 }
        message.onclick = () => {
          if (pending.current?.message !== message) return
          if (Date.now() >= pending.current.deadline) dispatch({ type: 'missed' })
          pending.current = null
          window.focus()
          message.close()
        }
        return
      } catch {
        /* The browser may only support service-worker notifications. */
      }
    }
    dispatch({ type: 'check' })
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
  }, [])
  return { session, dispatch }
}
