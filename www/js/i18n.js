// ভাষা (English / বাংলা): Player App-এর সব লেখা। ডিফল্ট ভাষা English।
// Admin Panel → APP TEXT-এ কোনো লেখা বদলালে সেটাই দেখায় (দুই ভাষাতেই), আর বদলানো না থাকলে এই ফাইলের লেখা।
export const LANG_KEY = "thbd-lang";
let lang = "en";
try { lang = localStorage.getItem(LANG_KEY) === "bn" ? "bn" : "en"; } catch {}
document.documentElement.lang = lang === "bn" ? "bn" : "en";
export const getLang = () => lang;
export function setLang(l) {
  lang = l === "bn" ? "bn" : "en";
  try { localStorage.setItem(LANG_KEY, lang); } catch {}
  document.documentElement.lang = lang === "bn" ? "bn" : "en";
}

// বাংলা অনুবাদ (যেসব লেখার ডিফল্ট ইংরেজি)
const BN = {
  "login.title": "আবার স্বাগতম!", "login.sub": "আপনার অ্যাকাউন্টে লগইন করুন", "login.email": "ইমেইল ঠিকানা",
  "login.pass": "পাসওয়ার্ড", "login.forgot": "পাসওয়ার্ড ভুলে গেছেন?", "login.button": "লগইন",
  "login.noAcc": "অ্যাকাউন্ট নেই?", "login.create": "অ্যাকাউন্ট খুলুন", "login.tutorial": "লগইন টিউটোরিয়াল",
  "reg.title": "অ্যাকাউন্ট খুলুন", "reg.sub": "নতুন অ্যাকাউন্ট তৈরি করুন", "reg.username": "ইউজারনেম",
  "reg.mobile": "মোবাইল নম্বর", "reg.email": "ইমেইল ঠিকানা", "reg.pass": "পাসওয়ার্ড", "reg.button": "রেজিস্টার",
  "reg.haveAcc": "আগে থেকেই অ্যাকাউন্ট আছে?", "reg.login": "লগইন", "reg.tutorial": "রেজিস্টার টিউটোরিয়াল",
  "reg.refer": "রেফারেল কোড (ঐচ্ছিক)",
  "forgot.title": "পাসওয়ার্ড রিসেট", "forgot.sub": "আপনার নিবন্ধিত ইমেইল দিন", "forgot.email": "ইমেইল ঠিকানা",
  "forgot.button": "রিসেট লিংক পাঠান", "forgot.back": "লগইনে ফিরুন",
  "common.back": "← ফিরুন", "common.support": "অ্যাডমিন সাপোর্ট", "common.no": "বাতিল", "common.ok": "ঠিক আছে",
  "common.loading": "লোড হচ্ছে...",
  "home.logout": "লগআউট", "home.welcome": "স্বাগতম, {name}!", "home.total": "মোট উপলব্ধ টুর্নামেন্ট",
  "home.modes": "গেম মোড", "home.view": "টুর্নামেন্ট দেখুন", "home.rules": "টুর্নামেন্ট রুলস →", "home.tutorial": "টিউটোরিয়াল →",
  "nav.home": "হোম", "nav.matches": "আমার ম্যাচ", "nav.profile": "প্রোফাইল",
  "matches.title": "আমার ম্যাচ", "matches.sub": "আপনার টুর্নামেন্টের তথ্য", "matches.upcoming": "আসন্ন",
  "matches.live": "লাইভ", "matches.completed": "সমাপ্ত", "matches.none": "কোনো ম্যাচ নেই",
  "matches.noneText": "আপনি কোনো {status} ম্যাচে Join করেননি।", "matches.status": "ম্যাচের অবস্থা",
  "matches.ign": "আপনার IGN", "matches.team": "টিমের নাম", "matches.room": "রুমের তথ্য",
  "matches.notPub": "এখনো প্রকাশ হয়নি", "matches.notPubText": "রুমের তথ্য অ্যাডমিন দেবেন।",
  "matches.roomId": "রুম আইডি", "matches.roomPass": "রুম পাসওয়ার্ড", "matches.hide": "লুকান", "matches.show": "দেখুন",
  "profile.title": "আমার প্রোফাইল", "profile.wallet": "ওয়ালেট", "profile.username": "ইউজারনেম",
  "profile.email": "ইমেইল ঠিকানা", "profile.mobile": "মোবাইল নম্বর", "profile.logout": "লগআউট",
  "profile.developer": "ডেভেলপার প্রোফাইল", "profile.community": "কমিউনিটি গ্রুপ", "profile.na": "পাওয়া যায়নি",
  "profile.photoBtn": "ছবি বদলান", "profile.notif": "নোটিফিকেশন", "profile.leader": "লিডারবোর্ড",
  "profile.share": "অ্যাপ শেয়ার করে আয় করুন", "profile.copyUser": "ইউজারনেম কপি", "profile.download": "অ্যাপ ডাউনলোড",
  "profile.privacy": "প্রাইভেসি পলিসি", "profile.terms": "শর্তাবলী",
  "share.msg": "{app}-এ আমার সাথে যোগ দিন! রেজিস্টারের সময় আমার রেফারেল কোড দিন: {code}\nডাউনলোড: {url}",
  "wallet.title": "ওয়ালেট", "wallet.sub": "আপনার পয়েন্ট অ্যাকাউন্ট", "wallet.balance": "ব্যালেন্স",
  "wallet.add": "পয়েন্ট যোগ", "wallet.withdraw": "উত্তোলন", "wallet.addTitle": "পয়েন্ট যোগ", "wallet.wdTitle": "উত্তোলন",
  "wallet.method": "পেমেন্ট মেথড", "wallet.amount": "পরিমাণ", "wallet.txnId": "ট্রানজ্যাকশন আইডি",
  "wallet.wdMobile": "উত্তোলনের মোবাইল নম্বর", "wallet.submit": "রিকোয়েস্ট পাঠান", "wallet.copy": "কপি",
  "wallet.selectMethod": "পেমেন্ট মেথড বাছাই করুন", "wallet.selected": "বাছাই করা: {method}",
  "wallet.history": "লেনদেনের ইতিহাস", "wallet.noTx": "এখনো কোনো লেনদেন নেই।",
  "wallet.addReq": "পয়েন্ট যোগের রিকোয়েস্ট", "wallet.wdReq": "উত্তোলনের রিকোয়েস্ট",
  "wallet.adjBtn": "সমন্বয়", "wallet.adjTitle": "সমন্বয়", "wallet.noAdj": "এখনো কোনো সমন্বয় নেই।",
  "wallet.adjust": "অ্যাডমিন সমন্বয়", "wallet.refund": "রিফান্ড", "wallet.reason": "কারণ: {reason}",
  "wallet.feedback": "অ্যাডমিনের মন্তব্য: {text}",
  "wallet.pending": "একটি রিকোয়েস্ট Pending আছে। অ্যাডমিন সিদ্ধান্ত দিলে নতুন রিকোয়েস্ট পাঠান।",
  "busy.join": "Join হচ্ছে...",
  "matches.details": "ম্যাচের বিবরণ", "matches.players": "প্লেয়ার তালিকা", "matches.noPlayers": "এখনো কোনো প্লেয়ার নেই।", "bd.btn": "ব্যাজ", "bd.title": "আপনার ব্যাজ", "bd.equip": "ব্যাজ পরুন", "bd.unequip": "ব্যাজ খুলুন", "bd.locked": "লক করা — আনলক করতে এই কাজ করুন:", "bd.unlocked": "আনলক", "bd.none": "এখনো কোনো ব্যাজ নেই।",
  "net.off": "ইন্টারনেট সংযোগ নেই", "bd.tagLocked": "লকড", "bd.tagUnlocked": "আনলকড", "ins.manual": "ব্রাউজারের মেনু (⋮) খুলে \"Install app\" বা \"Add to Home screen\" চাপুন।", "ins.title": "অ্যাপ ইনস্টল করুন", "ins.text": "দ্রুত খুলতে অ্যাপটি ফোনে ইনস্টল করুন।", "ins.btn": "ইনস্টল", "ins.later": "পরে", "ins.ios": "Share চাপুন, তারপর Add to Home Screen।", "t.perKill": "প্রতি কিল", "w.pts": "{n} পয়েন্ট",
  "j.rulesTitle": "ম্যাচের নিয়ম", "j.rulesScroll": "নিচ পর্যন্ত স্ক্রল করে সব নিয়ম পড়ুন।", "j.agree": "আমি রাজি", "j.agreeFirst": "নিয়ম পড়ে \"আমি রাজি\" টিক দিন।",
  "tg.title": "আমাদের Telegram-এ যোগ দিন", "tg.text": "ম্যাচের আপডেট ও খবর সবার আগে পেতে আমাদের Telegram-এ যুক্ত হন।", "tg.join": "TELEGRAM-এ যোগ দিন", "tg.skip": "পরে", "adj.amt": "{n} পয়েন্ট", "wallet.numberOf": "{method} নম্বর",
  "h.amount": "পরিমাণ: {n} পয়েন্ট", "h.method": "মেথড: {v}", "h.mobile": "মোবাইল নম্বর: {v}",
  "h.txn": "ট্রানজ্যাকশন আইডি: {v}", "h.status": "অবস্থা:", "h.sending": "পাঠানো হচ্ছে...",
  "st.pending": "অপেক্ষমাণ", "st.approved": "অনুমোদিত ✓", "st.rejected": "বাতিল ✕",
  "t.listSub": "উপলব্ধ টুর্নামেন্ট", "t.none": "কোনো টুর্নামেন্ট নেই।", "t.view": "বিস্তারিত দেখুন",
  "t.detailsTitle": "টুর্নামেন্টের বিবরণ", "t.name": "নাম", "t.type": "মোড", "t.slots": "স্লট", "t.fee": "এন্ট্রি পয়েন্ট",
  "t.prize": "পুরস্কার", "t.date": "তারিখ", "t.time": "সময়", "t.rewards": "পজিশন অনুযায়ী পুরস্কার",
  "t.join": "এখনই Join করুন", "t.joined": "আগেই Join করেছেন", "t.myMatches": "আমার ম্যাচ", "bd.unlockBtn": "ব্যাজ আনলক করুন", "t.full": "স্লট পূর্ণ", "t.live": "লাইভ", "t.closed": "Join বন্ধ",
  "c.days": "দিন", "c.hrs": "ঘণ্টা", "c.min": "মিনিট", "c.sec": "সেকেন্ড", "c.started": "শুরু হয়েছে",
  "j.title": "Join নিশ্চিত করুন", "j.ignTitle": "ইন-গেম নাম (IGN)", "j.button": "Join নিশ্চিত করুন",
  "j.entry": "এন্ট্রি: {fee} পয়েন্ট", "j.available": "আপনার পয়েন্ট: {points}",
  "j.insufficient": "পয়েন্ট যথেষ্ট নয়। আগে পয়েন্ট যোগ করুন।", "j.yourIgn": "আপনার IGN", "j.playerIgn": "প্লেয়ার {n}-এর IGN",
  "j.teamLabel": "টিমের নাম", "j.teamHint": "টিমের নাম লিখুন", "j.ignHint": "IGN লিখুন",
  "rules.title": "টুর্নামেন্ট রুলস", "rules.sub": "⚠ সব নিয়ম মন দিয়ে পড়ুন।", "tut.title": "টিউটোরিয়াল",
  "tut.sub": "{app} কীভাবে ব্যবহার করবেন জানুন।",
  "maint.title": "অ্যাপ রক্ষণাবেক্ষণের কাজ চলছে", "maint.staff": "রক্ষণাবেক্ষণ চালু — অ্যাডমিন/মডারেটর ভিউ",
  "update.button": "নতুন ভার্সন ডাউনলোড করুন", "popup.ok": "ঠিক আছে",
  "m.copied": "কপি হয়েছে!", "m.copyFail": "কপি করা যায়নি।",
  "m.join.confirm": "\"{name}\"-এ Join করবেন?\nজয়েন করলে {fee} পয়েন্ট কাটা হবে।",
  "m.w.confirm": "একবার পাঠালে আর বাতিল বা পরিবর্তন করা যাবে না। শুধু অ্যাডমিন Approve/Reject করবে।",
  "m.forgot.sent": "এই ইমেইলে অ্যাকাউন্ট থাকলে রিসেট লিংক পাঠানো হয়েছে। Inbox ও Spam ফোল্ডার দেখুন।",
  "m.refer.bad": "রেফারেল কোড সঠিক নয়।", "m.refer.self": "নিজের কোড ব্যবহার করা যাবে না।",
  "m.photo.ok": "ছবি বদলানো হয়েছে।", "m.photo.fail": "ছবি বদলানো যায়নি। অন্য ছবি দিন।",
  "m.share.copied": "শেয়ারের লেখা কপি হয়েছে।", "m.like.fail": "Like দেওয়া যায়নি। আবার চেষ্টা করুন।",
  "m.reply.fail": "Reply পাঠানো যায়নি।", "m.join.closed": "ম্যাচ শুরু হয়ে গেছে। Join করা বন্ধ।",
  "busy.login": "লগইন হচ্ছে...", "busy.create": "তৈরি হচ্ছে...", "busy.send": "পাঠানো হচ্ছে...",
  "notif.title": "নোটিফিকেশন", "notif.sub": "অ্যাডমিনের পাঠানো মেসেজ", "notif.none": "এখনো কোনো মেসেজ নেই।",
  "notif.reply": "REPLY", "notif.remove": "এই মেসেজ সরান", "notif.clear": "সব মেসেজ মুছুন", "notif.send": "পাঠান", "notif.hint": "আপনার উত্তর লিখুন", "notif.noReplies": "এখনো কোনো উত্তর নেই।",
  "notif.admin": "অ্যাডমিন", "notif.you": "আপনি", "notif.new": "নতুন",
  "lb.title": "লিডারবোর্ড", "lb.sub": "সেরা এসপোর্টস প্লেয়ার", "lb.topTab": "সেরা প্লেয়ার", "lb.winTab": "বিজয়ী",
  "lb.none": "এখনো কিছু নেই।", "lb.wins": "জয়", "lb.like": "LIKE", "lb.liked": "LIKED"
};
// ইংরেজি অনুবাদ (যেসব লেখার ডিফল্ট শুধু বাংলা)
const EN = {
  "update.title": "Download the new version",
  "m.devLink": "The Developer Profile link has not been set yet.",
  "m.reg.username": "Username must be 3-20 characters: letters, numbers and underscore only.",
  "m.reg.taken": "This username is taken or could not be saved. Try another username.",
  "m.forgot.sent": "If an account exists, a reset link was sent. Check Inbox and Spam.",
  "m.join.denied": "Could not join (slots full, not enough Points, or already joined).",
  "m.join.fail": "Could not join. Check your internet.",
  "m.join.maint": "The app is being updated. Try again in a while.",
  "m.join.confirm": "Join \"{name}\"?\nEntry: {fee} Points will be deducted.",
  "m.w.pending": "A request is already pending. Send a new one after Admin decides.",
  "m.w.confirm": "Once submitted it cannot be cancelled or edited. Only Admin can approve or reject.",
  "m.w.denied": "Could not send the request (one may be pending, or details are wrong).",
  "m.w.fail": "Could not send the request. Check your internet.",
  "m.w.method": "Select a payment method.",
  "m.w.amount": "Enter a valid amount (1-50000).",
  "m.w.amountWd": "Enter a valid amount.",
  "m.w.txn": "Enter a valid Transaction ID.",
  "m.w.txnUsed": "This Transaction ID was already used. Enter the correct ID.",
  "m.w.mobile": "Enter a valid Bangladesh mobile number.",
  "m.w.maint": "The app is being updated. Try again in a while."
};
// "বাংলা / English" দুই ভাষার লেখা হলে নিজে ভাগ হয়
export function pick(key, d) {
  const table = lang === "bn" ? BN : EN;
  if (table[key] !== undefined) return table[key];
  if (typeof d === "string" && d.includes(" / ") && !d.includes("\n")) {
    const parts = d.split(" / ");
    return lang === "bn" ? parts[0] : parts[parts.length - 1];
  }
  return d;
}

// placeholder: [selector, English, বাংলা]
export const PLACEHOLDERS = [
  ["#loginEmail", "Enter your email", "আপনার ইমেইল লিখুন"],
  ["#loginPassword", "Enter your password", "পাসওয়ার্ড লিখুন"],
  ["#forgotEmail", "Enter your email", "আপনার ইমেইল লিখুন"],
  ["#regUsername", "Enter username", "ইউজারনেম লিখুন"],
  ["#regEmail", "Enter email", "ইমেইল লিখুন"],
  ["#regPassword", "Create password", "পাসওয়ার্ড তৈরি করুন"],
  ["#regRefer", "Friend's username", "বন্ধুর ইউজারনেম"],
  ["#addAmount", "Enter amount", "পরিমাণ লিখুন"],
  ["#withdrawAmount", "Enter amount", "পরিমাণ লিখুন"],
  ["#addTransactionId", "Enter Transaction ID", "ট্রানজ্যাকশন আইডি লিখুন"]
];

export const DEFAULT_NOTICE = {
  en: "Inbox the Admin to resolve any issue.",
  bn: "যেকোনো সমস্যার সমাধানের জন্য অ্যাডমিনকে ইনবক্স করুন।"
};
const rules = (a) => a.map(([h, ...ps]) => `<h3>${h}</h3>${ps.map(p => `<p>${p}</p>`).join("")}`).join("");
export const DEFAULT_RULES = {
  en: rules([
    ["01. GENERAL RULES", "All players must follow the tournament rules.", "Respect all players and administrators.", "Unfair activities are prohibited."],
    ["02. PLAYER REQUIREMENTS", "Players must provide correct account information.", "Use your registered account."],
    ["03. MATCH RULES", "Join the match at the announced time.", "Follow the selected game mode."],
    ["04. ROOM INFORMATION", "Room ID and Password will be provided by Admin."],
    ["05. FAIR PLAY", "Cheating, hacking and teaming are prohibited."],
    ["06. ADMIN DECISION", "Contact Admin for tournament-related issues."],
    ["07. IMPORTANT NOTICE", "Rules may be updated by Admin."]
  ]),
  bn: rules([
    ["০১. সাধারণ নিয়ম", "সব প্লেয়ারকে টুর্নামেন্টের নিয়ম মানতে হবে।", "সব প্লেয়ার ও অ্যাডমিনকে সম্মান করুন।", "অন্যায্য কোনো কাজ নিষিদ্ধ।"],
    ["০২. প্লেয়ারের শর্ত", "সঠিক অ্যাকাউন্টের তথ্য দিতে হবে।", "নিজের নিবন্ধিত অ্যাকাউন্ট ব্যবহার করুন।"],
    ["০৩. ম্যাচের নিয়ম", "ঘোষিত সময়ে ম্যাচে যোগ দিন।", "বাছাই করা গেম মোড মেনে খেলুন।"],
    ["০৪. রুমের তথ্য", "রুম আইডি ও পাসওয়ার্ড অ্যাডমিন দেবেন।"],
    ["০৫. ফেয়ার প্লে", "চিট, হ্যাক ও টিমিং নিষিদ্ধ।"],
    ["০৬. অ্যাডমিনের সিদ্ধান্ত", "টুর্নামেন্ট নিয়ে সমস্যা হলে অ্যাডমিনের সাথে যোগাযোগ করুন।"],
    ["০৭. গুরুত্বপূর্ণ নোটিশ", "অ্যাডমিন যেকোনো সময় নিয়ম বদলাতে পারে।"]
  ])
};

export const TUTORIAL = {
  en: {
    app: [
      ["01. CREATE ACCOUNT", "Tap CREATE ACCOUNT and register with a username, mobile number, email and a password (at least 8 characters)."],
      ["02. LOGIN", "Login with your email and password. You stay logged in even after closing the app."],
      ["03. ADD POINT", "Go to PROFILE → WALLET → ADD POINT. After choosing a payment method, the number and instructions appear above the form. Follow them, then send a request with the amount and Transaction ID. Your Points are added once Admin verifies and approves."],
      ["04. JOIN TOURNAMENT", "Pick a Game Mode on HOME, open a tournament and tap JOIN NOW. Enter your Free Fire IGN (all IGNs for team matches, and a Team Name if asked). If you have enough Points you join instantly and the entry Points are deducted. Add Points first if you are short. Contact Admin Support to cancel a join."],
      ["05. MY MATCHES", "Joined matches appear in MY MATCHES (Upcoming, Live, Completed). Tap ROOM DETAILS to see the Room ID and Password. It says NOT PUBLISHED YET until Admin publishes it."],
      ["06. WITHDRAW", "Go to PROFILE → WALLET → WITHDRAW. Send a request with the payment method, amount and your mobile number. Points are deducted when Admin approves."],
      ["07. REQUEST RULES", "Add Point and Withdraw requests cannot be cancelled or edited once sent. You cannot send a new request while one is pending. If rejected, the reason shows in WALLET's TRANSACTION HISTORY. When Admin adds or removes Points by hand, it may show under WALLET → ADJUSTMENTS."],
      ["08. NEED HELP?", "Tap the ADMIN SUPPORT button for any problem."]
    ],
    login: { title: "LOGIN TUTORIAL", sub: "How to login to {app}.", steps: [
      ["01. EMAIL & PASSWORD", "Enter the email and password you used when creating your account."],
      ["02. EYE BUTTON", "Tap the eye button at the right of the password to check what you typed."],
      ["03. LOGIN", "Tap LOGIN. On success you go straight to Home. You stay logged in even after closing the app."],
      ["04. NO ACCOUNT?", "Tap CREATE ACCOUNT to open a new account."],
      ["05. FORGOT PASSWORD?", "On the login page tap FORGOT PASSWORD? and enter your account email. A link will arrive by email (check Spam too). Open it, set a new password, then login with it."],
      ["06. CAN'T LOGIN?", "Check your email and password again. If it still fails, tell us with the ADMIN SUPPORT button below."]
    ] },
    register: { title: "REGISTER TUTORIAL", sub: "How to create your account.", steps: [
      ["01. USERNAME", "3 to 20 characters. Only English letters, numbers and underscore (_). A username taken by someone else cannot be used."],
      ["02. MOBILE NUMBER", "Enter an 11-digit Bangladesh number starting with 01 (for example 01XXXXXXXXX)."],
      ["03. EMAIL", "Enter a correct email. You will need this email to login."],
      ["04. PASSWORD", "Use a password of at least 8 characters and remember it. Tap the eye button to check what you typed."],
      ["05. REFERRAL CODE", "If a friend invited you, type their username in the Referral Code box at the bottom (optional)."],
      ["06. REGISTER", "Tap REGISTER. When the account is created you go straight to Home."],
      ["07. ALREADY HAVE AN ACCOUNT?", "Tap LOGIN to go to the login page."]
    ] }
  },
  bn: {
    app: [
      ["০১. অ্যাকাউন্ট খুলুন", "CREATE ACCOUNT চেপে ইউজারনেম, মোবাইল নম্বর, ইমেইল ও পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর) দিয়ে অ্যাকাউন্ট খুলুন।"],
      ["০২. লগইন", "ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন। একবার লগইন করলে অ্যাপ বন্ধ করে খুললেও লগইন থাকবে।"],
      ["০৩. পয়েন্ট যোগ", "প্রোফাইল → ওয়ালেট → পয়েন্ট যোগ চাপুন। পেমেন্ট মেথড বাছাই করলে ফর্মের উপরে প্রয়োজনীয় নম্বর ও নির্দেশনা দেখাবে। সেই নির্দেশনা মেনে পরিমাণ ও ট্রানজ্যাকশন আইডি দিয়ে রিকোয়েস্ট পাঠান। অ্যাডমিন যাচাই করে Approve করলে আপনার পয়েন্ট যোগ হবে।"],
      ["০৪. টুর্নামেন্টে Join", "হোম থেকে গেম মোড বাছাই করুন, তারপর টুর্নামেন্ট খুলে Join করুন। আপনার Free Fire IGN দিন (টিম ম্যাচে সবার IGN, আর টিমের নাম চাইলে সেটাও)। পয়েন্ট যথেষ্ট থাকলে সাথে সাথে Join হবে এবং এন্ট্রি পয়েন্ট কাটবে। পয়েন্ট কম থাকলে আগে পয়েন্ট যোগ করুন। Join বাতিলের দরকার হলে অ্যাডমিন সাপোর্টে জানান।"],
      ["০৫. আমার ম্যাচ", "Join করা ম্যাচ আমার ম্যাচে (আসন্ন, লাইভ, সমাপ্ত) দেখা যাবে। রুমের তথ্য চাপলে রুম আইডি ও পাসওয়ার্ড দেখাবে। অ্যাডমিন প্রকাশ না করা পর্যন্ত ‘এখনো প্রকাশ হয়নি’ লেখা থাকবে।"],
      ["০৬. উত্তোলন", "প্রোফাইল → ওয়ালেট → উত্তোলন চাপুন। পেমেন্ট মেথড, পরিমাণ ও আপনার মোবাইল নম্বর দিয়ে রিকোয়েস্ট পাঠান। অ্যাডমিন Approve করলে তখন পয়েন্ট কমবে।"],
      ["০৭. রিকোয়েস্টের নিয়ম", "পয়েন্ট যোগ ও উত্তোলনের রিকোয়েস্ট একবার পাঠালে বাতিল বা এডিট করা যায় না। একটা রিকোয়েস্ট অপেক্ষমাণ থাকলে নতুন রিকোয়েস্ট পাঠানো যাবে না। বাতিল হলে কারণ ওয়ালেটের লেনদেনের ইতিহাসে দেখাবে। অ্যাডমিন নিজে পয়েন্ট বাড়ালে বা কমালে সেটা ওয়ালেট → সমন্বয়-এ দেখা যেতে পারে।"],
      ["০৮. সাহায্য লাগলে", "যেকোনো সমস্যায় অ্যাডমিন সাপোর্ট বাটন চাপুন।"]
    ],
    login: { title: "লগইন টিউটোরিয়াল", sub: "{app}-এ কীভাবে লগইন করবেন।", steps: [
      ["০১. ইমেইল ও পাসওয়ার্ড", "অ্যাকাউন্ট খোলার সময় যে ইমেইল ও পাসওয়ার্ড দিয়েছিলেন, সেটাই লিখুন।"],
      ["০২. চোখের বাটন", "পাসওয়ার্ড ঠিক লিখেছেন কি না দেখতে পাসওয়ার্ডের ডানের চোখের বাটন চাপুন।"],
      ["০৩. লগইন", "লগইন বাটন চাপুন। সফল হলে সরাসরি হোম পেজে যাবেন। একবার লগইন করলে অ্যাপ বন্ধ করে খুললেও লগইন থাকবে।"],
      ["০৪. অ্যাকাউন্ট না থাকলে", "অ্যাকাউন্ট খুলুন বাটন চেপে নতুন অ্যাকাউন্ট খুলুন।"],
      ["০৫. পাসওয়ার্ড ভুলে গেলে", "লগইন পেজে ‘পাসওয়ার্ড ভুলে গেছেন?’ চাপুন এবং অ্যাকাউন্টের ইমেইল দিন। ইমেইলে একটা লিংক আসবে (না পেলে Spam ফোল্ডার দেখুন)। লিংকে চেপে নতুন পাসওয়ার্ড দিন, তারপর সেই পাসওয়ার্ড দিয়ে লগইন করুন।"],
      ["০৬. লগইন না হলে", "ইমেইল ও পাসওয়ার্ড আবার মিলিয়ে দেখুন। তবুও না হলে নিচের অ্যাডমিন সাপোর্ট বাটনে জানান।"]
    ] },
    register: { title: "রেজিস্টার টিউটোরিয়াল", sub: "কীভাবে অ্যাকাউন্ট খুলবেন।", steps: [
      ["০১. ইউজারনেম", "৩ থেকে ২০ অক্ষরের মধ্যে হতে হবে। শুধু ইংরেজি অক্ষর, সংখ্যা ও আন্ডারস্কোর (_) চলবে। অন্য কারও নেওয়া ইউজারনেম নেওয়া যাবে না।"],
      ["০২. মোবাইল নম্বর", "১১ সংখ্যার বাংলাদেশি নম্বর দিন, 01 দিয়ে শুরু (যেমন 01XXXXXXXXX)।"],
      ["০৩. ইমেইল", "সঠিক ইমেইল দিন। লগইনের সময় এই ইমেইলই লাগবে।"],
      ["০৪. পাসওয়ার্ড", "কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন এবং মনে রাখুন। ঠিক লিখেছেন কি না দেখতে চোখের বাটন চাপুন।"],
      ["০৫. রেফারেল কোড", "কোনো বন্ধু আপনাকে ডেকে থাকলে নিচের রেফারেল কোড ঘরে তার ইউজারনেম লিখুন (ঐচ্ছিক)।"],
      ["০৬. রেজিস্টার", "রেজিস্টার বাটন চাপুন। অ্যাকাউন্ট তৈরি হলে সরাসরি হোম পেজে যাবেন।"],
      ["০৭. অ্যাকাউন্ট আগে থেকে থাকলে", "লগইন বাটন চেপে লগইন পেজে যান।"]
    ] }
  }
};
