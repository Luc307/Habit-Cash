// Browsers deliver system notifications while the app is open. Native builds use remote push.
export async function enableRankedNotifications(): Promise<string | null> {
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') await Notification.requestPermission();
  return null;
}
export async function showRankedNotification(match: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const title = 'Opponents found', body = 'Your competitive round is ready. Open Competitive to get started.';
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.register('/notifications-sw.js');
    await navigator.serviceWorker.ready;
    await registration.showNotification(title, { body, tag: `ranked:${match}`, data: { url: '/competitive' } });
  } else {
    const notification = new Notification(title, { body, tag: `ranked:${match}` });
    notification.onclick = () => { window.focus(); window.location.assign('/competitive'); notification.close(); };
  }
}
export function listenRankedNotifications(_open: () => void): () => void { return () => {}; }
