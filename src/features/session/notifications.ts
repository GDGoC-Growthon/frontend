export function notificationsEnabled() {
  return 'Notification' in window && Notification.permission === 'granted'
}
export async function requestAlerts() {
  if (!('Notification' in window)) return false
  try {
    return (await Notification.requestPermission()) === 'granted'
  } catch {
    return false
  }
}
