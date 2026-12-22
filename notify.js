// Turning on notifications. iPhones only allow this inside the Home Screen app, and only right after a tap.
window.MommaNotify = (() => {
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const able = installed && MommaCloud.on && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let key = null;

  const bytes = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

  async function register() {
    key ??= await MommaCloud.pushKey();
    if (!key) throw new Error('Notifications are not set up yet');
    await navigator.serviceWorker.register('sw.js');
    const worker = await navigator.serviceWorker.ready;
    const sub = await worker.pushManager.getSubscription()
      ?? await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    await MommaCloud.saveDevice(sub.toJSON());
  }

  return {
    // Should this person be asked now? Also quietly renews this phone if they already said yes.
    async shouldAsk() {
      if (!able) return false;
      try {
        if (Notification.permission === 'granted') { await register(); return false; }
        if (Notification.permission === 'denied') return false;
        if (Date.now() < +(localStorage.getItem('momma-ask-again') ?? 0)) return false;
        key = await MommaCloud.pushKey();
        return !!key;
      } catch (err) { console.error(err); return false; }
    },
    later() { try { localStorage.setItem('momma-ask-again', Date.now() + 3 * 24 * 3600 * 1000); } catch {} },
    // Call straight from a tap. Resolves to true if notifications are on.
    async turnOn() {
      if (await Notification.requestPermission() !== 'granted') return false;
      await register();
      return true;
    },
    // The red dot on the icon: something to do, or something new to see.
    badge(on) { (on ? navigator.setAppBadge?.(1) : navigator.clearAppBadge?.())?.catch(() => {}); },
  };
})();
