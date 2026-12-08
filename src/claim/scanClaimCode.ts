import { Capacitor } from "@capacitor/core";
import {
  BarcodeFormat,
  BarcodeScanner,
} from "@capacitor-mlkit/barcode-scanning";

/** Pull a claim code out of raw QR text (plain code or URL with code=). */
export function extractClaimCode(raw: string): string {
  const text = String(raw || "").trim();
  if (!text) return "";

  try {
    const url = new URL(text);
    const fromQuery =
      url.searchParams.get("code") ||
      url.searchParams.get("claim") ||
      url.searchParams.get("claimCode");
    if (fromQuery) return fromQuery.trim();
    const pathTail = url.pathname.split("/").filter(Boolean).pop();
    if (pathTail && /^acc[_-]/i.test(pathTail)) return pathTail.trim();
  } catch {
    // not a URL — treat as plain code
  }

  return text;
}

async function scanWithGoogleUi(): Promise<string> {
  const { available } =
    await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
  if (!available) {
    await BarcodeScanner.installGoogleBarcodeScannerModule();
    throw new Error(
      "Google barcode module is installing. Wait a moment, then Scan QR again."
    );
  }

  const { barcodes } = await BarcodeScanner.scan({
    formats: [BarcodeFormat.QrCode],
  });
  const raw = String(barcodes?.[0]?.rawValue || "").trim();
  const code = extractClaimCode(raw);
  if (!code) throw new Error("No claim code found in that QR");
  return code;
}

async function scanWithCamera(): Promise<string> {
  const { camera } = await BarcodeScanner.requestPermissions();
  if (camera !== "granted" && camera !== "limited") {
    throw new Error("Camera permission is required to scan claim codes");
  }

  document.body.classList.add("barcode-scanner-active");
  try {
    return await new Promise<string>(async (resolve, reject) => {
      let settled = false;
      const finish = async (fn: () => void) => {
        if (settled) return;
        settled = true;
        try {
          await BarcodeScanner.stopScan();
        } catch {
          // ignore
        }
        try {
          await BarcodeScanner.removeAllListeners();
        } catch {
          // ignore
        }
        fn();
      };

      try {
        await BarcodeScanner.addListener("barcodesScanned", (event) => {
          const raw = String(event?.barcodes?.[0]?.rawValue || "").trim();
          const extracted = extractClaimCode(raw);
          if (!extracted) return;
          void finish(() => resolve(extracted));
        });
        await BarcodeScanner.addListener("scanError", (event) => {
          void finish(() =>
            reject(new Error(event?.message || "QR scan failed"))
          );
        });
        await BarcodeScanner.startScan({
          formats: [BarcodeFormat.QrCode],
        });
      } catch (e) {
        void finish(() => reject(e));
      }
    });
  } finally {
    document.body.classList.remove("barcode-scanner-active");
  }
}

/**
 * Open the native QR scanner and return one claim code.
 * Web/dev has no camera path — paste the code instead.
 */
export async function scanClaimCode(): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error(
      "QR scan needs the Autoconnecto mobile app — paste the code here for now."
    );
  }

  // Google Play barcode UI is Android-only; iOS uses the in-app camera path.
  if (Capacitor.getPlatform() === "android") {
    try {
      return await scanWithGoogleUi();
    } catch (err: any) {
      const msg = String(err?.message || err || "");
      if (/installing|module is installing/i.test(msg)) throw err;
      if (/cancel|dismiss|abort/i.test(msg)) throw err;
      // Fall back to in-app camera when Google UI is unavailable.
    }
  }

  return scanWithCamera();
}
