# TOUR HUB BD — Player App (ধাপে ধাপে সেটআপ)

## ফোল্ডারের গঠন

```
tourhubbd/
├── www/
│   ├── index.html          (Login + Register + Dashboard, এক পেজে)
│   ├── css/style.css
│   └── js/
│       ├── firebase-config.js
│       └── app.js
├── admin/                   (Admin Panel: আলাদা সাইট হিসেবে হোস্ট করতে হবে)
│   ├── index.html
│   ├── css/admin.css
│   └── js/ (admin.js, firebase-config.js)
├── firestore.rules          (Firebase-এ পেস্ট করতে হবে)
├── capacitor.config.json
└── package.json
```

## ধাপ ১: কম্পিউটারে ব্রাউজারে টেস্ট (APK বানানোর আগে)

`www` ফোল্ডারে VS Code-এর "Live Server" দিয়ে বা টার্মিনালে চালান:

```
cd tourhubbd/www
npx serve .
```

ব্রাউজারে খুললে Login পেজ আসবে। (ফাইল ডাবল ক্লিক করে খুললে কাজ করবে না, কারণ `type="module"` লাগে।)

## ধাপ ২: Firebase-এ Rules বসানো

1. Firebase Console → Firestore Database → **Rules** ট্যাব।
2. পুরোনো লেখা মুছে `firestore.rules` ফাইলের সব লেখা পেস্ট করুন।
3. **Publish** চাপুন।

## ধাপ ৩: নিজেকে Admin বানানো (Admin Panel বানানোর আগে)

1. অ্যাপে একটা অ্যাকাউন্ট Register করুন।
2. Firebase Console → Authentication → Users থেকে ওই ইউজারের **User UID** কপি করুন।
3. Firestore Database → **Start collection** → Collection ID: `admins`।
4. Document ID হিসেবে ওই UID বসান। একটা ফিল্ড দিন: `role` (string) = `owner`। Save। (role না থাকলেও Owner ধরা হয়)

## ধাপ ৪: Admin Panel চালু করা (এখন সবকিছু Panel থেকেই হয়)

টুর্নামেন্ট, রিকোয়েস্ট, ক্রেডিট, Settings: কিছুই আর হাতে Firestore-এ করতে হয় না।

1. **Rules Publish:** `firestore.rules`-এর পুরো লেখা Firebase Console → Firestore → Rules-এ পেস্ট করে **Publish**।
2. **Owner বানান** (ধাপ ৩)।
3. **হোস্ট:** https://app.netlify.com/drop এ `admin` ফোল্ডার ও `www` ফোল্ডার আলাদা সাইট হিসেবে আপলোড করুন (আগের সাইটে নতুন ডিপ্লয় করলে লিংক একই থাকে)।
4. **Authorized domain:** Firebase → Authentication → Settings → Authorized domains-এ Admin সাইটের নাম (`https://` ছাড়া) যোগ করুন।
5. Admin ইমেইল-পাসওয়ার্ডে লগইন করুন। Panel মোবাইল সাইজের (৪৩০px) একটা কলামে দেখায়।

## ধাপ ৫: Panel-এর মেনু (বক্স)

লগইনের পর Home-এ বক্স মেনু আসে: REQUESTS, TOURNAMENTS, PLAYERS, MODERATORS, SETTINGS, LOGS। বক্সে চাপলে সেই অংশ খোলে; ওপরের **← MENU** বাটনে ফেরা যায়। SETTINGS-এর ভেতরেও প্রতিটা অংশ আলাদা বক্স (APP NAME, PUBLIC LINKS, MAINTENANCE MODE ইত্যাদি)।

- **বক্সের জায়গা বদলানো:** বক্সের নিচের **⇅ ARRANGE** চাপুন। তখন প্রতিটা বক্সে ◀ ▶ বাটন আসে (বা টেনে ছেড়ে দিন)। শেষে **✓ DONE**। সাজানো ক্রম ওই ডিভাইসের ব্রাউজারে মনে থাকে (অন্য ফোনে আলাদা)।
- **APP NAME:** SETTINGS → APP NAME-এ নাম বদলালে Admin Panel-এর Login পেজ, হেডার ও ব্রাউজার ট্যাবে সেই নাম দেখায় (`settings/public.appName`)। ফাঁকা রাখলে TOUR HUB BD।
- **স্থায়ীভাবে মোছা (শুধু Owner):** PLAYERS → HIDDEN ফিল্টারে **DELETE FOREVER** (একজন) বা **DELETE ALL HIDDEN** (সবাই)। এতে প্লেয়ার, তার সব রিকোয়েস্ট, Join, Adjustment ও Username মুছে যায় (Join মুছলে টুর্নামেন্টের joinedCount কমে)। REQUESTS → HIDDEN ফিল্টারেও একইভাবে রিকোয়েস্ট মোছা যায়; তখন Approve হওয়া Transaction ID-ও মুক্ত হয়। এই কাজ ফেরানো যায় না। প্লেয়ার মোছার আগে Console থেকে তার Authentication লগইন মুছে নিন। এর জন্য Rules আবার Publish করতে হবে।

## Panel-এর ফিচার


- **REQUESTS:** ADD POINT ও WITHDRAW আলাদা অংশ; PENDING/APPROVED/REJECTED/ALL/HIDDEN ফিল্টার। Approve করলে ব্যালেন্স বদলায়, Pending লক খোলে, Transaction ID `usedTransactions`-এ জমা হয়। আগে Approve হওয়া ID আবার Approve করা যায় না (Reject চলে)। ✅ টিক দিয়ে Admin-এর তালিকা থেকে লুকানো (`hiddenByAdmin`) বা প্লেয়ারের হিস্ট্রি থেকে লুকানো (`hiddenFromPlayer`) যায়। Pending লুকানো যায় না।
- **TOURNAMENTS:** তৈরি, এডিট, DUPLICATE (Room ID ও তারিখ-সময় কপি হয় না), Room ID প্রকাশ, Join দেখা/বাতিল ও রিফান্ড। Type: SOLO, DUO, 1 VS 1 থেকে 6 VS 6, বা CUSTOM (N VS N, N = ১ থেকে ১০)। Team Name সুইচ (ডিফল্ট OFF)। Position Rewards। নতুন Game Mode "+ ADD MODE" থেকে।
- **PLAYERS:** খোঁজা, BAN/UNBAN (কারণসহ), REMOVE/RESTORE PLAYER, TRANSACTIONS, ADJUST POINTS ("প্লেয়ারকে দেখান" টিক ডিফল্ট বন্ধ), ADJUSTMENT HISTORY।
- **SETTINGS:** Public লিংক, MAINTENANCE, APP VERSION/FORCE UPDATE, Home নোটিশ ও Rules, GAME MODES (নাম, ছবি, রঙ, দেখানো/লুকানো), COMMUNITY LINKS, POPUP, PAYMENT, APP TEXT (অ্যাপের লেখা বদলানো)।
- **LOGS:** কে কী করেছে।
- **MODERATORS (শুধু Owner):** Moderator যোগ/অনুমতি বদল/সরানো।

## ধাপ ৬: Moderator যোগ করার নিয়ম

1. Firebase Console → Authentication → **Add user** (ইমেইল + পাসওয়ার্ড)।
2. ওই ইউজারের **User UID** কপি করুন।
3. Admin Panel → MODERATORS → নতুন → UID পেস্ট, নাম, অনুমতি টিক (requests, tournaments, players, balance, settings, appText, logs)।
4. Moderator Admin Panel-এ লগইন করলে শুধু অনুমতি পাওয়া ট্যাব দেখবে।

> সতর্কতা: `tournaments` বা `balance` অনুমতিওয়ালা Moderator কারিগরি দিক থেকে ব্যালেন্স বদলাতে পারে। তাই বিশ্বস্ত লোককেই দিন।

## ধাপ ৭ক: REMOVE PLAYER-এর সঠিক ক্রম

1. আগে Firebase Console → Authentication থেকে ওই ইউজার মুছুন।
2. Panel-এ PLAYERS → ওই প্লেয়ার → REMOVE PLAYER (✅ টিক)। এতে সে তালিকা থেকে লুকায় ও Username মুক্ত হয়।
3. ভুল হলে RESTORE করা যায়। স্থায়ী ডিলিট নেই।

## ডাটাবেজের নতুন ফিল্ড ও কালেকশন (জানার জন্য)

- `settings/public`: `supportUrl`, ভিডিও লিংক, `maintenance`, `maintenanceText`, `forceUpdate`, `minVersion`, `updateUrl`, `updateText`, `uiTextPublic`।
- `settings/app`: `gameModes`, `communityLinks`, `popup`, `uiText`, Notice, Rules, Payment ইত্যাদি।
- `tournaments`: `rewards`, `teamName` (true/false)।
- `joins`: `teamName` (শুধু সুইচ ON থাকলে)।
- `users`: `banned`, `banReason`, `bannedAt`, `hidden`, `hiddenAt`, `lastReq`।
- `walletRequests`: `reviewedBy`, `hiddenByAdmin`, `hiddenFromPlayer`।
- নতুন কালেকশন: `usedTransactions`, `pointAdjustments`; `admins` এখন `role` ও `perms` রাখে।

## অন্যান্য নোট

- Countdown বাংলাদেশ সময় (+06:00) ধরে চলে।
- অ্যাপের ভার্সন `www/js/app.js`-এর `APP_VERSION` (এখন 1.0.0)। Force Update শুধু সেই APK-তে কাজ করবে যাতে এই কোড আছে।
- **Rules টেস্ট চেকলিস্ট** (Publish-এর পর হাতে দেখুন): Ban করা প্লেয়ার Join পারে না; Maintenance চালু থাকলে Join ও Wallet রিকোয়েস্ট বন্ধ; ব্যবহৃত Transaction ID দিয়ে রিকোয়েস্ট হয় না; Moderator অনুমতি ছাড়া ট্যাব খোলে না; 5 VS 5-এ ঠিক ৫টা IGN লাগে।

## ধাপ ৭: APK বানানো

আগে Node.js (LTS), Android Studio ও JDK ইনস্টল থাকতে হবে।

```
cd tourhubbd
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```

Android Studio খুললে:
1. `android/app/src/main/AndroidManifest.xml` এ `<activity ...>` ট্যাগে `android:screenOrientation="portrait"` যোগ করুন।
2. `<uses-permission android:name="android.permission.INTERNET" />` আছে কিনা দেখুন (সাধারণত থাকে)।
3. মেনু: **Build → Build Bundle(s) / APK(s) → Build APK(s)**।
4. কাজ শেষে নিচে "locate" চাপলে `app-debug.apk` পাবেন। ফোনে পাঠিয়ে ইনস্টল করুন।

`www` এর কোড বদলালে আবার `npx cap sync android` চালিয়ে APK নতুন করে বানাতে হবে।

আইকন ও Splash Screen পরের ধাপে করা হবে।

---

## নতুন আপডেট (Final Submit — ডিসেম্বর ২০২৬)

**Player App**
- App Name: Admin → SETTINGS → APP NAME থেকে বদলালে Login, Register, Home হেডার ও ব্রাউজার ট্যাবে নাম বদলায়।
- Login/Register-এর ওপরের আইকন এখন Profile-এর person আইকন।
- 🌐 ভাষা বাটন (থিম বাটনের পাশে): English ↔ বাংলা। পুরো Player App বদলায়।
- নিচের Navigation-এ রঙিন আইকন; পুরো অ্যাপ রঙিন (bKash=Pink, Nagad=Orange, Rocket=Violet, Upay=Yellow)।
- Profile Photo: PROFILE-এ CHANGE PHOTO → ফাইল/গ্যালারি থেকে ছবি (ছোট করে Firestore-এ থাকে)।
- NOTIFICATIONS (Profile-এ, না-দেখা সংখ্যাসহ): Admin-এর মেসেজ, Room ID/Password (COPY সহ), Add Point/Withdraw সিদ্ধান্ত (Admin টিক দিলে)। Reply শুধু Admin অনুমতি দিলে।
- Refer & Earn (Settings-এ ON থাকলে): Share বাটন, COPY USERNAME, DOWNLOAD APP; Register-এর শেষে Referral Code ঘর (`?ref=` লিংক থেকে অটো)।
- Privacy Policy / Terms লিংক (Admin দিলে তবেই দেখায়)।
- Tournament: Slot progress bar, শুরুর সময় হলে অটো LIVE ও Join বন্ধ (JOINING CLOSED)।
- LEADERBOARD (Admin ON করলে): TOP PLAYERS (ID কার্ড, Like একবারই) ও WINNERS।
- Maintenance চালু থাকলেও Admin/Moderator অ্যাপ দেখতে পারে (ওপরে কমলা বার)।

**Admin Panel**
- TOURNAMENTS: Game Mode বক্স (ছবি, নাম, "N Tournaments"); নতুন Mode নিজে থেকে আসে; + NEW চাপলে সেই Mode আগে থেকে বাছা থাকে।
- LOGS: Request/Player/Tournament/Settings/Moderator/Other বক্স। শুধু Owner: HIDE, SHOW HIDDEN, RESTORE, DELETE FOREVER, DELETE ALL HIDDEN (মুছলে কোনো সারাংশ Log থাকে না)।
- REFER: কে কাকে Refer করেছে, নতুন প্লেয়ারের Add Point রিকোয়েস্ট (সর্বশেষ ১০০ জন), BONUS DONE টিক। বোনাস আপনি PLAYERS → ADJUST POINTS দিয়ে হাতে দেবেন।
- MESSAGES: সবাইকে বা বাছাই করা প্লেয়ারকে মেসেজ; Reply Allow; Reply thread; নতুন Reply-এর ব্যাজ; মেসেজ মোছা। নতুন Moderator অনুমতি: `messages`।
- Request Approve/Reject মডালে "প্লেয়ারকে মেসেজ দেখান" টিক (ডিফল্ট বন্ধ)।
- Room ID PUBLISH-এ "Join করা প্লেয়ারদের Inbox-এ পাঠান" টিক (ডিফল্ট চালু)।
- প্লেয়ার মডালে ছবি দেখা/বদলানো/সরানো।
- LEADERBOARD ON/OFF, TOP PLAYERS ও WINNERS (ADD NEW FIELD সহ)।
- SETTINGS-এ নতুন: REFER & EARN; PUBLIC LINKS-এ Privacy/Terms।
- 🌐 ভাষা বাটন Admin-এও (Login ও হেডারে)। **সীমা:** Admin-এর ভাষা বদল "যতটা সম্ভব" — পরিচিত বাটন/লেবেল বদলায়, কিছু লম্বা হিন্ট ও ডাইনামিক লেখা আগের ভাষাতেই থাকতে পারে।

**সীমাবদ্ধতা (সৎভাবে)**
- Firestore Rules আসল Firebase-এ টেস্ট করা যায়নি (কোড-লেভেলে যাচাই); Publish করে আসল ডেটায় একবার দেখে নিন।
- Hidden Log Moderator UI-তে দেখে না, কিন্তু Rules-এ `logs` অনুমতিওয়ালা পড়তে পারে (প্রযুক্তিগত সীমা)।
- ফোনে Push Notification নয়, অ্যাপের ভেতরের Inbox (Push-এর জন্য পরে Blaze প্ল্যান লাগবে)।
- ছবি Firestore-এ ছোট করে রাখা হয় (Storage ছাড়া)।

**আপডেট করার ধাপ:** (১) Firebase Console → Firestore → Rules-এ নতুন `firestore.rules` Paste করে Publish। (২) `www` ও `admin` ফোল্ডার আবার Netlify-তে আপলোড। (৩) `admins/{আপনার uid}` ডকুমেন্ট আছে কিনা দেখুন।

---

## আপডেট ২০২৬-১২-০৯/১০ (৫টি নতুন পরিবর্তন)

1. **LOGS বাল্ক:** Category-র ভেতরে প্রতিটি Log-এ SELECT টিক, SELECT ALL, HIDE SELECTED / RESTORE SELECTED, DELETE FOREVER (বাছাইগুলো)। আগের একটা-একটা HIDE/DELETE ও DELETE ALL HIDDEN আছে। (শুধু Owner)
2. **Transaction ID যাচাই:** Pending Add Point কার্ডে Transaction ID-র নিচে বক্স + PASTE বাটন। মিললে ✅ MATCH, শুধু বড়/ছোট হাতের তফাত হলে ⚠, না মিললে ❌ NOT MATCH।
3. **APP COLORS (Settings → APP COLORS):** Dark/Light থিমের ৩টি রং, একরঙা (flat) মোড, bKash/Nagad/Rocket/Upay রং, Preset (Neon, Ocean, Fire, Forest, Royal, সাদা-কালো), লাইভ প্রিভিউ, SAVE, RESET। Player App-এ সাথে সাথে বদলায়।
4. **মেসেজ মোছা/সময়সীমা:** Admin মেসেজ পাঠানোর সময় Auto-remove (কখনো না/১/৩/৭/৩০ দিন)। Player প্রতিটি মেসেজে ✕ বা CLEAR ALL করতে পারে (শুধু নিজের Inbox থেকে সরে)। Admin: সিলেক্ট করে মোছা + 🧹 DELETE OLD MESSAGES (মেয়াদ-শেষ/১/৭/৩০ দিনের আগের/সব)।
5. **Moderator অনুমতি ভাগ করা:** Requests (reqAdd, reqWithdraw, reqHide), Tournaments (tCreate, tRoom, tPlayers, tDelete), Players (pView, pBan, pRemove, pPhoto, pRefer, balance), Settings (sBrand, sNotice, sPayment, sModes, sLinks, sMaint, sRefer, lbManage, appText), Messages (mSend, mReply, mDelete), logs। গ্রুপ-সিলেক্ট বক্স আছে। পুরনো `requests/tournaments/players/settings/messages` অনুমতি আগের মতোই সব-কিছু দেয়।

**সীমা:** Rules আসল Firebase-এ টেস্ট হয়নি; Player-এর ✕ তালিকা সর্বোচ্চ ৩০০ মেসেজ মনে রাখে; পরিষ্কার করার বাটন একবারে ≤৪০০ মেসেজ মোছে (আবার চাপুন)।

**আপডেটের ধাপ:** নতুন `firestore.rules` Publish → `www` ও `admin` Netlify-তে আবার আপলোড। পুরনো Moderator-দের নতুন ছোট অনুমতি দিতে EDIT করুন (ঐচ্ছিক)।

---

## আপডেট ২০২৬-১২-১১ (৮টি পরিবর্তন)

1. **Adjustment History:** প্লেয়ার → ADJUSTMENT HISTORY-তে প্রতিটির নিচে `HIDE FROM ADMIN` (শুধু Admin তালিকা থেকে সরে, প্লেয়ার আগের মতো দেখে; `SHOW HIDDEN` দিয়ে ফেরানো যায়) এবং `DELETE FOREVER` (শুধু Owner; ফেরানো যায় না, প্লেয়ারের Wallet থেকেও চলে যায়, ব্যালেন্স বদলায় না)।
2. **Tournaments (Game Mode-এর ভেতরে):**
   - উপরে `LIST` / `GRID` বাটন (পছন্দ মনে থাকে)।
   - **Tournament Title (#)** ঘর — বানানোর সময় দেওয়া যায়, পরে EDIT করে বদলানো যায়; কার্ডে নামের আগে ব্যাজ হয়ে দেখায় (Admin ও Player দুই জায়গায়)।
   - Position Rewards-এর নিচে **PER KILL** ঘর; Player-এর Details পেজে রিওয়ার্ডের সাথে দেখায়।
   - প্রতিটি টুর্নামেন্টে ▲ ▼ — ক্রম বদলালে Player App-এও একই ক্রম।
   - SETTINGS → GAME MODES-এও ▲ ▼ (সাজিয়ে SAVE চাপলে Player App-এর Game Card-এর ক্রম বদলায়)।
3. **Payment Method Thumbnail:** SETTINGS → PAYMENT-এ প্রতিটি মেথডে "Thumbnail লিংক" (মাপ ১৪০০×৬০০)। Player App-এ Wallet আইকন নেই; ছবি, তার নিচে মাঝখানে নাম। লিংক না থাকলে শুধু নাম।
4. **Points লেখা বদলানো:** SETTINGS → APP TEXT → WALLET গ্রুপে `{n} Points` (Wallet ও Profile-এর ব্যালেন্সে)। যেমন `{n} Pts` লিখলে "400000 Pts"।
5 ও 6. **রং — Gradient পুরো বাদ:** SETTINGS → APP COLORS এখন Dark ও Light থিমের জন্য আলাদা: সব বাটনের Fill, LOGOUT-এর Fill, Home-এর নাম/হেডিং, উপরের-নিচের লাইন, Game Card-এর উপরের হালকা ৪টি রং, MY MATCHES-এর UPCOMING / LIVE / COMPLETED ট্যাবের Fill, Toast, Accent ৩টি, Payment রং। বাটনের ভেতরের লেখা প্রতিটির পাশে "কালো/সাদা" বেছে নেওয়া যায় (থিম বদলালেও পড়া যায়)। Preset চাপলে সব রং সেট হয় (লেখার রং অটো)। RESET ডিফল্টে ফেরায়।
7. **Join-এর আগে Rules:** টুর্নামেন্ট ফর্মে "এই ম্যাচের Rules" ঘর (বানানোর সময় বা পরে)। প্লেয়ার CONFIRM JOIN পেজে Rules স্ক্রল করে নিচে পৌঁছালে তবেই "I'm Agree" টিক দেওয়া যায়; টিক ছাড়া Join বাটন বন্ধ। ম্যাচের Rules ফাঁকা থাকলে SETTINGS-এর সাধারণ Rules দেখায়; দুটোই ফাঁকা হলে এই ধাপ নেই।
8. **Telegram popup:** Join সফল হলে "Join our Telegram" popup — JOIN TELEGRAM বা SKIP। লিংক আসে COMMUNITY LINKS-এর "Telegram" বাটন থেকে। SETTINGS → COMMUNITY LINKS-এ চালু/বন্ধ ও "প্রতিবার / শুধু প্রথমবার" বাছা যায়। প্লেয়ার JOIN TELEGRAM চাপলে আর দেখানো হয় না।

**সীমা:** Rules আসল Firebase-এ টেস্ট হয়নি; Admin Panel-এর বাংলা অনুবাদ "যতটা সম্ভব"; Tournament Title আলাদা ঘর হিসেবে বানানো (নাম ঘরও আছে)।

**আপডেটের ধাপ:** নতুন `firestore.rules` Publish → `www` ও `admin` Netlify-তে আবার আপলোড।

---

## আপডেট ২০২৬-১২-১৯ (৯টি পরিবর্তন)

1. **Join-এর Rules:** স্ক্রল বক্স নেই — লেখা যত বড়, পেজ তত লম্বা। "I'm Agree" টিক আগের মতো সরাসরি দেওয়া যায়; টিক ছাড়া Join বাটন বন্ধ।
2. **Game Card:** "VIEW TOURNAMENTS"-এর পাশে 🟢 ও তার নিচে ওই মোডে এখন কয়টা টুর্নামেন্ট আছে তার সংখ্যা (নিজে থেকে আপডেট হয়)।
3. **Contact Us / Community ছবি:** SETTINGS → COMMUNITY LINKS-এ প্রতিটি লিংকে "ছবির লিংক (https)", Width ও Height (px)। ছবি দিলে Player App-এ শুধু ছবি (আপনার দেওয়া মাপে) দেখায়, চাপলে লিংকে যায়। ছবি না দিলে আগের বাটন।
4. **Profile ও Badges:** CHANGE PHOTO লেখা নেই — ছবিতে চাপলেই নতুন ছবি আপলোড। জায়গায় শুধু লেখা "BADGE'S" → নতুন পেজ "YOUR BADGES" (ছোট Grid)। আনলক = 🔓, লক = 🔒 (লকে Admin-এর দেওয়া Task লেখা দেখায়)। আনলক করা ব্যাজে চাপলে EQUIP / REMOVE — পরলে Profile-এ ইউজারনেমের আগে ব্যাজের Icon + নাম দেখায়।
   - Admin: PLAYERS → **BADGES** বাটন (সব ব্যাজ বানান: নাম, Icon https লিংক, Task লেখা)। কাউকে আনলক করতে ওই প্লেয়ার খুলে টিক দিয়ে SAVE UNLOCKED BADGES। নতুন অনুমতি: **pBadge** (Moderator-এর ফর্মে "Badges বানানো ও আনলক")।
5. **LIVE ম্যাচ ৫ মিনিট পর লুকায়:** শুরুর সময়ের ঠিক ৫ মিনিট পর Player App-এর তালিকা ও Game Card-এর সংখ্যা থেকে নিজে সরে যায় (যারা Join করেছে তাদের MY MATCHES-এ থাকে)। Admin: Mode-এর ভেতরে **COMPLETED (n)** বাটন — শেষ হওয়া ও ৫ মিনিট পার হওয়া ম্যাচ এখানে। প্রতিটিতে `↩ UPCOMING` (নতুন ভবিষ্যৎ Date/Time দিয়ে আবার Upcoming), EDIT, DUPLICATE, DELETE (Join রেকর্ডসহ স্থায়ীভাবে মোছা, Refund হয় না)।
6. **Home Notice সুইচ:** SETTINGS → APP CONTENT-এ "Home Notice চালু" টিক। বন্ধ করলে Player App থেকে পুরো লুকায়।
7. **Install App popup:** Player App ও Admin Panel দুটোতেই লোগো ও INSTALL বাটনসহ popup (ব্রাউজার Install সাপোর্ট করলে)। LATER চাপলে ২ দিন আর আসে না। APK/ইনস্টল করা অ্যাপে আসে না। iPhone-এ Share → Add to Home Screen নির্দেশ। ফাইল: `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` (লোগো বদলাতে এই দুই PNG বদলান)।
8. **Request Search:** REQUESTS-এ সার্চ বক্স — Transaction ID, নাম, ইমেইল, মোবাইল, Amount, Method দিয়ে খোঁজা (বর্তমান ফিল্টারের ভেতরে; সব স্ট্যাটাসে খুঁজতে ALL বাছুন)।
9. **রং ও লেখা:** APP COLORS-এ এখন ব্যাকগ্রাউন্ড, সাধারণ লেখা, কার্ড, বর্ডার, সফল/সতর্ক/ভুল রংও (Dark ও Light আলাদা)। SETTINGS → **ADMIN PANEL TEXT**-এ "পুরনো লেখা = নতুন লেখা" লিখে Admin Panel-এর যেকোনো লেখা বদলানো যায়। Player App-এর লেখা APP TEXT-এ (নতুন গ্রুপ: BADGES, INSTALL POPUP)।

**সীমা:** Rules আসল Firebase-এ টেস্ট হয়নি; ADMIN PANEL TEXT পুরো লেখার সাথে হুবহু মিললে বদলায় (অংশ নয়); Badge-এর Icon https ছবি লিংক; ৫ মিনিটের নিয়ম শুরুর সময় (startAt) ধরে।

**আপডেটের ধাপ:** নতুন `firestore.rules` Publish → `www` ও `admin` Netlify-তে আবার আপলোড।

## আপডেট ২০২৬-১২-২০ (৫ ভাগের পরিবর্তন)
1. **Badge বাটনে SVG আইকন** (Profile → BADGE'S)।
2. **Equipped Badge:** ইউজারনেমের বাঁয়ে বড় আইকন (নাম দেখায় না, লেখা ও আইকনের সাইজ প্রায় সমান)। Admin/Moderator PLAYERS-এ টিক দিয়ে একসাথে সবাইকে বা বাছাই করা প্লেয়ারদের Badge UNLOCK/LOCK করতে পারে (সব Badge বা নির্দিষ্ট Badge), আর প্লেয়ার খুলে তার Profile-এ Badge পরিয়ে দিতে পারে। Badge পরা অবস্থায় Join করলে Admin-এর টুর্নামেন্ট PLAYERS-এ Badge + IGN দেখায়। MY MATCHES (Upcoming/Live)-এ PLAYERS বাটনে ওই ম্যাচের সবার Badge + IGN, Join-এর ক্রমে, এক লাইনে ২টা।
3. Game Card-এ সংখ্যা 🟢-এর ডানে। "Total Available Tournaments" বক্সের ON/OFF সুইচ (SETTINGS → APP CONTENT)। Tutorial-এর ভিডিও অ্যাপের ভেতরেই চলে (YouTube/Facebook/Vimeo/সরাসরি ভিডিও)। Completed ম্যাচে Room বাটনের বদলে MATCH DETAILS; Completed হওয়ার ৫ মিনিট পর Player App থেকে লুকায় (Admin-এর COMPLETED তালিকায় থাকে)।
4. Install popup-এর আইকন Admin থেকে https লিংকে (SETTINGS → APP NAME)।
5. Rewards #-নম্বর লাল। Slot bar 0 Join-এ ফাঁকা। Home-এ Rules ও Tutorial বাটন Welcome-এর নিচে পাশাপাশি। ভাষা বাটনের ON/OFF (Player ও Admin আলাদা)। bKash/Nagad/Rocket/Upay-এর লেখা ও বর্ডারের আলাদা রং বাদ (থিম অনুযায়ী সাদা/কালো)। Payment Method ছবির Width/Height ও এক লাইনে ১/২টা (SETTINGS → PAYMENT)।

## আপডেট ২০২৬-১২-২৩
- Install করার সময় ব্রাউজার যে নাম ও আইকন দেখায়, আর ইনস্টলের পর হোম স্ক্রিনে যে আইকন বসে, তা এখন Admin-এর APP NAME ও Install আইকনের (https) লিংক থেকে আসে (আগে ফাইলের "TH"/"TA" লোগো ছিল)। নাম: Player = App Name, Admin = App Name + " Admin"।

## আপডেট ২০২৬-১২-২৩ (২)
- Install popup এখন ব্রাউজার সংকেত না দিলেও দেখায় (Install চাপলে ব্রাউজার মেনুর নির্দেশ)। SETTINGS → APP NAME-এ Player ও Admin-এর Install popup ON/OFF সুইচ।

## আপডেট ২০২৬-১২-২৪
- Install popup প্রতিবার অ্যাপ খুললে (লগইন পেজ বা Home) দেখায়; APK/WebView ও ইনস্টল-করা অ্যাপে দেখায় না। ON/OFF সুইচ আগের মতো।
- Tournament Title-এর "#নম্বর": নতুন/Duplicate-এ Category-র পরের নম্বর নিজে বসে (হাতে বদলানো যায়); একই Category-তে একই # দুইবার নেওয়া যায় না; Player ও Admin তালিকা # ক্রমে (#1, #2, #3…)।
- Leaderboard-এর Field-এর Label ঘর ছোট হয়ে লেখা দেখা যেত না, ঠিক করা হয়েছে।
- Badge-এ 🔒/🔓-এর বদলে "LOCKED"/"UNLOCKED" লেখা (APP TEXT → BADGES থেকে বদলানো যায়)।

## আপডেট ২০২৬-১২-২৪ (২)
- লোড হওয়ার সময় ডিফল্ট "TOUR HUB BD" ঝলক দেয় না: আগের সেভ করা নাম সাথে সাথে বসে (প্রথমবার ফাঁকা থেকে নাম লোড হলে দেখায়)।
- `icon-192.png` / `icon-512.png`: আপনার নিজের ছবি দিয়ে একই নামে বদলে দিলেই ডিফল্ট আইকন বদলে যায় (Admin-এ https লিংক দেওয়া থাকলে লিংকটাই কাজ করে)।

## আপডেট ২০২৬-১২-২৬
- Install popup এখন ডিফল্টে **বন্ধ** (SETTINGS → APP NAME-এ টিক দিলে তবেই চালু)।
- Admin → PLAYERS → প্লেয়ারের Info-তে এখন একটা "BADGES" বাটন; চাপলে Badge তালিকা (ছোট প্রিভিউসহ), Unlock ও Equip।
- BADGES (ক্যাটালগ): Icon লিংক দিলে ছোট প্রিভিউ; ▲▼ দিয়ে ক্রম বদল (Player App একই ক্রমে দেখায়)।

## আপডেট ২০২৬-১২-২৭
- ডিফল্ট নাম "TOUR HUB BD" সরিয়ে "Tournament App" (Admin-এ App Name দিলে সেটাই দেখায়)।
- দ্রুত করার জন্য: Firestore অফলাইন ক্যাশ, Player App শুধু Upcoming/Live টুর্নামেন্ট পড়ে (নিজের Join করা Completed আলাদা আনে), লোডিং Skeleton, ইন্টারনেট না থাকলে লাল বার (লেখা APP TEXT → সাধারণ থেকে বদলানো যায়)।
- Home-এর Tutorial বাটনের লেখা: SETTINGS → APP TEXT → HOME → "TUTORIAL →"।

## আপডেট ২০২৬-১২-২৮
- **Match ID:** প্রতিটা নতুন টুর্নামেন্ট সব Category জুড়ে একটা ক্রমিক "ID n" পায় (Admin ও Player কার্ডে দেখায়)।
- **Bulk:** Tournaments তালিকায় টিক দিয়ে একসাথে DUPLICATE (নতুন Date, আগের Time বা একই Time) ও DELETE (শেষ হওয়া ম্যাচ Join সহ)।
- **Template:** New Tournament ফর্মের নিচে "SAVE AS TEMPLATE"; নতুন ফর্মের ওপরে Template বেছে LOAD।
- Rules: নতুন ফিল্ড `tTemplates` (settings/app)। Rules আবার Publish করতে হবে।
- Home-এর Tutorial বাটনের লেখা: SETTINGS → APP TEXT → HOME → "TUTORIAL →" ঘর।

## আপডেট ২০২৬-১২-২৮ (২)
- Tutorial পেজের ধাপের লেখা Admin থেকে বদলানো যায়: SETTINGS → APP CONTENT → "Tutorial পেজের ধাপগুলো" (LOAD DEFAULT TEXT চাপলে ডিফল্ট লেখা বসে, সম্পাদনা করে SAVE)। `# ` দিয়ে শিরোনাম লাইন। Rules আবার Publish করতে হবে (`tutorialText`)।

---

## 2026-12-30: নতুন পরিবর্তন (Rules আবার Publish করতে হবে!)

- **Login/Register**: ঘর ও বাটন ছোট (medium) করা হয়েছে।
- **Admin → PUBLIC LINKS**: Login/Register পেজের Tutorial বাটন আলাদা আলাদা ON/OFF।
- **Admin → TUTORIAL VIDEOS** (নতুন): অনেক ভিডিও যোগ করুন (বাটনের লেখা + Title + লিংক)। Player App-এ TUTORIAL পেজের ওপরে বাটন হয়ে দেখায়।
- **Admin → APP NAME**: থিম বাটন ON/OFF, App Logo লিংক, Logo সাইজ, নামের লেখার সাইজ, Logo আকার (Square / Half Round / Round)। Logo Home-এর একদম বামে।
- **Admin → APP CONTENT**: Rules ও Tutorial বাটনের জায়গা অদলবদল।
- **Admin → POPUP**: প্রতিবার অ্যাপ খুলে Home-এ ঢুকলে একবার দেখায়, চাইলে যেকোনো লিংক বাটন। Join-এর পরের Telegram popup সরানো হয়েছে।
- **BADGES**: ক্যাটালগে না বানিয়েই নাম + ছবির লিংক দিয়ে সিলেক্ট করা প্লেয়ারদের (বা একজনকে) সরাসরি Badge দেওয়া যায়। প্রতিটা Badge-এ Unlock লিংক ও বাটনের লেখা। **BADGE DISPLAY** প্যানেলে Locked B&W ON/OFF ও সাইজ Same/Auto।
- **Moderator Permission**: Requests ভেঙে Add Point APPROVE / REJECT এবং Withdraw APPROVE / REJECT আলাদা। পুরনো permission আগের মতোই কাজ করে।
- **APP TEXT**: ঘরে বর্তমান লেখা দেখায়; ফাঁকা করে SAVE করলে ফাঁকাই থাকে; প্রতি ঘরে ↺ DEFAULT বাটন।
- **Player**: Join করা ম্যাচে বাটনে "MY MATCHES" (APP TEXT থেকে বদলানো যায়, key `t.myMatches`), চাপলে My Matches-এ যায়। Upcoming/Live/Completed ট্যাবে সংখ্যার ব্যাজ।

## 2026-12-30 (২): বাগ ফিক্স
- Login/Register স্ক্রিনে নিচের HOME / MY MATCHES / PROFILE বার দেখাচ্ছিল। কারণ ছিল index.html-এ একটা বাড়তি `</div>`। সরানো হয়েছে।
- Home-এর ওপরে App Name কেটে "Tournamen…" হয়ে যাচ্ছিল। এখন দুই লাইনে পুরো নাম দেখায়, বাটনগুলো ছোট।
- Login/Register ফর্মের ফাঁকা বাড়তি জায়গা কমানো হয়েছে।

## 2026-12-31: APK (Bundled, Capacitor)
`apk/` (Capacitor + আইকন/স্প্লাশ), `.github/workflows/build-apk.yml`, `APK_GUIDE.md` যোগ হয়েছে। আইকন (www/admin 192/512) নতুন লোগো থেকে। গাইড: APK_GUIDE.md।

## 2026-12-31 (২): ডিফল্ট থিম এখন Light (Player ও Admin)। Admin থেকে থিম বাটন OFF করলে Player App সবসময় Light থাকে।

## 2026-12-31 (৩): APK আইকনের কালো ধার কমানো (Adaptive Icon-এ লোগো বড়, পেছনে লোগোরই ঝাপসা ব্যাকগ্রাউন্ড), Splash-এ লোগো বড়।

## 2026-12-31 (৪): আইকনে লোগো পুরো সাইজে (ব্লার নেই)।

## 2026-12-31 (৪): আইকন পুরো সাইজে (ব্লার ছাড়া), Android 5.1+ সাপোর্ট (Capacitor ডিফল্ট minSdk 22)।

## 2026-12-31 (৪): আইকন আবার: লোগো পুরো দেখা যায় (কাটা পড়ে না), পেছনে লোগোরই ঝাপসা অংশ (কালো ফাঁকা নেই)।
