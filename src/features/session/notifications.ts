export function notificationsEnabled() {
  return 'Notification' in window && Notification.permission === 'granted'
}
export async function requestAlerts(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied'
  if (Notification.permission !== 'default') return Notification.permission
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

export function showNotice(tag: 'away' | 'attendance', body: string, onClick?: () => void) {
  if (!notificationsEnabled()) return
  try {
    const message = new Notification('뽀모고등학교', { body, tag: 'ppomogo-' + tag })
    message.onclick = () => {
      onClick?.()
      window.focus()
    }
    return () => {
      message.onclick = null
      message.close()
    }
  } catch {
    // Some browsers grant permission but do not support desktop notifications.
    // Attendance can still be answered in the classroom.
  }
}
