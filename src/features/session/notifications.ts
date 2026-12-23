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

type NoticeHandlers = { onClick?: () => void; onError?: () => void }
export function showNotice(
  tag: 'away' | 'attendance' | 'test',
  body: string,
  { onClick, onError }: NoticeHandlers = {},
) {
  if (!notificationsEnabled()) return
  const options = { body, tag: 'ppomogo-' + tag, requireInteraction: true, renotify: true }
  try {
    const message = new Notification('뽀모고등학교', options)
    message.onerror = () => onError?.()
    message.onclick = () => {
      onClick?.()
      window.focus()
    }
    return () => {
      message.onclick = null
      message.onerror = null
      message.close()
    }
  } catch {
    onError?.()
  }
}
