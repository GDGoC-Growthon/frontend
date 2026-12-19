import { useLayoutEffect, type ReactNode } from 'react'

export function Stage({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    function resize() {
      const scale = Math.min(innerWidth / 1920, innerHeight / 1080)
      document.documentElement.style.setProperty('--scale', String(scale))
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  return <main className="stage bg-paper">{children}</main>
}
