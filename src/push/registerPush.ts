import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import api from "../api/client";

export type PushAlarmOpen = { alarmId?: string };

export type PushRegistrationStatus = {
  platform: "android" | "ios" | null;
  enabled: boolean;
  permission: "unknown" | "granted" | "denied" | "prompt";
  registered: boolean;
  tokenPresent: boolean;
  lastUploadOk: boolean | null;
  lastError: string | null;
};

const TOKEN_STORAGE_KEY = "ac_push_token_v1";
const PLATFORM_STORAGE_KEY = "ac_push_platform_v1";

let registered = false;
let listenersAttached = false;
let lastToken: string | null = null;
let lastPlatform: "android" | "ios" | null = null;
let lastUploadOk: boolean | null = null;
let lastError: string | null = null;
let permissionState: PushRegistrationStatus["permission"] = "unknown";
let openAlarmHandler: ((info: PushAlarmOpen) => void) | null = null;
let uploadInFlight: Promise<void> | null = null;

/**
 * Push is available when `VITE_ENABLE_PUSH=true` on a native Android/iOS build.
 * Release Android APKs that ship Firebase credentials enable this flag.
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

function readPersistedToken(): { token: string; platform: "android" | "ios" } | null {
  try {
    const token = String(localStorage.getItem(TOKEN_STORAGE_KEY) || "").trim();
    const platform = String(
      localStorage.getItem(PLATFORM_STORAGE_KEY) || ""
    ).trim();
    if (token.length < 20) return null;
    if (platform !== "android" && platform !== "ios") return null;
    return { token, platform };
  } catch {
    return null;
  }
}

function persistToken(token: string, platform: "android" | "ios"): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.setItem(PLATFORM_STORAGE_KEY, platform);
  } catch {
    /* ignore quota */
  }
}

function clearPersistedToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(PLATFORM_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function uploadTokenWithRetry(
  token: string,
  platform: "android" | "ios",
  attempts = 3
): Promise<void> {
  if (uploadInFlight) return uploadInFlight;
  uploadInFlight = (async () => {
    for (let i = 0; i < attempts; i++) {
      try {
        await api.post("/push-tokens", { token, platform });
        lastUploadOk = true;
        lastError = null;
        persistToken(token, platform);
        return;
      } catch (err) {
        lastUploadOk = false;
        lastError =
          err instanceof Error
            ? err.message.slice(0, 160)
            : "Token upload failed";
        if (i < attempts - 1) await sleep(400 * Math.pow(2, i));
      }
    }
    persistToken(token, platform);
  })().finally(() => {
    uploadInFlight = null;
  });
  return uploadInFlight;
}

async function ensureListeners(): Promise<void> {
  if (listenersAttached) return;
  listenersAttached = true;

  await PushNotifications.addListener("registration", (token) => {
    const value = String(token?.value || "").trim();
    if (value.length < 20) return;
    lastToken = value;
    const platform = lastPlatform || nativePushPlatform();
    if (!platform) return;
    lastPlatform = platform;
    void uploadTokenWithRetry(value, platform);
  });

  await PushNotifications.addListener("registrationError", (ev) => {
    registered = false;
    lastUploadOk = false;
    lastError = String(
      (ev as { error?: string })?.error || "Push registration failed"
    ).slice(0, 160);
  });

  await PushNotifications.addListener(
    "pushNotificationActionPerformed",
    (event) => {
      const data = (event?.notification?.data || {}) as Record<string, unknown>;
      const alarmId = data.alarmId != null ? String(data.alarmId) : undefined;
      const open = data.open != null ? String(data.open) : undefined;
      if (open === "alarm" || alarmId) {
        openAlarmHandler?.({ alarmId });
      }
    }
  );
}

export function getPushRegistrationStatus(): PushRegistrationStatus {
  const platform = lastPlatform || nativePushPlatform();
  const persisted = readPersistedToken();
  return {
    platform,
    enabled: pushEnabled(),
    permission: permissionState,
    registered,
    tokenPresent: Boolean(lastToken || persisted?.token),
    lastUploadOk,
    lastError,
  };
}

/**
 * Register FCM/APNs token for the signed-in user. No-op on web / when push disabled.
 * Listeners are attached before `register()` so the first token is not missed.
 */
export async function registerAlarmPush(opts?: {
  onOpenAlarm?: (info: PushAlarmOpen) => void;
}): Promise<PushRegistrationStatus> {
  if (opts?.onOpenAlarm) openAlarmHandler = opts.onOpenAlarm;

  const platform = nativePushPlatform();
  if (!platform || !pushEnabled()) {
    return getPushRegistrationStatus();
  }

  lastPlatform = platform;
  const persisted = readPersistedToken();
  if (persisted?.token) {
    lastToken = persisted.token;
    void uploadTokenWithRetry(persisted.token, persisted.platform);
  }

  try {
    await ensureListeners();

    const perm = await PushNotifications.requestPermissions();
    permissionState =
      perm.receive === "granted"
        ? "granted"
        : perm.receive === "denied"
          ? "denied"
          : "prompt";
    if (perm.receive !== "granted") {
      lastError = "Notification permission not granted";
      return getPushRegistrationStatus();
    }

    if (!registered) {
      await PushNotifications.register();
      registered = true;
    }
  } catch (err) {
    registered = false;
    lastUploadOk = false;
    lastError =
      err instanceof Error ? err.message.slice(0, 160) : "Push register failed";
  }
  return getPushRegistrationStatus();
}

/**
 * Remove this phone's token from the server. Uses persisted token when memory
 * was cleared (process restart / missed registration callback).
 * Throws when a token existed but the server remove failed.
 */
export async function unregisterAlarmPush(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (!pushEnabled()) return;

  const persisted = readPersistedToken();
  const token = lastToken || persisted?.token || null;
  const platform =
    lastPlatform || persisted?.platform || nativePushPlatform() || "android";

  let removeError: Error | null = null;
  try {
    if (token) {
      try {
        await api.post("/push-tokens/remove", { token, platform });
        clearPersistedToken();
      } catch (err) {
        removeError =
          err instanceof Error
            ? err
            : new Error("Failed to remove push token");
        lastError = removeError.message.slice(0, 160);
      }
    }
    const delivered = await PushNotifications.getDeliveredNotifications();
    if (delivered?.notifications?.length) {
      await PushNotifications.removeDeliveredNotifications(delivered);
    }
  } catch (err) {
    if (!removeError) {
      removeError =
        err instanceof Error ? err : new Error("Push unregister failed");
      lastError = removeError.message.slice(0, 160);
    }
  } finally {
    lastToken = null;
    lastPlatform = null;
    registered = false;
    lastUploadOk = null;
  }

  if (removeError && token) {
    throw removeError;
  }
}
