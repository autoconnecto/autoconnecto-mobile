# Autoconnecto Mobile — iOS (App Store path)

**End-user install:** Apple **App Store** only.  
Public links on the website, web app, and docs go to [www.autoconnecto.in/mobile](https://www.autoconnecto.in/mobile/) — not a sideload IPA.

Android stays on the GitHub Releases APK (same hub page).

## Why not a download link like Android?

Apple does not allow distributing a public IPA from a website the way Android allows an APK. The simple “tap link → install on any iPhone” path **is** the App Store.

## What you do once (founder)

1. Apple Developer Program (paid).
2. App Store Connect → new app → bundle id `in.autoconnecto.mobile`.
3. Build/upload the binary (GitHub macOS workflow or Mac + Xcode / Transporter).
4. Submit for review.
5. When the listing is **Ready for Sale**, copy the public URL (`https://apps.apple.com/.../idNNNNNNNNNN`).
6. Paste that URL into:
   - `website/src/config/links.ts` → `MOBILE_IOS_APP_STORE_URL`
   - `frontend/src/config/platformLinks.ts` → `MOBILE_IOS_APP_STORE_URL`
7. Deploy website + frontend. The hub and login links then open the App Store directly.

Optional while waiting for review: TestFlight invites for pilots (still Apple’s tools — not a public site IPA).

## GitHub Actions

Workflow: `.github/workflows/release-ios.yml` (macOS runner).

- Always verifies the iOS project compiles (Simulator).
- With signing + App Store Connect API secrets, can archive for **App Store** upload (not a public sideload artifact).

See workflow comments for secret names. Prefer App Store Connect upload over ad-hoc UDID lists for the product path.

## Bundle

- App ID: `in.autoconnecto.mobile`
- Display name: Autoconnecto
- Version: `package.json` (`2.0.0`)
