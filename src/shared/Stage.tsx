import { useLayoutEffect, type ReactNode } from 'react'

export function Stage({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    function resize() {
      const scale = Math.min(innerWidth / 1920, innerHeight / 1080)
      document.documentElement.style.setProperty('--scale', String(scale))
    }
    function preventDefault(event: Event) {
      event.preventDefault()
    }
    resize()
    window.addEventListener('resize', resize)
    document.addEventListener('contextmenu', preventDefault)
    document.addEventListener('dragstart', preventDefault)
    return () => {
      window.removeEventListener('resize', resize)
      document.removeEventListener('contextmenu', preventDefault)
      document.removeEventListener('dragstart', preventDefault)
    }
  }, [])
  return <main className="stage bg-paper">{children}</main>
}
