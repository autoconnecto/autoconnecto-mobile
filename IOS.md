# Autoconnecto Mobile — iOS (TestFlight → App Store)

**End-user install:** **TestFlight** now; **App Store** when Ready for Sale.  
Public links on the website, web app, and docs go to [www.autoconnecto.in/mobile](https://www.autoconnecto.in/mobile/) — not a sideload IPA.

Android stays on the GitHub Releases APK (same hub page).

## Why not a download link like Android?

Apple does not allow distributing a public IPA from a website the way Android allows an APK. Ad-hoc IPA builds are only for UDIDs you registered. The product path is TestFlight, then the App Store.

## What you do once (founder)

1. Apple Developer Program (paid).
2. App Store Connect → new app → bundle id `in.autoconnecto.mobile`.
3. Build/upload the binary (GitHub macOS workflow or Mac + Xcode / Transporter).
4. Enable **TestFlight** (optional **Public Link**).
5. Paste the TestFlight public URL into:
   - `website/src/config/links.ts` → `MOBILE_IOS_TESTFLIGHT_URL`
   - `frontend/src/config/platformLinks.ts` → `MOBILE_IOS_TESTFLIGHT_URL`
6. Until that URL is set, `/mobile` and login show **Request iPhone access** → mailto founder.
7. Submit for App Store review. When **Ready for Sale**, copy `https://apps.apple.com/.../idNNNNNNNNNN` into `MOBILE_IOS_APP_STORE_URL` (same two config files). Hub prefers App Store over TestFlight when that URL is set.
8. Deploy website + frontend.

## GitHub Actions

Workflow: `.github/workflows/release-ios.yml` (macOS runner).

- Always verifies the iOS project compiles (Simulator).
- With signing + App Store Connect API secrets, can archive for **App Store** upload (not a public sideload artifact).

See workflow comments for secret names. Prefer App Store Connect upload over ad-hoc UDID lists for the product path.

## Bundle

- App ID: `in.autoconnecto.mobile`
- Display name: Autoconnecto
- Version: `package.json` (`2.0.0`)
