import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import api from "../api/client";

export type PushAlarmOpen = { alarmId?: string };

let registered = false;
let lastToken: string | null = null;
let lastPlatform: "android" | "ios" | null = null;

/**
 * True only when the native build includes push credentials and
 * `VITE_ENABLE_PUSH=true`. Without Firebase (Android) / APNs capability (iOS),
 * `PushNotifications.register()` can crash the process — JS cannot catch it.
 *
 * Release CI keeps push off by default until those files/secrets are present.
 */
function pushEnabled(): boolean {
  return String(import.meta.env.VITE_ENABLE_PUSH || "").trim() === "true";
}

function nativePushPlatform(): "android" | "ios" | null {
  if (!Capacitor.isNativePlatform()) return null;
  const p = Capacitor.getPlatform();
  if (p === "android" || p === "ios") return p;
  return null;
}

/**
 * Register FCM/APNs token for the signed-in user. No-op on web / when push disabled.
 */
export async function registerAlarmPush(opts?: {
  onOpenAlarm?: (info: PushAlarmOpen) => void;
}): Promise<void> {
  const platform = nativePushPlatform();
  if (!platform) return;
  if (!pushEnabled()) return;
  if (registered) return;

  try {
    const perm = await PushNotifications.requestPermissions();
    if (perm.receive !== "granted") return;

    await PushNotifications.register();
    registered = true;
    lastPlatform = platform;

    await PushNotifications.addListener("registration", (token) => {
      const value = String(token?.value || "").trim();
      if (value.length < 20) return;
      lastToken = value;
      void api
        .post("/push-tokens", { token: value, platform })
        .catch(() => undefined);
    });

    await PushNotifications.addListener("registrationError", () => {
      registered = false;
    });

    await PushNotifications.addListener(
      "pushNotificationActionPerformed",
      (event) => {
        const data = (event?.notification?.data || {}) as Record<
          string,
          unknown
        >;
        const alarmId = data.alarmId != null ? String(data.alarmId) : undefined;
        const open = data.open != null ? String(data.open) : undefined;
        if (open === "alarm" || alarmId) {
          opts?.onOpenAlarm?.({ alarmId });
        }
      }
    );
  } catch {
    registered = false;
  }
}

export async function unregisterAlarmPush(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (!pushEnabled()) return;
  const token = lastToken;
  const platform = lastPlatform || nativePushPlatform() || "android";
  lastToken = null;
  lastPlatform = null;
  registered = false;
  try {
    if (token) {
      await api
        .post("/push-tokens/remove", { token, platform })
        .catch(() => undefined);
    }
    const delivered = await PushNotifications.getDeliveredNotifications();
    if (delivered?.notifications?.length) {
      await PushNotifications.removeDeliveredNotifications(delivered);
    }
  } catch {
    /* ignore */
  }
}
