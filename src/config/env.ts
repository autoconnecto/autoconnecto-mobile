export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "https://api.autoconnecto.in";

export const WS_BASE_URL =
  import.meta.env.VITE_WS_BASE_URL || "https://api.autoconnecto.in";

/** Always local JWT on E2E; Cognito/Amplify removed. */
export const AUTH_MODE =
  import.meta.env.VITE_AUTH_MODE || "local";

export const APP_ENV = import.meta.env.VITE_APP_ENV || "production";

/** Injected from package.json via vite.config.ts `define` — do not hard-code. */
declare const __APP_VERSION__: string;
export const APP_VERSION =
  typeof __APP_VERSION__ === "string" && __APP_VERSION__
    ? __APP_VERSION__
    : "0.0.0";

export const LAST_DEVICE_KEY = "autoconnecto.mobile.lastDeviceId";
