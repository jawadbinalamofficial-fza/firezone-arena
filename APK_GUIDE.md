# APK Build গাইড (GitHub দিয়ে, নিজের PC-তে Android Studio লাগবে না)

## একবারের কাজ
1. github.com-এ অ্যাকাউন্ট খুলুন → New repository → নাম যেমন `firezone-arena` → **Public** → Create।
2. এই zip-এর ভেতরের সব ফাইল (www, admin, apk, .github, .gitignore ...) ওই repository-তে আপলোড করুন
   (Add file → Upload files; `.github` ফোল্ডার যেন বাদ না পড়ে। না হলে GitHub Desktop ব্যবহার করুন)।
3. **Keystore বানান** (আপনার PC-তে, Java লাগবে। অথবা কোনো বন্ধুর কাছে):
   `keytool -genkeypair -v -keystore my.jks -alias firezone -keyalg RSA -keysize 2048 -validity 10000`
   পাসওয়ার্ড দিন (key password আর store password একই দিন)। `my.jks` ফাইল ও পাসওয়ার্ড **নিরাপদ জায়গায় ব্যাকআপ রাখুন**। হারালে আর আপডেট দেওয়া যাবে না। এই ফাইল কখনো repository-তে আপলোড করবেন না।
4. Keystore-কে base64 করুন: Linux/Mac: `base64 -w0 my.jks` ; Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("my.jks"))`
5. GitHub repo → Settings → Secrets and variables → Actions → New repository secret, ৩টা বানান:
   - `KEYSTORE_BASE64` = ওপরের লম্বা লেখা
   - `KEYSTORE_PASSWORD` = পাসওয়ার্ড
   - `KEY_ALIAS` = `firezone`

## APK বানানো
- repo → Actions → Build APK → Run workflow। ৫-১০ মিনিট পরে নিচে Artifacts-এ `FireZoneArena-apk` পাবেন (zip, ভেতরে APK)।
- অথবা Releases থেকে tag দিন (যেমন `v1.0.0`)। তাহলে APK নিজে Release পেজে চলে যাবে, ওখান থেকে সরাসরি ডাউনলোড লিংক পাবেন।

## নতুন ভার্সন বের করা (আপডেট)
1. কোড বদলান, তারপর **দুই জায়গায় ভার্সন বাড়ান**: `apk/package.json`-এর `version` ও `www/js/app.js`-এর `APP_VERSION` (দুটো একই রাখুন, যেমন 1.0.1)।
2. Push করে নতুন tag (`v1.0.1`) দিন, APK Release-এ চলে যাবে।
3. Admin → Maintenance / Force Update: Minimum Version = `1.0.1`, Download লিংক = Release-এর APK লিংক, Force Update ON।
   পুরনো অ্যাপে UPDATE বাটন আসবে।
- Admin Panel থেকে বদলানো সব কিছু (নাম, লোগো, রং, লেখা, ম্যাচ...) APK ছাড়াই আপডেট হয়।

## আরও
- Package নাম: `apk/capacitor.config.json`-এর `appId` (এখন `com.firezonearena.app`)। প্রথম APK বিলির আগেই চূড়ান্ত করুন, পরে বদলালে নতুন অ্যাপ গণ্য হবে।
- Home-এ লোগো: repo-র `www/img/logo.png`-এর raw লিংক বা যেকোনো https ছবির লিংক Admin → APP NAME → App Logo-তে দিন।
- Firebase Console → Authentication → Settings → Authorized domains-এ `localhost` থাকতে হবে (ডিফল্টে থাকে)।
- ফোনে প্রথমবার ইনস্টলে "Unknown source" অনুমতি দিতে হবে।
