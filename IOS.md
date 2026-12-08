# Autoconnecto Mobile — iOS

Capacitor iOS app (`in.autoconnecto.mobile`), same React UI as Android.

## What GitHub builds

Workflow: `.github/workflows/release-ios.yml` (macOS 14 runner).

| Mode | When | Output |
|------|------|--------|
| Compile check | Always (tag or **Actions → iOS IPA → Run workflow**) | Release build for **iOS Simulator** (no Apple secrets) |
| Device IPA | When signing secrets are set | Ad-hoc **`.ipa`** artifact for your registered iPhone |

## Secrets for your iPhone (Apple Developer)

1. Apple Developer account (paid) → register the iPhone **UDID**.
2. Create an **Ad Hoc** provisioning profile for bundle id `in.autoconnecto.mobile` that includes that UDID.
3. Export a signing **.p12** certificate + the **.mobileprovision**.
4. Add GitHub repo secrets on `autoconnecto/autoconnecto-mobile`:

| Secret | Value |
|--------|--------|
| `IOS_CERTIFICATE_BASE64` | `base64 -w0 cert.p12` (macOS: `base64 -i cert.p12`) |
| `IOS_CERTIFICATE_PASSWORD` | p12 password |
| `IOS_PROVISION_PROFILE_BASE64` | base64 of the `.mobileprovision` |
| `IOS_TEAM_ID` | 10-character Team ID |
| `IOS_PROVISION_PROFILE_NAME` | (optional) exact profile name |

5. Run **iOS IPA (GitHub macOS)** → download `autoconnecto-mobile.ipa` → install with Apple Configurator / Xcode Devices.

Push alarms on iOS need APNs + `VITE_ENABLE_PUSH=true` later (same gate as Android FCM). First ship is install + login + dashboards/alarms without push.

## Local Mac (optional)

```bash
npm ci
npm run cap:sync:ios
cd ios/App && pod install
open App.xcworkspace
```

## Bundle

- App ID: `in.autoconnecto.mobile`
- Display name: Autoconnecto
- Version: matches `package.json` (`2.0.0`)
