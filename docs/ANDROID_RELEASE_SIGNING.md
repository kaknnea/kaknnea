# Android Release Signing

All seven KAKNNEA Android apps (`com.kaknnea.meanleap.*`) share one release keystore.
It lives **outside version control** — never commit the keystore or `key.properties`.

## Why this matters

`android/app/build.gradle.kts` in every app refuses to build a release artifact unless the
keystore is configured:

```
Release signing requires android/key.properties (keyAlias, keyPassword, storeFile,
storePassword). Refusing to build a release artifact signed with the debug key.
For local development only, re-run with -PallowDebugSigning=true.
```

Before this guard existed the build **silently fell back to the debug key** and still exited
`0`. Such an APK:

- is rejected by the Play Console (wrong signing certificate)
- cannot install over a correctly-signed build —
  `INSTALL_FAILED_UPDATE_INCOMPATIBLE`, forcing an uninstall and **loss of on-device data
  (pending shifts, held tickets)**

The debug fallback is still used for `flutter run --release` on a fresh checkout, but any
`assembleRelease` / `bundleRelease` now aborts instead.

## The seven apps

| App | Application ID | Path |
|---|---|---|
| POS | `com.kaknnea.meanleap.pos` | `frontend-flutter-pos` |
| Mobile | `com.kaknnea.meanleap.mobile` | `frontend_flutter_mobile` |
| Waiter | `com.kaknnea.meanleap.waiter` | `frontend_flutter_waiter_order` |
| Kitchen | `com.kaknnea.meanleap.kitchen` | `frontend_flutter_displayscreen_kitchen` |
| QR Menu | `com.kaknnea.meanleap.qrmenu` | `frontend_flutter_qr_menu` |
| Scanner | `com.kaknnea.meanleap.scanner` | `frontend_flutter_barcode_scanner` |
| Customer Screen | `com.kaknnea.meanleap.customerscreen` | `frontend_flutter_customer_screen` |

## One-time setup

1. Obtain the shared release keystore from the team's secure store
   (suggested location: `MenaLeabTest/release-keystore/` — already gitignored).

2. Create `key.properties` **inside each app's `android/` directory**:

   ```properties
   storePassword=<keystore password>
   keyPassword=<key password>
   keyAlias=<key alias>
   storeFile=<absolute or ../-relative path to the .jks>
   ```

   `storeFile` is resolved relative to the `android/` directory. A path like
   `../../release-keystore/kaknnea-release.jks` from `frontend-flutter-pos/android/`
   reaches `MenaLeabTest/release-keystore/`.

3. `key.properties` is already ignored per-app by
   `MenaLeabTest/<app>/android/.gitignore`, so it will not be committed.

## Building a release

```bash
cd MenaLeabTest/<app>
flutter build appbundle --release          # recommended for Play
flutter build apk --release                # for direct distribution
```

Both fail fast with the message above if step 2 is missing.

### Local development without the keystore

```bash
flutter build apk --release -PallowDebugSigning=true
```

This prints a warning and produces a **debug-signed** APK. It must never be published or
distributed.

## Verify signer before shipping

Never trust that the build did the right thing — check the certificate:

```bash
# APK
apksigner verify --print-certs build/app/outputs/flutter-apk/app-release.apk

# AAB
jarsigner -verify -verbose -certs build/app/outputs/bundle/release/app-release.aab
```

The printed fingerprint must match the team's release certificate. A debug certificate
(`CN=Android Debug`) means `-PallowDebugSigning` leaked into a real build.

## CI

The repository's GitHub Actions workflows (`ci.yml`, `deploy-prod.yml`, `deploy-qrmenu.yml`)
build backend and web artifacts only — **no Android release is built in CI today**, so this
guard does not affect the pipeline.

If an Android release job is added later, provision `key.properties` and the keystore from
repository secrets (base64-encoded) before the build step, and fail the job if the secret is
absent rather than relying on the Gradle guard alone.

## Security notes

- The keystore and `key.properties` have never been committed (verified across all branches
  and full history).
- If the keystore is ever exposed, every app must be re-signed with a new key, which requires
  a new Play listing — rotation is not transparent to users. Treat the keystore as
  production-critical.
