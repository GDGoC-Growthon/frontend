import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { move, nearbyAction, start, type ClassroomDialog, type Walker } from './movement'

const directions = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD'])

export function useWalking(enabled: boolean, open: (dialog: ClassroomDialog) => void) {
  const interact = useEffectEvent(open)
  const position = useRef<Walker | null>(null)
  const [player, setPlayer] = useState<Walker | null>(null)
  const [walking, setWalking] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const held = new Set<string>()
    // Give quick taps a short step even if both events arrive between frames.
    const taps = new Map<string, number>()
    let frame = 0
    let last = 0
    function stop() {
      held.clear()
      taps.clear()
      cancelAnimationFrame(frame)
      frame = 0
      setWalking(false)
    }
    function update(now: number) {
      const keys = new Set(held)
      for (const [key, until] of taps) {
        if (now >= until) taps.delete(key)
        else keys.add(key)
      }
      const previous = position.current ?? start
      const next = move(previous, keys, Math.min(0.05, Math.max(0, now - last) / 1000))
      last = now
      position.current = next
      setPlayer(next)
      setWalking(next !== previous)
      if (next.leavingSeat || keys.size) frame = requestAnimationFrame(update)
      else stop()
    }
    function keyDown(event: KeyboardEvent) {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat
      )
        return
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches('input,textarea,select'))
      )
        return
      if (event.code === 'KeyE') {
        const action = position.current && nearbyAction(position.current)
        if (action) {
          stop()
          interact(action)
        }
        return
      }
      if (!directions.has(event.code)) return
      held.add(event.code)
      const now = performance.now()
      taps.set(event.code, now + 110)
      if (!frame) {
        last = now
        frame = requestAnimationFrame(update)
      }
    }
    function keyUp(event: KeyboardEvent) {
      held.delete(event.code)
    }
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      stop()
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [enabled])
  return { player, walking }
}
