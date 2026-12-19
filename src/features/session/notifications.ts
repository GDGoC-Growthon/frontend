export function notificationsEnabled() {
  return 'Notification' in window && Notification.permission === 'granted'
}
export async function requestAlerts() {
  if (!('Notification' in window)) return false
  if (Notification.permission !== 'default') return notificationsEnabled()
  try {
    return (await Notification.requestPermission()) === 'granted'
  } catch {
    return false
  }
}
