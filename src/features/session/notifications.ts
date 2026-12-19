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
