# Bachelor Zone Billing V5.0 — GitHub, Vercel & Android APK/AAB Deployment Guide

## 1. Original Developer Photographs Placement (Part 24)
Place the two original developer portrait photographs at these exact paths before building production releases (no database/API changes needed):
1. **First Photograph (Md Rafiul Iadayen)** → `E:\bachelor-zone-billing\public\developers\developer-01-rafiul.jpg`
2. **Second Photograph (Md Nazmul Islam)** → `E:\bachelor-zone-billing\public\developers\developer-02-nazmul.jpg`

## 2. GitHub & Vercel Web + API Deployment
1. Create a private or public GitHub repository (e.g. `bachelor-zone-billing`) and push `main`:
   ```powershell
   cd E:\bachelor-zone-billing
   git add .
   git commit -m "feat: Bachelor Zone Billing v5.0 complete release"
   git remote add origin https://github.com/<your-username>/bachelor-zone-billing.git
   git push -u origin main
   ```
2. Import the GitHub repository into **Vercel**.
3. Configure **Vercel Environment Variables** (Production & Preview):
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://kwjnwscaskzsqyabwicz.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_I1z7_A5zwWMarBNHUOrqLQ_gjabREiW`
   - `SUPABASE_SECRET_KEY` = *(Your private Supabase Secret Key)*
   - `SUPABASE_JWKS_URL` = `https://kwjnwscaskzsqyabwicz.supabase.co/auth/v1/.well-known/jwks.json`
   - `CRON_SECRET` = *(Strong random 32+ character token for `/api/cron/monthly-reminders` & `/api/cron/retention-cleanup`)*
   - `NEXT_PUBLIC_APP_URL` = `https://<your-vercel-domain>.vercel.app`
4. Deploy on Vercel. Both scheduled cron jobs in `vercel.json` (`0 3 1 * *` monthly unpaid bill reminders and `0 20 * * *` 365-day retention cleanup) register automatically.

## 3. Android Debug APK, Release APK & Play Store AAB Build

### Option A — Automated GitHub Actions Pipeline (`.github/workflows/android-build.yml`)
Every push to `main` (or manual **Run workflow** dispatch in GitHub Actions) installs JDK 21 + Android SDK on Ubuntu, runs TypeScript + Vitest verification, syncs Capacitor Android with your Vercel `PRODUCTION_APP_URL`, and builds:
- **Debug APK**: `android/app/build/outputs/apk/debug/app-debug.apk`
- **Release APK**: `android/app/build/outputs/apk/release/*.apk`
- **Play Store Bundle (AAB)**: `android/app/build/outputs/bundle/release/app-release.aab`

Download the artifacts directly from the GitHub Actions run summary.

### Option B — Local Android Studio / Gradle Build
1. Install **Android Studio** (includes JDK 21 & Android SDK) and place `google-services.json` inside `android/app/google-services.json` for Firebase Cloud Messaging push notifications.
2. Sync Capacitor with your deployed Vercel URL:
   ```powershell
   $env:CAPACITOR_SERVER_URL="https://<your-vercel-domain>.vercel.app"
   npx cap sync android
   ```
3. Build Debug APK, Release APK, and AAB:
   ```powershell
   cd E:\bachelor-zone-billing\android
   .\gradlew.bat assembleDebug assembleRelease bundleRelease
   ```
4. **Installing the APK on an Android Phone**:
   - Transfer `app-debug.apk` or signed `app-release.apk` to your Android phone (or run `adb install app-debug.apk`).
   - Tap the `.apk` file in your File Manager, allow installation if prompted, and launch **Bachelor Zone Billing**.
