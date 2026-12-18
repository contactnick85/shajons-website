# Shajons Android app

Native Android (Kotlin, Jetpack Compose). One app, two sides:

* **Visitors / job seekers:** home, services, live job openings, apply with resume, inquiry form, call / WhatsApp / email.
* **Owner (John):** "Owner login" at the bottom of the Contact tab. Inbox (status, notes, call, WhatsApp, resume), add / hide / show / extend / delete job openings. Same password as `shajons.com/manage`.

Everything uses the live website backend (`shajons.com`), so the app, the website and the dashboard always show the same data. Forms go to the same inbox and email as the website forms.

## Build the APK (no Android Studio needed)
GitHub builds it: **Actions → Build Android app → latest run → Artifacts → shajons-debug-apk**. Download, unzip, and install the `.apk` on the phone (allow "install unknown apps").

Or in Android Studio: open this folder, press Run.

## Push notifications (optional, one-time setup)
1. https://console.firebase.google.com → Add project → add an Android app with package name `com.shajons.app` → download `google-services.json` and put it in `app/` (for GitHub builds, store its text as the repository secret `GOOGLE_SERVICES_JSON`).
2. Firebase → Project settings → Service accounts → Generate new private key. Paste the whole JSON as the Netlify environment variable `FIREBASE_SERVICE_ACCOUNT`, then redeploy the site.
3. Rebuild the app. John signs in once under Owner login and his phone is registered: he gets an alert for every new application / inquiry, and everyone gets an alert for each new job opening.

Without these steps the app works fully, just without notifications.

## Play Store release
Create a keystore, put its details in `keystore.properties` (storeFile, storePassword, keyAlias, keyPassword), run `./gradlew bundleRelease`, upload `app/build/outputs/bundle/release/app-release.aab`.
Keep the keystore file safe: it is needed for every future update.
