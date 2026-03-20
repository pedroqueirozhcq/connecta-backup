import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { app } from "./config";

const VAPID_KEY =
  "BCgD1gNIC6fra3PJnweBf1Z4uu-diE6AJEBg7OXHeMp1BhoPaWBBR4nnlsoIXeba1MTiPaIl3eFw3fscoj9MeTs";

export async function getFcmToken() {
  const supported = await isSupported().catch(() => false);
  if (!supported) return { ok: false as const, reason: "not_supported" as const };

  const permission = await Notification.requestPermission();
  if (permission !== "granted")
    return { ok: false as const, reason: "permission_denied" as const };

  try {
    // Tenta obter o Service Worker registrado ou registra um novo
    let reg;
    if ('serviceWorker' in navigator) {
      reg = await navigator.serviceWorker.getRegistration('/firebase-messaging-sw.js');
      if (!reg) {
        reg = await navigator.serviceWorker.register("/firebase-messaging-sw.js", {
          scope: '/'
        });
      }
    }

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: reg,
    });

    if (!token) return { ok: false as const, reason: "no_token" as const };
    return { ok: true as const, token };
  } catch (e: any) {
    console.error("FCM Token Error:", e);
    return {
      ok: false as const,
      reason: "error" as const,
      error: String(e?.message || e),
    };
  }
}
