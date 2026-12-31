// Player App (Firebase Auth + Firestore, Manual Admin Plan)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, deleteUser, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, getDocs, collection, query, where, onSnapshot,
  writeBatch, increment, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { TEXTS } from "./texts.js";
import { getLang, setLang, pick, PLACEHOLDERS, DEFAULT_NOTICE as NOTICE_I18N, DEFAULT_RULES as RULES_I18N, TUTORIAL } from "./i18n.js";
import { applyColors } from "./theme.js";
import { initInstall, setManifest } from "./install.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// অফলাইন ক্যাশ: দ্বিতীয়বার খুললে তালিকা সাথে সাথে আসে (না চললে সাধারণ মোডে)
let db;
try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch { db = getFirestore(app); }

// এই APK/অ্যাপের ভার্সন। Admin Panel-এ "সর্বনিম্ন ভার্সন" এর চেয়ে কম হলে Force Update স্ক্রিন আসে।
const APP_VERSION = "1.0.0";

const $ = id => document.getElementById(id);
const DEFAULT_SUPPORT = "https://dcxesp.blogspot.com/";
// Admin Panel-এ Game Mode বানানো না থাকলে এই ৪টা দেখায়
const DEFAULT_MODES = [
  { key: "battle-royale", name: "BATTLE ROYALE" },
  { key: "clash-squad", name: "CLASH SQUAD" },
  { key: "lone-wolf", name: "LONE WOLF" },
  { key: "free-match", name: "FREE MATCH" }
];

/* ---------- state ---------- */
let currentUser = null;
let profile = null;
let credits = 0;
let tournaments = [];              // Firestore থেকে
let joins = new Map();             // tournamentId -> join doc data
let requests = [];                 // wallet requests
let adjustments = [];              // Admin-এর হাতে Point সমন্বয় / রিফান্ড (Admin "দেখান" টিক দিলে)
let hasPending = false;
let currentMode = "";
let currentTournament = null;
let matchStatus = "upcoming";
let selectedAddMethod = "";
let selectedWithdrawMethod = "";
let formOpenedAt = 0;
let settingsCache = {};
let noticeOn = true;
let pub = {};                      // settings/public
let uiPublic = {};                 // লগইনের আগের পেজের লেখা (settings/public.uiTextPublic)
let uiApp = {};                    // বাকি পেজের লেখা (settings/app.uiText)
let ready = false;                 // প্রোফাইল পড়া শেষ, অ্যাপ দেখানো হয়েছে
let banInfo = null;                // Ban হলে { reason }
let tutorialReturn = "login";
let isStaff = false;               // Owner/Moderator (admins/{uid} আছে)
let staffChecked = false;
const defNotice = () => escapeHTML(NOTICE_I18N[getLang()]);
const defRules = () => RULES_I18N[getLang()];
let cachedName = ""; try { cachedName = localStorage.getItem("thbd-appname") || ""; } catch {}
let developerUrl = "";
let unsubs = [];
let registering = false;
let busy = false;
let notifAll = [], notifMine = [], replies = [];      // Admin-এর মেসেজ (সবার / আমার) ও Reply
const openThreads = new Set();
const drafts = new Map();
let lbTab = "top";
let lbData = { top: [], win: [] };
const likedSet = new Set();
const roomCache = new Map();       // tournamentId -> {roomId, roomPassword} | null
const openRooms = new Set();
const shownPass = new Set();

/* ---------- লেখা (Admin Panel → APP TEXT থেকে বদলানো যায়) ---------- */
const TEXT_DEFAULT = new Map(TEXTS.map(e => [e.k, e.d]));
function tx(key, vars) {
  const o = uiApp[key] !== undefined ? uiApp[key] : uiPublic[key];
  // "\u200b" = Admin ইচ্ছা করে ফাঁকা রেখেছে (ফাঁকাই দেখাবে)
  const raw = o === "\u200b" ? "" : (typeof o === "string" && o.trim()) ? o : pick(key, TEXT_DEFAULT.get(key) ?? key);
  const all = { app: appName(), ...(vars || {}) };
  return raw.replace(/\{(\w+)\}/g, (m, n) => (n in all ? String(all[n]) : ""));
}
function appName() { return String(pub.appName || "").trim() || cachedName || "Tournament App"; }
// পেজে বসানো স্থির লেখা: Admin-এর দেওয়া লেখা থাকলে সেটা, নইলে ডিফল্ট
function applyUiText() {
  for (const e of TEXTS) {
    if (!e.s) continue;
    const text = tx(e.k);
    document.querySelectorAll(e.s).forEach(el => { if (el.textContent !== text) el.textContent = text; });
  }
  PLACEHOLDERS.forEach(([sel, en, bn]) => { const el = document.querySelector(sel); if (el) el.placeholder = getLang() === "bn" ? bn : en; });
  const nm = appName();
  document.title = nm;
  if (cachedName) document.documentElement.classList.remove("nm-wait");
  document.querySelectorAll(".app-name-text").forEach(el => { if (el.textContent !== nm) el.textContent = nm; });
}

/* ---------- helpers ---------- */
function escapeHTML(str) {
  return String(str ?? "").replace(/[&<>"']/g, s => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[s]));
}

let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}

function confirmBox(msg) {
  return new Promise(resolve => {
    $("confirmText").textContent = msg;
    $("confirmModal").hidden = false;
    const done = v => {
      $("confirmModal").hidden = true;
      $("confirmYes").onclick = null;
      $("confirmNo").onclick = null;
      resolve(v);
    };
    $("confirmYes").onclick = () => done(true);
    $("confirmNo").onclick = () => done(false);
  });
}

function safeHttps(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.href : "";
  } catch { return ""; }
}

function authErrorMessage(err) {
  const map = {
    "auth/invalid-email": "m.auth.invalidEmail",
    "auth/user-not-found": "m.auth.badLogin",
    "auth/wrong-password": "m.auth.badLogin",
    "auth/invalid-credential": "m.auth.badLogin",
    "auth/invalid-login-credentials": "m.auth.badLogin",
    "auth/email-already-in-use": "m.auth.emailInUse",
    "auth/weak-password": "m.auth.weak",
    "auth/too-many-requests": "m.auth.tooMany",
    "auth/network-request-failed": "m.auth.offline",
    "auth/user-disabled": "m.auth.disabled"
  };
  return tx(map[err && err.code] || "m.auth.generic");
}

function setBusy(btn, on, label) {
  btn.disabled = on;
  if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || "PLEASE WAIT..."; }
  else if (btn.dataset.label) btn.textContent = btn.dataset.label;
}

/* ---------- auth screens ---------- */
function showScreen(name) {
  $("loginScreen").hidden = name !== "login";
  $("registerScreen").hidden = name !== "register";
  $("forgotScreen").hidden = name !== "forgot";
  $("loadingScreen").hidden = name !== "loading";
  $("publicTutorialScreen").hidden = name !== "tutorial";
  $("dashboardPage").hidden = name !== "app";
  window.scrollTo(0, 0);
}

document.querySelectorAll(".toggle-pass").forEach(btn => {
  btn.onclick = () => {
    const input = $(btn.dataset.target);
    const hidden = input.type === "password";
    input.type = hidden ? "text" : "password";
    btn.classList.toggle("shown", hidden);
    btn.setAttribute("aria-label", hidden ? "Hide password" : "Show password");
  };
});

$("goRegister").onclick = () => { $("loginError").textContent = ""; showScreen("register"); };
$("goLogin").onclick = () => { $("registerError").textContent = ""; showScreen("login"); };

// Forgot Password: ইমেইলে রিসেট লিংক যায় (Firebase পাঠায়)
let resetCooldown = false;
$("goForgot").onclick = () => {
  $("forgotEmail").value = $("loginEmail").value.trim();
  $("forgotMsg").textContent = "";
  showScreen("forgot");
};
$("forgotBack").onclick = () => showScreen("login");
$("forgotForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (resetCooldown) return;
  const email = $("forgotEmail").value.trim();
  const msg = $("forgotMsg");
  const btn = $("forgotButton");
  msg.textContent = "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = tx("m.login.email"); return; }

  setBusy(btn, true, tx("busy.send"));
  let sent = false;
  try {
    await sendPasswordResetEmail(auth, email);
    sent = true;
  } catch (ex) {
    // অ্যাকাউন্ট আছে কি না জানানো হয় না (নিরাপত্তা): না থাকলেও একই বার্তা
    if (ex && ex.code === "auth/user-not-found") sent = true;
    else msg.textContent = authErrorMessage(ex);
  }
  setBusy(btn, false);
  if (sent) {
    msg.textContent = tx("m.forgot.sent");
    resetCooldown = true;            // ৩০ সেকেন্ড পরপর আবার পাঠানো যাবে
    btn.disabled = true;
    setTimeout(() => { resetCooldown = false; btn.disabled = false; }, 30000);
  }
});

// লগইনের আগে Tutorial: নতুন ইউজার যেন আগেই বুঝতে পারে
$("loginTutorialBtn").onclick = () => { tutorialReturn = "login"; renderPublicTutorial("login"); showScreen("tutorial"); };
$("registerTutorialBtn").onclick = () => { tutorialReturn = "register"; renderPublicTutorial("register"); showScreen("tutorial"); };
$("backFromPublicTutorial").onclick = () => showScreen(tutorialReturn);

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;
  const err = $("loginError");
  err.textContent = "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = tx("m.login.email"); return; }
  if (!password) { err.textContent = tx("m.login.pass"); return; }

  setBusy($("loginButton"), true, tx("busy.login"));
  try {
    await signInWithEmailAndPassword(auth, email, password);
    $("loginForm").reset();
  } catch (ex) {
    err.textContent = authErrorMessage(ex);
  } finally {
    setBusy($("loginButton"), false);
  }
});

$("registerForm").addEventListener("submit", async e => {
  e.preventDefault();
  const username = $("regUsername").value.trim();
  const mobile = $("regMobile").value.trim();
  const email = $("regEmail").value.trim();
  const password = $("regPassword").value;
  const err = $("registerError");
  err.textContent = "";

  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) { err.textContent = tx("m.reg.username"); return; }
  if (!/^01[3-9]\d{8}$/.test(mobile)) { err.textContent = tx("m.reg.mobile"); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = tx("m.login.email"); return; }
  if (password.length < 8) { err.textContent = tx("m.reg.pass"); return; }
  const refRaw = pub.referOn === true ? $("regRefer").value.trim() : "";
  if (refRaw && !/^[A-Za-z0-9_]{3,20}$/.test(refRaw)) { err.textContent = tx("m.refer.bad"); return; }
  if (refRaw && refRaw.toLowerCase() === username.toLowerCase()) { err.textContent = tx("m.refer.self"); return; }

  setBusy($("registerButton"), true, tx("busy.create"));
  registering = true;
  let created = null;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    created = cred.user;
    const lower = username.toLowerCase();
    let referredBy = null;
    if (refRaw) {
      // রেফারেল কোড = রেফারকারীর Username; সাইন-ইন হওয়ার পরই দেখা যায়
      const rs = await getDoc(doc(db, "usernames", refRaw.toLowerCase()));
      if (!rs.exists()) { const e = new Error("refer"); e.referBad = true; throw e; }
      referredBy = rs.data().uid;
    }
    const batch = writeBatch(db);
    // username unique: usernames/{lower} শুধু একবারই তৈরি হতে পারে
    batch.set(doc(db, "usernames", lower), { uid: created.uid });
    batch.set(doc(db, "users", created.uid), {
      username, usernameLower: lower, mobile, email,
      credits: 0, createdAt: serverTimestamp(),
      ...(referredBy ? { referredBy } : {})
    });
    await batch.commit();
    $("registerForm").reset();
    try { localStorage.removeItem("thbd-ref"); } catch {}
    registering = false;
    handleAuth(auth.currentUser);
  } catch (ex) {
    registering = false;
    if (created) {
      // username আগেই নেওয়া থাকলে নতুন Auth অ্যাকাউন্ট মুছে দেওয়া হয়
      try { await deleteUser(created); } catch { try { await signOut(auth); } catch {} }
      err.textContent = ex && ex.referBad ? tx("m.refer.bad") : tx("m.reg.taken");
    } else {
      err.textContent = authErrorMessage(ex);
    }
    showScreen("register");
  } finally {
    setBusy($("registerButton"), false);
  }
});

async function doLogout() {
  stopSession();
  try { await signOut(auth); } catch {}
}
$("logoutBtn").onclick = doLogout;
$("profileLogout").onclick = doLogout;
$("gateLogout").onclick = doLogout;

/* ---------- session ---------- */
onAuthStateChanged(auth, user => {
  if (registering) return;
  handleAuth(user);
});

function handleAuth(user) {
  stopSession();
  if (!user) { currentUser = null; showScreen("login"); renderGate(); return; }
  currentUser = user;
  // প্রোফাইল পড়া না হওয়া পর্যন্ত Loading। Ban হলে অ্যাপ খোলার আগেই ধরা পড়ে।
  showScreen("loading");
  startSession(user);
}

let mainT = [], tLoaded = false;
const extraT = new Map(), extraAsked = new Set();
function mergeT() { return mainT.concat([...extraT.values()].filter(t => !mainT.some(m => m.id === t.id))); }
function fetchJoinedT() {
  joins.forEach((_, tid) => {
    if (extraAsked.has(tid) || mainT.some(m => m.id === tid)) return;
    extraAsked.add(tid);
    getDoc(doc(db, "tournaments", tid)).then(s => {
      if (!s.exists()) return;
      extraT.set(tid, { id: tid, ...s.data() });
      tournaments = mergeT();
      renderModeCounts(); renderMatches();
    }).catch(() => { extraAsked.delete(tid); });
  });
}
function stopSession() {
  mainT = []; tLoaded = false; extraT.clear(); extraAsked.clear();
  unsubs.forEach(u => { try { u(); } catch {} });
  unsubs = [];
  profile = null; credits = 0; tournaments = []; joins = new Map();
  requests = []; adjustments = []; hasPending = false; currentTournament = null;
  ready = false; popupDone = false; isStaff = false; staffChecked = false;
  notifAll = []; notifMine = []; replies = []; openThreads.clear();
  $("popupModal").hidden = true;
  roomCache.clear(); openRooms.clear(); shownPass.clear();
}

function listenError(label) {
  return e => {
    console.error(label, e);
    if (e && e.code === "unavailable") toast(tx("m.net"));
    if (label === "users") enterApp();      // প্রোফাইল না পড়া গেলেও অ্যাপ আটকে থাকবে না
  };
}

// প্রথমবার প্রোফাইল পড়া হলে অ্যাপ দেখানো হয় (Ban থাকলে নয়)
function enterApp() {
  if (ready || !currentUser) return;
  ready = true;
  showScreen("app");
  showPage("home");
  renderGate();
  maybeShowPopup();
}

function banAndLeave() {
  const reason = String((profile && profile.banReason) || "").trim();
  banInfo = { reason };
  stopSession();
  currentUser = null;
  signOut(auth).catch(() => {});
  showBanNotice();
  showScreen("login");
  renderGate();
}

function showBanNotice() {
  const box = $("banBox");
  if (!banInfo) { box.hidden = true; return; }
  $("banTitle").textContent = tx("ban.title");
  const p = $("banReason");
  p.textContent = banInfo.reason ? tx("ban.reason", { reason: banInfo.reason }) : "";
  p.hidden = !banInfo.reason;
  box.hidden = false;
}

function startSession(user) {
  const uid = user.uid;

  unsubs.push(onSnapshot(doc(db, "users", uid), snap => {
    profile = snap.exists() ? snap.data() : null;
    if (profile && profile.banned === true) { banAndLeave(); return; }
    banInfo = null;
    $("banBox").hidden = true;
    credits = profile && Number.isFinite(profile.credits) ? profile.credits : 0;
    renderProfile();
    renderWallet();
    enterApp();
  }, listenError("users")));

  // শুধু Upcoming ও Live পড়া হয় (Completed পুরনো ম্যাচ নয়): অ্যাপ দ্রুত চলে। নিজের Join করা বাকিগুলো আলাদা আনা হয়।
  unsubs.push(onSnapshot(query(collection(db, "tournaments"), where("status", "in", ["upcoming", "live"])), snap => {
    mainT = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    tLoaded = true;
    tournaments = mergeT();
    fetchJoinedT();
    $("tournamentCount").textContent = tournaments.filter(isAvailable).length;
    renderModeCounts();
    if (currentMode && !$("tournamentPage").hidden) renderTournaments();
    if (currentTournament && !$("tournamentDetailsPage").hidden) {
      currentTournament = tournaments.find(t => t.id === currentTournament.id) || currentTournament;
      renderDetails();
    }
    renderMatches();
  }, listenError("tournaments")));

  unsubs.push(onSnapshot(query(collection(db, "joins"), where("uid", "==", uid)), snap => {
    joins = new Map(snap.docs.map(d => [d.data().tournamentId, d.data()]));
    fetchJoinedT();
    renderMatches();
  }, listenError("joins")));

  unsubs.push(onSnapshot(query(collection(db, "walletRequests"), where("uid", "==", uid)), snap => {
    requests = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    requests.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
    renderHistory();
  }, listenError("walletRequests")));

  unsubs.push(onSnapshot(query(collection(db, "pointAdjustments"), where("uid", "==", uid)), snap => {
    adjustments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    adjustments.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
    renderAdjustments();
  }, listenError("pointAdjustments")));

  unsubs.push(onSnapshot(doc(db, "pendingLocks", uid), snap => {
    hasPending = snap.exists();
    $("pendingNote").hidden = !hasPending;
  }, listenError("pendingLocks")));

  getDoc(doc(db, "admins", uid)).then(s => { isStaff = s.exists(); }).catch(() => { isStaff = false; })
    .finally(() => { staffChecked = true; renderGate(); });

  unsubs.push(onSnapshot(query(collection(db, "notifications"), where("to", "==", "all")), snap => {
    notifAll = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderNotifs();
  }, listenError("notifications")));
  unsubs.push(onSnapshot(query(collection(db, "notifications"), where("to", "==", uid)), snap => {
    notifMine = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderNotifs();
  }, listenError("notifications")));
  unsubs.push(onSnapshot(query(collection(db, "msgReplies"), where("uid", "==", uid)), snap => {
    replies = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderNotifs();
  }, listenError("msgReplies")));

  loadSettings();
}

function ms(ts) { return ts && ts.toMillis ? ts.toMillis() : 0; }

// settings/app ডকুমেন্ট লাইভ শোনা হয়: Admin বদলালেই অ্যাপে বদলে যায়
function loadSettings() {
  unsubs.push(onSnapshot(doc(db, "settings", "app"), snap => {
    settingsCache = snap.exists() ? snap.data() : {};
    applySettings(settingsCache);
  }, e => console.warn("settings", e)));
}

function syncNotice() {
  const n = document.querySelector("#dashboardPage .notice");
  if (n) n.hidden = !noticeOn || !!$("dashboardPage").querySelector(".summary").hidden;
}
function applySettings(s) {
  uiApp = (s.uiText && typeof s.uiText === "object") ? s.uiText : {};
  developerUrl = safeHttps(s.developerUrl);
  $("developerLink").href = developerUrl || "#";

  noticeOn = s.noticeOn !== false;
  syncNotice();
  $("noticeText").innerHTML = (typeof s.noticeText === "string" && s.noticeText.trim())
    ? escapeHTML(s.noticeText).replace(/\n/g, "<br>") : defNotice();

  renderAppTutorial();
  $("rulesContent").innerHTML = (typeof s.rulesText === "string" && s.rulesText.trim())
    // লাইন "# " দিয়ে শুরু হলে heading, নইলে সাধারণ লাইন
    ? s.rulesText.split("\n").filter(l => l.trim()).map(l =>
      l.startsWith("# ") ? `<h3>${escapeHTML(l.slice(2))}</h3>` : `<p>${escapeHTML(l)}</p>`).join("")
    : defRules();

  // Payment method: Admin চাইলে কোনো method লুকাতে পারবে (enabled: false)
  const pm = s.paymentMethods || {};
  document.querySelectorAll(".method").forEach(b => {
    const info = pm[b.dataset.method] || {};
    b.hidden = info.enabled === false;
    const im = b.querySelector(".method-img");
    const u = safeHttps(info.thumb);
    if (im) {
      if (u) { if (im.getAttribute("src") !== u) im.src = u; im.onerror = () => { im.hidden = true; }; im.hidden = false; }
      else { im.hidden = true; im.removeAttribute("src"); }
    }
  });
  renderPayInfo("add");
  renderPayInfo("withdraw");

  $("leaderBtn").hidden = s.leaderboardOn !== true;
  $("totalBox").hidden = s.totalBoxOn === false;
  document.querySelector(".shortcut").classList.toggle("swap", s.rulesTutSwap === true);
  renderTutVideos();
  const rs = document.documentElement.style;
  const px = v => { v = Number(v); return Number.isFinite(v) && v >= 40 && v <= 1400 ? v + "px" : ""; };
  const setv = (k, v) => { if (v) rs.setProperty(k, v); else rs.removeProperty(k); };
  setv("--pw", px(s.payImgW)); setv("--ph", px(s.payImgH));
  setv("--pc", Number(s.payCols) === 1 ? "1" : "");
  renderModes();
  renderCommunity();
  applyUiText();
  refreshDynamicText();
  renderGate();
  maybeShowPopup();
}

// লেখা বদলালে যেগুলো JS দিয়ে বসে সেগুলো আবার আঁকা হয়
function refreshDynamicText() {
  renderProfile();
  renderHistory();
  renderAdjustments();
  renderMatches();
  if (currentMode && !$("tournamentPage").hidden) renderTournaments();
  if (currentTournament && !$("tournamentDetailsPage").hidden) renderDetails();
  $("selectedAddMethod").textContent = selectedAddMethod ? tx("wallet.selected", { method: selectedAddMethod }) : tx("wallet.selectMethod");
  $("selectedWithdrawMethod").textContent = selectedWithdrawMethod ? tx("wallet.selected", { method: selectedWithdrawMethod }) : tx("wallet.selectMethod");
  if (banInfo) showBanNotice();
}

/* ---------- Game Mode কার্ড (Admin Panel থেকে বানানো ও সাজানো) ---------- */
function activeModes() {
  const list = Array.isArray(settingsCache.gameModes) ? settingsCache.gameModes : null;
  if (list) {
    return list.filter(m => m && m.key && m.name && m.enabled !== false)
      .map(m => ({ key: String(m.key), name: String(m.name), image: safeHttps(m.image), color: m.color === true }));
  }
  const mi = settingsCache.modeImages || {};
  return DEFAULT_MODES.map(m => ({ ...m, image: safeHttps(mi[m.key]), color: false }));
}
function modeName(key) {
  const list = Array.isArray(settingsCache.gameModes) ? settingsCache.gameModes : DEFAULT_MODES;
  const m = list.find(x => x && x.key === key);
  return m ? String(m.name) : String(key || "").toUpperCase();
}

// সব কার্ডে একই মাপের (16:10) থাম্বনেইল। ছবির লিংক না থাকলে বা না খুললে নম্বর দেখায়।
function renderModes() {
  const grid = $("gameGrid");
  const modes = activeModes();
  grid.innerHTML = "";
  modes.forEach((m, i) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "game-card";
    card.dataset.mode = m.key;

    const thumb = document.createElement("div");
    thumb.className = "game-thumb" + (m.color ? " color" : "");
    const num = String(i + 1).padStart(2, "0");
    const placeholder = () => { thumb.innerHTML = `<span>${escapeHTML(num)}</span>`; };
    if (m.image) {
      const img = new Image();
      img.alt = ""; img.decoding = "async";
      img.onerror = placeholder;
      img.src = m.image;
      thumb.appendChild(img);
    } else placeholder();

    const name = document.createElement("strong");
    name.textContent = m.name;
    const small = document.createElement("small");
    small.textContent = tx("home.view");

    const foot = document.createElement("div");
    foot.className = "gc-foot";
    const side = document.createElement("span");
    side.className = "gc-side";
    side.innerHTML = `<i class="gc-dot">🟢</i><b class="gc-n" data-gc="${escapeHTML(m.key)}">0</b>`;
    foot.append(small, side);
    card.append(thumb, name, foot);
    card.onclick = () => {
      currentMode = m.key;
      $("selectedGameMode").textContent = m.name;
      renderTournaments();
      showPage("tournament");
    };
    grid.appendChild(card);
  });
  renderModeCounts();
}

/* ---------- COMMUNITY GROUP (Expand হয়; ক্লিকে সরাসরি লিংকে যায়) ---------- */
const LINK_ICON = '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
function renderCommunity() {
  const list = (Array.isArray(settingsCache.communityLinks) ? settingsCache.communityLinks : [])
    .map(c => ({ name: String((c && c.name) || "").trim(), url: safeHttps(c && c.url), on: !(c && c.enabled === false),
      img: safeHttps(c && c.img), w: Math.min(600, Math.max(0, Number(c && c.w) || 0)), h: Math.min(600, Math.max(0, Number(c && c.h) || 0)) }))
    .filter(c => c.on && c.url && c.name);
  const sec = $("communitySection");
  sec.hidden = list.length === 0;
  const box = $("communityList");
  box.innerHTML = list.map(c => c.img
    ? `<a class="comm-img" href="${escapeHTML(c.url)}" target="_blank" rel="noopener" aria-label="${escapeHTML(c.name)}"><img src="${escapeHTML(c.img)}" alt="${escapeHTML(c.name)}" referrerpolicy="no-referrer" style="${c.w ? `width:${c.w}px;` : ""}${c.h ? `height:${c.h}px;` : ""}"></a>`
    : `<a class="support-link" href="${escapeHTML(c.url)}" target="_blank" rel="noopener">${LINK_ICON}<span>${escapeHTML(c.name)}</span><span>↗</span></a>`).join("");
  if (!list.length) { box.hidden = true; $("communityToggle").setAttribute("aria-expanded", "false"); }
}
$("communityToggle").onclick = () => {
  const open = $("communityList").hidden;
  $("communityList").hidden = !open;
  $("communityToggle").setAttribute("aria-expanded", open ? "true" : "false");
};

// Payment Method বক্স: মিনি নোটিশ (সবসময়) + বাছাই করা method-এর নম্বর ও নোটিশ
function renderPayInfo(section) {
  const method = section === "add" ? selectedAddMethod : selectedWithdrawMethod;
  const mini = String(settingsCache[section + "MiniNotice"] || "").trim();
  const info = (settingsCache.paymentMethods || {})[method] || {};
  const number = section === "add" && method ? String(info.number || "").trim() : "";
  // Add Point ও Withdraw-এর নোটিশ আলাদা: addNotice / withdrawNotice
  const notice = method ? String(info[section === "add" ? "addNotice" : "withdrawNotice"] || "").trim() : "";

  const miniEl = $(section + "MiniNotice");
  miniEl.textContent = mini;
  miniEl.hidden = !mini;

  if (section === "add") {
    $("addNumberRow").hidden = !number;
    $("addNumberLabel").textContent = tx("wallet.numberOf", { method });
    $("addNumber").textContent = number;
  }
  const noticeEl = $(section + "PayNotice");
  noticeEl.textContent = notice;
  noticeEl.hidden = !notice;

  const detail = $(section + "PayDetail");
  detail.hidden = !(number || notice);
  detail.classList.toggle("sep", !miniEl.hidden);
  $(section + "PayInfo").hidden = miniEl.hidden && detail.hidden;
}

$("copyAddNumber").onclick = () => copyText($("addNumber").textContent);
$("developerLink").addEventListener("click", e => {
  if (!developerUrl) { e.preventDefault(); toast(tx("m.devLink")); }
});

/* ---------- Popup: প্রতিবার অ্যাপ খুলে Home-এ ঢুকলে একবার দেখায় (Admin যে লিংক দেয় সেটাই) ---------- */
let popupDone = false;
function maybeShowPopup() {
  const p = settingsCache.popup;
  if (!ready || popupDone || !p || p.enabled !== true) return;
  if (!$("gateScreen").hidden || !$("popupModal").hidden) return;
  if (!String(p.title || "").trim() && !String(p.text || "").trim() && !safeHttps(p.link)) return;
  popupDone = true;
  $("popupTitle").textContent = String(p.title || "");
  $("popupTitle").hidden = !String(p.title || "").trim();
  $("popupText").textContent = String(p.text || "");
  $("popupText").hidden = !String(p.text || "").trim();
  const lk = $("popupLink"), u = safeHttps(p.link);
  lk.hidden = !u;
  if (u) { lk.href = u; lk.textContent = String(p.btn || "").trim() || "OPEN"; }
  $("popupModal").hidden = false;
}
$("popupOk").onclick = () => { $("popupModal").hidden = true; };
$("popupLink").onclick = () => { setTimeout(() => { $("popupModal").hidden = true; }, 50); };

/* ---------- Maintenance / Force Update স্ক্রিন ---------- */
function versionLess(a, b) {
  const pa = String(a).split(".").map(n => parseInt(n, 10) || 0);
  const pb = String(b).split(".").map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x < y;
  }
  return false;
}
function renderGate() {
  const needUpdate = pub.forceUpdate === true && String(pub.minVersion || "").trim() && versionLess(APP_VERSION, pub.minVersion);
  const maint = pub.maintenance === true && !!currentUser && ready && !(staffChecked && isStaff);
  $("staffBar").hidden = !(pub.maintenance === true && isStaff && !!currentUser);
  const gate = $("gateScreen");
  const show = needUpdate || maint;
  gate.hidden = !show;
  document.body.classList.toggle("gated", show);
  if (!show) return;

  if (needUpdate) {
    $("gateTitle").textContent = tx("update.title");
    $("gateText").textContent = String(pub.updateText || "").trim() || tx("update.text");
    const url = safeHttps(pub.updateUrl);
    const a = $("gateAction");
    a.hidden = !url;
    if (url) { a.href = url; a.textContent = tx("update.button"); }
  } else {
    $("gateTitle").textContent = tx("maint.title");
    $("gateText").textContent = String(pub.maintenanceText || "").trim() || tx("maint.text");
    $("gateAction").hidden = true;
  }
  $("gateLogout").hidden = !currentUser;
}

// settings/public: লগইন ছাড়াও পড়া যায়
function listenPublic() {
  onSnapshot(doc(db, "settings", "public"), snap => {
    pub = snap.exists() ? snap.data() : {};
    document.documentElement.classList.remove("nm-wait");
    applyColors(pub.colors);
    try { localStorage.setItem("thbd-colors", JSON.stringify(pub.colors || {})); } catch {}
    uiPublic = (pub.uiTextPublic && typeof pub.uiTextPublic === "object") ? pub.uiTextPublic : {};
    if (String(pub.appName || "").trim()) { cachedName = String(pub.appName).trim(); try { localStorage.setItem("thbd-appname", cachedName); } catch {} }
    const support = safeHttps(pub.supportUrl) || DEFAULT_SUPPORT;
    ["supportLink", "publicSupportLink", "banSupport", "gateSupport"].forEach(id => { $(id).href = support; });
    publicVideos = {
      login: safeHttps(pub.loginTutorialVideoUrl),
      register: safeHttps(pub.registerTutorialVideoUrl)
    };
    renderPublicTutorial(tutorialReturn);

    // লগইনের পরের Tutorial পেজের ভিডিও
    const vid = safeHttps(pub.tutorialVideoUrl);
    setVideo("tutorialEmbed", "tutorialVideoLink", "videoUnavailable", vid);
    document.querySelectorAll(".lang-btn").forEach(b => { b.hidden = pub.langBtnPlayer === false; });
    document.querySelectorAll(".theme-btn").forEach(b => { b.hidden = pub.themeBtnOn === false; });
    try { localStorage.setItem("thbd-theme-off", pub.themeBtnOn === false ? "1" : "0"); } catch {}
    if (pub.themeBtnOn === false && currentTheme() !== "light") applyTheme("light", false);
    $("loginTutorialBtn").hidden = pub.loginTutBtnOn === false;
    $("registerTutorialBtn").hidden = pub.registerTutBtnOn === false;
    applyBrand(pub);
    const ic = safeHttps(pub.installIcon);
    try { localStorage.setItem("thbd-insicon", ic || ""); } catch {}
    setManifest(appName(), ic);
    try { localStorage.setItem("thbd-ins-on", pub.installPopupPlayer === true ? "1" : "0"); } catch {}

    renderLegal();
    renderRegisterRefer();
    renderShare();
    applyUiText();
    refreshDynamicText();
    renderGate();
    maybeShowPopup();
  }, e => console.warn("settings/public", e));
}

// Home-এর উপরে লোগো + নামের সাইজ (Admin: APP NAME)
function applyBrand(b) {
  const rs = document.documentElement.style;
  const num = (v, lo, hi) => { v = Number(v); return Number.isFinite(v) && v >= lo && v <= hi ? v : 0; };
  const lg = $("appLogo"), u = safeHttps(b.logoUrl);
  if (u) { if (lg.getAttribute("src") !== u) lg.src = u; lg.onerror = () => { lg.hidden = true; }; lg.hidden = false; }
  else { lg.hidden = true; lg.removeAttribute("src"); }
  const ls = num(b.logoSize, 20, 120), ns = num(b.nameSize, 12, 40);
  if (ls) rs.setProperty("--lgsz", ls + "px"); else rs.removeProperty("--lgsz");
  if (ns) rs.setProperty("--nmsz", ns + "px"); else rs.removeProperty("--nmsz");
  const sh = b.logoShape === "round" ? "50%" : b.logoShape === "half" ? "25%" : "0";
  rs.setProperty("--lgrad", sh);
}
const stepsHTML = steps => steps.map(([t, d]) => `<h3>${escapeHTML(t)}</h3><p>${escapeHTML(d)}</p>`).join("");
function customTutorial() {
  const t = String(settingsCache.tutorialText || "").trim();
  if (!t) return null;
  const steps = []; let cur = null;
  t.split("\n").forEach(l => {
    if (l.startsWith("# ")) { cur = [l.slice(2).trim(), ""]; steps.push(cur); }
    else if (l.trim()) { if (!cur) { cur = ["", ""]; steps.push(cur); } cur[1] += (cur[1] ? "\n" : "") + l.trim(); }
  });
  return steps.length ? steps : null;
}
function renderAppTutorial() { $("tutorialContent").innerHTML = stepsHTML(customTutorial() || TUTORIAL[getLang()].app); }
renderAppTutorial();

// ভিডিও লিংক অ্যাপের ভেতরেই চলে (YouTube / Facebook / Vimeo / সরাসরি ভিডিও ফাইল); চিনতে না পারলে আগের মতো লিংক
function embedInfo(u) {
  if (!u) return null;
  let x; try { x = new URL(u); } catch { return null; }
  const h = x.hostname.replace(/^www\.|^m\./, "");
  let id = "";
  if (h === "youtu.be") id = x.pathname.slice(1).split("/")[0];
  else if (h.endsWith("youtube.com") || h.endsWith("youtube-nocookie.com")) {
    if (x.pathname === "/watch") id = x.searchParams.get("v") || "";
    else { const m = x.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{6,})/); if (m) id = m[2]; }
  }
  if (id && /^[\w-]{6,}$/.test(id)) return { type: "frame", src: "https://www.youtube.com/embed/" + id + "?rel=0&playsinline=1" };
  if (h.endsWith("facebook.com") || h === "fb.watch") return { type: "frame", src: "https://www.facebook.com/plugins/video.php?show_text=false&href=" + encodeURIComponent(u) };
  if (h === "vimeo.com") { const m = x.pathname.match(/(\d{4,})/); if (m) return { type: "frame", src: "https://player.vimeo.com/video/" + m[1] }; }
  if (h === "player.vimeo.com") return { type: "frame", src: u };
  if (/\.(mp4|webm|ogg|m3u8)$/i.test(x.pathname)) return { type: "video", src: u };
  return null;
}
function setVideo(boxId, linkId, noneId, url) {
  const box = $(boxId), link = $(linkId), none = $(noneId);
  const info = embedInfo(url);
  none.hidden = !!url;
  link.hidden = !url || !!info;
  if (url) link.href = url;
  if (box.dataset.src === (info ? info.src : "")) { box.hidden = !info; return; }
  box.dataset.src = info ? info.src : "";
  box.innerHTML = "";
  box.hidden = !info;
  if (!info) return;
  if (info.type === "video") {
    const v = document.createElement("video");
    v.controls = true; v.playsInline = true; v.preload = "metadata"; v.src = info.src;
    box.appendChild(v);
  } else {
    const f = document.createElement("iframe");
    f.src = info.src; f.loading = "lazy"; f.allowFullscreen = true;
    f.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
    f.referrerPolicy = "strict-origin-when-cross-origin";
    box.appendChild(f);
  }
}
let tutSel = 0;
function fillEmbed(box, url) {
  const info = embedInfo(url);
  box.innerHTML = "";
  if (!info) {
    if (url) { const a = document.createElement("a"); a.className = "video-link"; a.href = url; a.target = "_blank"; a.rel = "noopener"; a.textContent = "WATCH VIDEO ↗"; box.appendChild(a); }
    return;
  }
  if (info.type === "video") {
    const v = document.createElement("video");
    v.controls = true; v.playsInline = true; v.preload = "metadata"; v.src = info.src; box.appendChild(v);
  } else {
    const f = document.createElement("iframe");
    f.src = info.src; f.loading = "lazy"; f.allowFullscreen = true;
    f.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
    f.referrerPolicy = "strict-origin-when-cross-origin";
    box.appendChild(f);
  }
}
function tutVideoList() {
  return (Array.isArray(settingsCache.tutVideos) ? settingsCache.tutVideos : [])
    .map(v => ({ title: String((v || {}).title || "").trim(), btn: String((v || {}).btn || "").trim(), url: safeHttps((v || {}).url) }))
    .filter(v => v.url && (v.title || v.btn));
}
function renderTutVideos() {
  const list = tutVideoList();
  $("tutVids").hidden = !list.length;
  $("tutOldVideo").hidden = list.length > 0;
  if (!list.length) return;
  if (tutSel >= list.length) tutSel = 0;
  $("tutTabs").innerHTML = list.map((v, i) => `<button type="button" data-i="${i}" class="${i === tutSel ? "active" : ""}">${escapeHTML(v.btn || v.title)}</button>`).join("");
  const v = list[tutSel];
  const key = v.url;
  const wrap = $("tutItems");
  if (wrap.dataset.key !== key) {
    wrap.dataset.key = key;
    wrap.innerHTML = `<div class="tut-item"><h3></h3><div class="video-embed"></div></div>`;
    fillEmbed(wrap.querySelector(".video-embed"), v.url);
  }
  wrap.querySelector("h3").textContent = v.title || v.btn;
}
$("tutTabs").addEventListener("click", e => {
  const b = e.target.closest("button[data-i]");
  if (!b) return;
  tutSel = Number(b.dataset.i) || 0;
  renderTutVideos();
});
let publicVideos = { login: "", register: "" };
function renderPublicTutorial(kind) {
  const T = TUTORIAL[getLang()];
  const t = T[kind] || T.login;
  const vid = publicVideos[kind] || "";
  $("publicTutorialTitle").textContent = t.title;
  $("publicTutorialSub").textContent = t.sub.replace("{app}", appName());
  $("publicTutorialContent").innerHTML = stepsHTML(t.steps);
  setVideo("publicEmbed", "publicVideoLink", "publicVideoUnavailable", vid);
}
renderPublicTutorial("login");

/* ---------- navigation ---------- */
const PAGES = ["matchesPage", "profilePage", "walletPage", "tournamentPage",
  "tournamentDetailsPage", "confirmationPage", "rulesPage", "tutorialPage", "notifPage", "leaderPage", "badgesPage"];
const PAGE_MAP = {
  matches: "matchesPage", profile: "profilePage", wallet: "walletPage",
  tournament: "tournamentPage", details: "tournamentDetailsPage",
  confirmation: "confirmationPage", rules: "rulesPage", tutorial: "tutorialPage",
  notif: "notifPage", leader: "leaderPage", badges: "badgesPage"
};

function showPage(page) {
  PAGES.forEach(id => { $(id).hidden = true; });
  const home = page === "home";
  const root = $("dashboardPage");
  root.querySelector(".summary").hidden = !home;
  root.querySelector(".game-section").hidden = !home;
  root.querySelector(".shortcut").hidden = !home;
  // Notice, উপরের Theme ও Logout বাটন শুধু Home পেজে দেখাবে
  root.querySelector(".notice").hidden = !home || !noticeOn;
  root.querySelector(".top-actions").hidden = !home;
  clearMethods();
  if (PAGE_MAP[page]) $(PAGE_MAP[page]).hidden = false;

  const navPage = ["wallet", "notif", "leader", "badges"].includes(page) ? "profile"
    : ["tournament", "details", "confirmation", "rules", "tutorial"].includes(page) ? "home" : page;
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.page === navPage));
  document.querySelectorAll(".wallet-page").forEach(s => { s.hidden = true; });
  ["addCreditBtn", "withdrawCreditBtn", "adjustBtn"].forEach(id => $(id).classList.remove("active"));
  window.scrollTo(0, 0);
}

document.querySelectorAll(".nav-item").forEach(btn => {
  btn.onclick = () => {
    showPage(btn.dataset.page);
    if (btn.dataset.page === "matches") renderMatches();
    if (btn.dataset.page === "profile") { renderProfile(); renderWallet(); }
  };
});

/* ---------- tournaments ---------- */
// শুরুর সময় পার হলে (startAt বা date+time) টুর্নামেন্ট নিজে LIVE দেখায় ও Join বন্ধ হয়
function isAvailable(t) {
  return t.active !== false && (t.status || "upcoming") === "upcoming" && !isStarted(t);
}
const isJoinable = isAvailable;
function startAtMs(t) { return t.startAt && t.startAt.toMillis ? t.startAt.toMillis() : startMs(t); }
function isStarted(t) { const v = startAtMs(t); return v !== null && v <= Date.now(); }
function effStatus(t) { const st = t.status || "upcoming"; return st === "upcoming" && isStarted(t) ? "live" : st; }
// LIVE হওয়ার ঠিক ৫ মিনিট পর ম্যাচ Player App-এর তালিকা থেকে নিজে লুকিয়ে যায় (My Matches-এ থাকে)
const LIVE_HIDE_MS = 5 * 60000;
function isExpiredLive(t) {
  if (effStatus(t) !== "live") return false;
  const v = startAtMs(t);
  return v !== null && Date.now() >= v + LIVE_HIDE_MS;
}
function isListed(t) { return t.active !== false && ["upcoming", "live"].includes(effStatus(t)) && !isExpiredLive(t); }
function renderModeCounts() {
  document.querySelectorAll(".gc-n[data-gc]").forEach(el => {
    el.textContent = tournaments.filter(t => t.mode === el.dataset.gc && isListed(t)).length;
  });
}
let expN = -1;
function tickExpiry() {
  const n = tournaments.filter(isExpiredLive).length * 1000 + tournaments.filter(isCompletedGone).length;
  if (expN !== -1 && n !== expN) refreshTournamentViews();
  expN = n;
}
function slotBar(t) {
  const n = Math.max(1, Number(t.slots || 0));
  return `<div class="slotbar${isFull(t) ? " full" : ""}"><i style="width:${Math.min(100, Math.round(Number(t.joinedCount || 0) / n * 100))}%"></i></div>`;
}
function isFull(t) { return Number(t.joinedCount || 0) >= Number(t.slots || 0); }

// Type থেকে IGN ঘরের সংখ্যা: SOLO=1, DUO=2, "N VS N" = N (1 থেকে 10)
function ignCount(type) {
  const k = String(type || "").trim().toUpperCase();
  if (k === "DUO") return 2;
  const m = /^(\d{1,2}) VS (\d{1,2})$/.exec(k);
  if (m) { const n = Number(m[1]); if (n >= 1 && n <= 10) return n; }
  return 1;
}

/* ---------- Countdown (বাংলাদেশ সময় +06:00 ধরে) ---------- */
function startMs(t) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(t.time || "").trim());
  if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(String(t.date || ""))) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  const v = Date.parse(`${t.date}T${String(h).padStart(2, "0")}:${m[2]}:00+06:00`);
  return Number.isFinite(v) ? v : null;
}
const p2 = n => String(n).padStart(2, "0");
function cdParts(target) {
  let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const mi = Math.floor(s / 60); s -= mi * 60;
  return [d, h, mi, s];
}
function cdHTML(t) {
  const target = startAtMs(t);
  if (target === null) return "";
  if (target <= Date.now()) return `<div class="countdown started" data-cd="${target}">${escapeHTML(tx("c.started"))}</div>`;
  const [d, h, m, s] = cdParts(target);
  const cell = (v, k) => `<div><strong>${p2(v)}</strong><span>${escapeHTML(tx(k))}</span></div>`;
  return `<div class="countdown" data-cd="${target}">${cell(d, "c.days")}${cell(h, "c.hrs")}${cell(m, "c.min")}${cell(s, "c.sec")}</div>`;
}
function refreshTournamentViews() {
  renderModeCounts();
  $("tournamentCount").textContent = tournaments.filter(isAvailable).length;
  if (currentMode && !$("tournamentPage").hidden) renderTournaments();
  if (currentTournament && !$("tournamentDetailsPage").hidden) renderDetails();
  renderMatches();
}
function tickCountdowns() {
  let flipped = false;
  document.querySelectorAll(".countdown[data-cd]").forEach(el => {
    const target = Number(el.dataset.cd);
    if (target <= Date.now()) {
      if (!el.classList.contains("started")) { el.className = "countdown started"; el.textContent = tx("c.started"); flipped = true; }
      return;
    }
    const parts = cdParts(target);
    const strongs = el.querySelectorAll("strong");
    parts.forEach((v, i) => { if (strongs[i] && strongs[i].textContent !== p2(v)) strongs[i].textContent = p2(v); });
  });
  if (flipped) refreshTournamentViews();
  tickExpiry();
}
setInterval(tickCountdowns, 1000);

function rewardsHTML(t) {
  const list = (Array.isArray(t.rewards) ? t.rewards : [])
    .filter(r => r && Number.isFinite(Number(r.pos)) && String(r.reward || "").trim())
    .sort((a, b) => Number(a.pos) - Number(b.pos));
  const pk = String(t.perKill || "").trim();
  if (!list.length && !pk) return "";
  return `<div class="reward-box"><h3>${escapeHTML(tx("t.rewards"))}</h3>${
    list.map(r => `<div class="reward-row"><span>#${Number(r.pos)}</span><strong>${escapeHTML(r.reward)}</strong></div>`).join("")}${
    pk ? `<div class="reward-row perkill"><span>${escapeHTML(tx("t.perKill"))}</span><strong>${escapeHTML(pk)}</strong></div>` : ""}</div>`;
}

// Admin যে ক্রমে সাজিয়েছে (order) সেই ক্রমে; না সাজালে আগের ক্রম
const ordV = t => (typeof t.order === "number" ? t.order : 1e12);
const rankV = t => { const m = /#\s*(\d+)/.exec(String(t.title || "")); return m ? Number(m[1]) : 1e9; };
const tTitle = t => (String(t.title || "").trim() ? `<small class="t-no">${escapeHTML(String(t.title).trim())}</small> ` : "");
function renderTournaments() {
  const list = tournaments.filter(t => t.mode === currentMode && isListed(t)).sort((a, b) => rankV(a) - rankV(b) || ordV(a) - ordV(b));
  $("tournamentList").innerHTML = !tLoaded
    ? `<div class="tournament-card skel"><i></i><i></i><i></i><i></i></div><div class="tournament-card skel"><i></i><i></i><i></i><i></i></div>`
    : list.length
    ? list.map(t => `
<div class="tournament-card">
<h2>${tTitle(t)}${escapeHTML(t.name)}${t.matchId ? ` <span class="mid">ID ${escapeHTML(t.matchId)}</span>` : ""}${effStatus(t) === "live" ? ` <span class="live-tag">${escapeHTML(tx("t.live"))}</span>` : ""}</h2>
<div class="tournament-data"><span>${escapeHTML(tx("t.type"))}</span><strong>${escapeHTML(t.type)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.slots"))}</span><strong>${Number(t.joinedCount || 0)} / ${Number(t.slots || 0)}</strong></div>
${slotBar(t)}
<div class="tournament-data"><span>${escapeHTML(tx("t.fee"))}</span><strong>${Number(t.fee || 0)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.prize"))}</span><strong>${escapeHTML(t.prize ?? 0)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.date"))}</span><strong>${escapeHTML(t.date)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.time"))}</span><strong>${escapeHTML(t.time)}</strong></div>
${cdHTML(t)}
<button data-id="${escapeHTML(t.id)}" class="viewTournament">${escapeHTML(tx("t.view"))}</button>
</div>`).join("")
    : `<div class="empty-matches"><p>${escapeHTML(tx("t.none"))}</p></div>`;
}

$("tournamentList").addEventListener("click", e => {
  const btn = e.target.closest(".viewTournament");
  if (!btn) return;
  currentTournament = tournaments.find(t => t.id === btn.dataset.id) || null;
  renderDetails();
  showPage("details");
});

function renderDetails() {
  const t = currentTournament;
  if (!t) return;
  $("tournamentDetails").innerHTML = `
<div class="tournament-data"><span>${escapeHTML(tx("t.name"))}</span><strong>${tTitle(t)}${escapeHTML(t.name)}${effStatus(t) === "live" ? ` <span class="live-tag">${escapeHTML(tx("t.live"))}</span>` : ""}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.type"))}</span><strong>${escapeHTML(t.type)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.slots"))}</span><strong>${Number(t.joinedCount || 0)} / ${Number(t.slots || 0)}</strong></div>
${slotBar(t)}
<div class="tournament-data"><span>${escapeHTML(tx("t.fee"))}</span><strong>${Number(t.fee || 0)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.prize"))}</span><strong>${escapeHTML(t.prize ?? 0)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.date"))}</span><strong>${escapeHTML(t.date)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.time"))}</span><strong>${escapeHTML(t.time)}</strong></div>
${cdHTML(t)}
${rewardsHTML(t)}`;

  const btn = $("joinNowBtn");
  if (joins.has(t.id)) { btn.disabled = false; btn.textContent = tx("t.myMatches"); }
  else if (isStarted(t) || effStatus(t) !== "upcoming") { btn.disabled = true; btn.textContent = tx("t.closed"); }
  else if (isFull(t)) { btn.disabled = true; btn.textContent = tx("t.full"); }
  else { btn.disabled = false; btn.textContent = tx("t.join"); }
}

$("joinNowBtn").onclick = () => {
  const t = currentTournament;
  if (t && joins.has(t.id)) {
    const st = effStatus(t);
    matchStatus = ["upcoming", "live", "completed"].includes(st) ? st : "upcoming";
    document.querySelectorAll(".match-tab").forEach(b => b.classList.toggle("active", b.dataset.status === matchStatus));
    showPage("matches");
    renderMatches();
    return;
  }
  if (!t || joins.has(t.id) || isFull(t) || !isJoinable(t)) return;
  const fee = Number(t.fee || 0);
  $("confirmationDetails").innerHTML = `
<p>${escapeHTML(t.name)} (${escapeHTML(t.type)})</p>
<p>${escapeHTML(tx("j.entry", { fee }))}</p>
<p>${escapeHTML(tx("j.available", { points: credits }))}</p>
${credits < fee ? `<p><strong>${escapeHTML(tx("j.insufficient"))}</strong></p>` : ""}`;

  const n = ignCount(t.type);
  const team = t.teamName === true
    ? `<label for="teamNameInput">${escapeHTML(tx("j.teamLabel"))}</label>
<input id="teamNameInput" maxlength="30" placeholder="${escapeHTML(tx("j.teamHint"))}" autocomplete="off" spellcheck="false">` : "";
  $("ignFields").innerHTML = team + Array.from({ length: n }, (_, i) => `
<label for="ign${i}">${escapeHTML(n > 1 ? tx("j.playerIgn", { n: i + 1 }) : tx("j.yourIgn"))}</label>
<input id="ign${i}" class="ign-input" maxlength="30" placeholder="${escapeHTML(tx("j.ignHint"))}" autocomplete="off" autocapitalize="off" spellcheck="false">`).join("");
  renderJoinRules(t);
  showPage("confirmation");
  setTimeout(checkRulesScroll, 80);
};

/* ---------- Join-এর আগে ম্যাচের Rules পড়ে "I'm Agree" ---------- */
let joinRulesOn = false;
function joinRulesText(t) {
  const own = String(t.rules || "").trim();
  return own || String(settingsCache.rulesText || "").trim();
}
function syncJoinBtn() {
  $("confirmJoinBtn").disabled = busy || (joinRulesOn && !$("joinAgree").checked);
}
function renderJoinRules(t) {
  const txt = joinRulesText(t);
  joinRulesOn = !!txt;
  $("joinRules").hidden = !txt;
  const ag = $("joinAgree");
  ag.checked = false; ag.disabled = false;
  $("joinRulesTitle").textContent = tx("j.rulesTitle");
  $("joinAgreeText").textContent = tx("j.agree");
  $("joinRulesBox").innerHTML = txt ? txt.split("\n").filter(l => l.trim()).map(l =>
    l.startsWith("# ") ? `<h3>${escapeHTML(l.slice(2))}</h3>` : `<p>${escapeHTML(l)}</p>`).join("") : "";
  $("joinRulesBox").scrollTop = 0;
  syncJoinBtn();
}
function checkRulesScroll() {
  const b = $("joinRulesBox");
  return;
}
$("joinRulesBox").addEventListener("scroll", checkRulesScroll);
$("joinAgree").onchange = syncJoinBtn;

function deniedMessage(okKey) {
  return pub.maintenance === true ? tx(okKey) : null;
}

$("confirmJoinBtn").onclick = async () => {
  const t = currentTournament;
  if (!t || !currentUser || busy) return;

  const fee = Number(t.fee || 0);
  if (joins.has(t.id)) { toast(tx("m.join.already")); return; }
  if (!isJoinable(t)) { toast(tx("m.join.closed")); return; }
  if (isFull(t)) { toast(tx("m.join.full")); return; }
  if (credits < fee) { toast(tx("m.join.noPoints")); return; }
  if (joinRulesOn && !$("joinAgree").checked) { toast(tx("j.agreeFirst")); return; }

  // Team Name (Admin টুর্নামেন্টে সুইচ ON করলে বাধ্যতামূলক)
  let teamName = "";
  if (t.teamName === true) {
    teamName = ($("teamNameInput").value || "").trim();
    if (teamName.length < 2 || teamName.length > 30 || /[\u0000-\u001F\u007F]/.test(teamName)) { toast(tx("m.join.team")); return; }
  }

  // IGN: Unicode অক্ষর ও চিহ্ন অপরিবর্তিত থাকে, শুধু দুই পাশের ফাঁকা বাদ যায়
  const igns = [...document.querySelectorAll(".ign-input")].map(i => i.value.trim());
  if (igns.some(v => !v)) { toast(tx("m.join.allIgn")); return; }
  if (igns.some(v => v.length > 30 || /[\u0000-\u001F\u007F]/.test(v))) { toast(tx("m.join.badIgn")); return; }
  if (new Set(igns.map(v => v.toLowerCase())).size !== igns.length) { toast(tx("m.join.dupIgn")); return; }

  const ok = await confirmBox(tx("m.join.confirm", { name: t.name, fee }));
  if (!ok) return;

  busy = true;
  setBusy($("confirmJoinBtn"), true, tx("busy.join"));
  try {
    const uid = currentUser.uid;
    const batch = writeBatch(db);
    const joinData = { uid, tournamentId: t.id, ign: igns, fee, createdAt: serverTimestamp() };
    if (t.teamName === true) joinData.teamName = teamName;
    const myBadge = (profile || {}).badge;
    if (myBadge && isUnlocked(myBadge)) joinData.badge = myBadge;
    batch.set(doc(db, "joins", t.id + "_" + uid), joinData);
    batch.update(doc(db, "users", uid), { credits: increment(-fee), lastJoin: t.id });
    batch.update(doc(db, "tournaments", t.id), { joinedCount: increment(1) });
    await batch.commit();
    toast(tx("m.join.ok"));
    matchStatus = "upcoming";
    document.querySelectorAll(".match-tab").forEach(b => b.classList.toggle("active", b.dataset.status === "upcoming"));
    showPage("matches");
    renderMatches();
  } catch (ex) {
    console.error(ex);
    toast(ex && ex.code === "permission-denied"
      ? (deniedMessage("m.join.maint") || tx("m.join.denied"))
      : tx("m.join.fail"));
  } finally {
    busy = false;
    setBusy($("confirmJoinBtn"), false);
    syncJoinBtn();
  }
};

/* ---------- back buttons / shortcuts ---------- */
$("backToHome").onclick = () => showPage("home");
$("backToTournaments").onclick = () => { renderTournaments(); showPage("tournament"); };
$("backToDetails").onclick = () => { renderDetails(); showPage("details"); };
$("backFromRules").onclick = () => showPage("home");
$("backFromTutorial").onclick = () => showPage("home");
$("openRulesBtn").onclick = () => showPage("rules");
$("openTutorialBtn").onclick = () => showPage("tutorial");

/* ---------- Badges ---------- */
const badgeList = () => (Array.isArray(settingsCache.badges) ? settingsCache.badges : [])
  .filter(b => b && typeof b.id === "string" && String(b.name || "").trim())
  .map(b => ({ id: b.id, name: String(b.name).trim(), icon: safeHttps(b.icon), task: String(b.task || "").trim(), link: safeHttps(b.link), btn: String(b.btn || "").trim() }));
const isUnlocked = id => Array.isArray((profile || {}).unlocked) && profile.unlocked.includes(id);
let badgeSel = null;
function renderProfileName(p, na) {
  const el = $("profileName");
  const eq = badgeList().find(b => b.id === p.badge && isUnlocked(b.id));
  if (!eq) { el.textContent = p.username || na; return; }
  el.innerHTML = `<span class="bdg-line">${eq.icon ? `<img src="${escapeHTML(eq.icon)}" alt="" referrerpolicy="no-referrer">` : ""}<span class="bn-t">${escapeHTML(p.username || na)}</span></span>`;
}
function renderBadges() {
  $("badgesTitle").textContent = tx("bd.title");
  const list = badgeList();
  const eqId = (profile || {}).badge;
  $("badgeGrid").classList.toggle("bd-color", settingsCache.badgeBW === false);
  $("badgeGrid").classList.toggle("bd-auto", settingsCache.badgeSize === "auto");
  $("badgeGrid").innerHTML = list.length ? list.map(b => {
    const u = isUnlocked(b.id);
    return `<button type="button" class="badge-tile${u ? "" : " locked"}${u && eqId === b.id ? " eq" : ""}" data-bid="${escapeHTML(b.id)}">${b.icon ? `<img src="${escapeHTML(b.icon)}" alt="" referrerpolicy="no-referrer">` : ""}<span>${escapeHTML(b.name)}</span><span class="bi">${escapeHTML(u ? tx("bd.tagUnlocked") : tx("bd.tagLocked"))}</span></button>`;
  }).join("") : `<p>${escapeHTML(tx("bd.none"))}</p>`;
  const info = $("badgeInfo");
  const b = list.find(x => x.id === badgeSel);
  info.hidden = !b;
  if (b) {
    const u = isUnlocked(b.id);
    info.innerHTML = `<h3>${escapeHTML(b.name)} <small class="bi">${escapeHTML(u ? tx("bd.tagUnlocked") : tx("bd.tagLocked"))}</small></h3>` +
      (u ? `<p>${escapeHTML(tx("bd.unlocked"))}</p><button class="primary" id="badgeEquipBtn">${escapeHTML(eqId === b.id ? tx("bd.unequip") : tx("bd.equip"))}</button>`
        : `<p>${escapeHTML(tx("bd.locked"))}</p><p><strong>${escapeHTML(b.task || "—")}</strong></p>${b.link ? `<a class="bd-unlock" href="${escapeHTML(b.link)}" target="_blank" rel="noopener">${escapeHTML(b.btn || tx("bd.unlockBtn"))}</a>` : ""}`);
    const btn = $("badgeEquipBtn");
    if (btn) btn.onclick = async () => {
      btn.disabled = true;
      try {
        const bt = writeBatch(db);
        bt.update(doc(db, "users", currentUser.uid), { badge: eqId === b.id ? "" : b.id });
        await bt.commit();
      } catch (ex) { console.error(ex); toast(tx("m.photo.fail")); }
      btn.disabled = false;
    };
  }
}
$("badgeGrid").onclick = e => {
  const t = e.target.closest(".badge-tile");
  if (!t) return;
  badgeSel = t.dataset.bid;
  renderBadges();
};
$("badgesBtn").onclick = () => { badgeSel = null; renderBadges(); showPage("badges"); };
$("backFromBadges").onclick = () => showPage("profile");

/* ---------- profile ---------- */
function renderProfile() {
  const p = profile || {};
  const na = tx("profile.na");
  renderProfileName(p, na);
  $("badgesBtnText").textContent = tx("bd.btn");
  if (!$("badgesPage").hidden) renderBadges();
  $("profileEmail").textContent = p.email || (currentUser && currentUser.email) || na;
  $("profileMobile").textContent = p.mobile || na;
  $("welcomeText").textContent = tx("home.welcome", { name: p.username || "Player" });
  renderAvatar();
  renderShare();
}

/* ---------- wallet ---------- */
$("openWalletPage").onclick = () => { renderWallet(); showPage("wallet"); };
$("backFromWallet").onclick = () => showPage("profile");

// Payment Method কখনো নিজে নিজে সিলেক্ট থাকবে না: ফর্ম খোলার সময় সব খালি করা হয়
function clearMethods() {
  selectedAddMethod = "";
  selectedWithdrawMethod = "";
  $("selectedAddMethod").textContent = tx("wallet.selectMethod");
  $("selectedWithdrawMethod").textContent = tx("wallet.selectMethod");
  document.querySelectorAll(".method").forEach(b => b.classList.remove("selected"));
  renderPayInfo("add");
  renderPayInfo("withdraw");
}

function closeWalletForms() {
  ["addCreditSection", "withdrawSection", "adjustSection"].forEach(id => { $(id).hidden = true; });
  ["addCreditBtn", "withdrawCreditBtn", "adjustBtn"].forEach(id => $(id).classList.remove("active"));
}

function openWalletForm(which) {
  if (which !== "adjust" && hasPending) { toast(tx("m.w.pending")); return; }
  // একই বাটনে আবার চাপলে ফর্ম বন্ধ হয় (আলাদা BACK বাটন লাগে না)
  const ids = { add: "addCreditSection", withdraw: "withdrawSection", adjust: "adjustSection" };
  if (!$(ids[which]).hidden) { closeWalletForms(); return; }
  clearMethods();
  formOpenedAt = Date.now();
  closeWalletForms();
  $(ids[which]).hidden = false;
  $({ add: "addCreditBtn", withdraw: "withdrawCreditBtn", adjust: "adjustBtn" }[which]).classList.add("active");
}
$("addCreditBtn").onclick = () => openWalletForm("add");
$("withdrawCreditBtn").onclick = () => openWalletForm("withdraw");
$("adjustBtn").onclick = () => openWalletForm("adjust");

function selectMethod(method, section) {
  // ফর্ম খোলার ঠিক পরের অনিচ্ছাকৃত ট্যাপ (ফোনে আঙুল একই জায়গায় পড়লে) উপেক্ষা করা হয়
  if (Date.now() - formOpenedAt < 600) return;
  const box = section === "add" ? $("addCreditSection") : $("withdrawSection");
  const label = tx("wallet.selected", { method });
  if (section === "add") { selectedAddMethod = method; $("selectedAddMethod").textContent = label; }
  else { selectedWithdrawMethod = method; $("selectedWithdrawMethod").textContent = label; }
  box.querySelectorAll(".method").forEach(b => b.classList.toggle("selected", b.dataset.method === method));
  renderPayInfo(section);
}
$("addCreditSection").querySelectorAll(".method").forEach(b => { b.onclick = () => selectMethod(b.dataset.method, "add"); });
$("withdrawSection").querySelectorAll(".method").forEach(b => { b.onclick = () => selectMethod(b.dataset.method, "withdraw"); });

function resetWalletForms() {
  $("addAmount").value = ""; $("addTransactionId").value = "";
  $("withdrawAmount").value = ""; $("withdrawMobileNumber").value = "";
  selectedAddMethod = ""; selectedWithdrawMethod = "";
  $("selectedAddMethod").textContent = tx("wallet.selectMethod");
  $("selectedWithdrawMethod").textContent = tx("wallet.selectMethod");
  document.querySelectorAll(".method").forEach(b => b.classList.remove("selected"));
  closeWalletForms();
}

// একই সাথে request + pendingLock লেখা হয়। Lock থাকলে নতুন request করা যায় না (Rules-ও আটকায়)।
async function submitRequest(data, btn) {
  if (!currentUser || busy) return;
  if (hasPending) { toast(tx("m.w.pending")); return; }

  // Admin আগেই Approve করেছে এমন Transaction ID: আগে থেকেই জানিয়ে দেওয়া হয় (Rules-ও আটকায়)
  if (data.type === "add") {
    try {
      const used = await getDoc(doc(db, "usedTransactions", data.transactionId.toLowerCase()));
      if (used.exists()) { toast(tx("m.w.txnUsed")); return; }
    } catch (e) { console.warn("usedTransactions check", e); }
  }

  const ok = await confirmBox(tx("m.w.confirm"));
  if (!ok) return;

  busy = true;
  setBusy(btn, true, tx("busy.send"));
  try {
    const uid = currentUser.uid;
    const reqRef = doc(collection(db, "walletRequests"));
    const batch = writeBatch(db);
    batch.set(reqRef, {
      uid, status: "pending", adminFeedback: "", reviewedAt: null,
      createdAt: serverTimestamp(), ...data
    });
    batch.set(doc(db, "pendingLocks", uid), { uid, requestId: reqRef.id });
    await batch.commit();
    resetWalletForms();
    toast(tx("m.w.sent"));
  } catch (ex) {
    console.error(ex);
    toast(ex && ex.code === "permission-denied"
      ? (deniedMessage("m.w.maint") || tx("m.w.denied"))
      : tx("m.w.fail"));
  } finally {
    busy = false;
    setBusy(btn, false);
  }
}

$("submitAddRequest").onclick = () => {
  const amount = Number($("addAmount").value);
  const tid = $("addTransactionId").value.trim();
  if (!selectedAddMethod) return toast(tx("m.w.method"));
  if (!Number.isInteger(amount) || amount <= 0 || amount > 50000) return toast(tx("m.w.amount"));
  if (tid.length < 4 || tid.length > 40 || /[^\w\-]/.test(tid)) return toast(tx("m.w.txn"));
  submitRequest({ type: "add", method: selectedAddMethod, amount, transactionId: tid, mobile: "" }, $("submitAddRequest"));
};

$("submitWithdrawRequest").onclick = () => {
  const amount = Number($("withdrawAmount").value);
  const mobile = $("withdrawMobileNumber").value.trim();
  if (!selectedWithdrawMethod) return toast(tx("m.w.method"));
  if (!Number.isInteger(amount) || amount <= 0) return toast(tx("m.w.amountWd"));
  if (amount > credits) return toast(tx("m.w.noPoints"));
  if (!/^01[3-9]\d{8}$/.test(mobile)) return toast(tx("m.w.mobile"));
  submitRequest({ type: "withdraw", method: selectedWithdrawMethod, amount, mobile, transactionId: "" }, $("submitWithdrawRequest"));
};

function renderWallet() {
  $("walletBalance").textContent = tx("w.pts", { n: credits });
  $("profileWalletBalance").textContent = tx("w.pts", { n: credits });
}

// Add Point পেজে শুধু Add Point-এর, Withdraw পেজে শুধু Withdraw-এর History (Admin লুকালে বাদ)
function historyHTML(list) {
  const label = { pending: tx("st.pending"), approved: tx("st.approved"), rejected: tx("st.rejected") };
  return list.length
    ? list.map(r => {
      const st = String(r.status || "pending").toLowerCase();
      const when = r.createdAt && r.createdAt.toDate ? r.createdAt.toDate().toLocaleString() : tx("h.sending");
      const wd = r.type === "withdraw";
      return `
<div class="history-item">
<strong>${escapeHTML(tx(wd ? "wallet.wdReq" : "wallet.addReq"))}</strong>
<p>${escapeHTML(tx("h.amount", { n: Number(r.amount || 0) }))}</p>
<p>${escapeHTML(tx("h.method", { v: r.method }))}</p>
${wd && r.mobile ? `<p>${escapeHTML(tx("h.mobile", { v: r.mobile }))}</p>` : ""}
${!wd && r.transactionId ? `<p>${escapeHTML(tx("h.txn", { v: r.transactionId }))}</p>` : ""}
<p>${escapeHTML(tx("h.status"))} <span class="history-status ${escapeHTML(st)}">${label[st] || escapeHTML(st.toUpperCase())}</span></p>
${r.adminFeedback ? `<p class="history-feedback">${escapeHTML(tx("wallet.feedback", { text: r.adminFeedback }))}</p>` : ""}
<p>${escapeHTML(when)}</p>
</div>`;
    }).join("")
    : `<p>${escapeHTML(tx("wallet.noTx"))}</p>`;
}

function renderHistory() {
  const visible = requests.filter(r => r.hiddenFromPlayer !== true);
  $("addHistory").innerHTML = historyHTML(visible.filter(r => r.type !== "withdraw"));
  $("withdrawHistory").innerHTML = historyHTML(visible.filter(r => r.type === "withdraw"));
}

function renderAdjustments() {
  const list = adjustments.filter(a => a.hiddenFromPlayer !== true);
  $("adjustHistory").innerHTML = list.length
    ? list.map(a => {
      const d = Number(a.delta || 0);
      const when = a.createdAt && a.createdAt.toDate ? a.createdAt.toDate().toLocaleString() : "";
      return `
<div class="history-item">
<strong>${escapeHTML(tx(a.kind === "refund" ? "wallet.refund" : "wallet.adjust"))}</strong>
<p class="adj-amount">${d >= 0 ? "+" : "−"}${escapeHTML(tx("adj.amt", { n: Math.abs(d) }))}</p>
${a.reason ? `<p>${escapeHTML(tx("wallet.reason", { reason: a.reason }))}</p>` : ""}
<p>${escapeHTML(when)}</p>
</div>`;
    }).join("")
    : `<p>${escapeHTML(tx("wallet.noAdj"))}</p>`;
}

/* ---------- my matches ---------- */
document.querySelectorAll(".match-tab").forEach(btn => {
  btn.onclick = () => {
    matchStatus = btn.dataset.status;
    document.querySelectorAll(".match-tab").forEach(b => b.classList.toggle("active", b === btn));
    renderMatches();
  };
});

const COMPLETE_HIDE_MS = 5 * 60000;
function completedAtMs(t) {
  const c = t.completedAt;
  if (c && typeof c.toMillis === "function") return c.toMillis();
  return startAtMs(t);
}
// Completed হওয়ার ৫ মিনিট পর My Matches থেকে লুকিয়ে যায় (Admin-এর COMPLETED তালিকায় থাকে)
function isCompletedGone(t) {
  if (effStatus(t) !== "completed") return false;
  const v = completedAtMs(t);
  return v !== null && v !== undefined && Date.now() >= v + COMPLETE_HIDE_MS;
}
const rosterCache = new Map();   // tid -> [{ign, badge, at}] | "loading"
const openRoster = new Set();
const openDetails = new Set();
function updateTabCounts() {
  const c = { upcoming: 0, live: 0, completed: 0 };
  joins.forEach((j, tid) => {
    const t = tournaments.find(x => x.id === tid);
    if (t && !isCompletedGone(t) && c[effStatus(t)] !== undefined) c[effStatus(t)]++;
  });
  document.querySelectorAll(".match-tab").forEach(b => { b.dataset.count = c[b.dataset.status] || 0; });
}
function renderMatches() {
  updateTabCounts();
  const list = [];
  joins.forEach((j, tid) => {
    const t = tournaments.find(x => x.id === tid);
    if (t && effStatus(t) === matchStatus && !isCompletedGone(t)) list.push({ t, j });
  });

  $("joinedMatchesList").innerHTML = list.length
    ? list.map(({ t, j }) => {
      const st = effStatus(t);
      const done = st === "completed";
      return `
<div class="tournament-card">
<h2>${tTitle(t)}${escapeHTML(t.name)}</h2>
<div class="tournament-data"><span>${escapeHTML(tx("t.type"))}</span><strong>${escapeHTML(t.type)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.date"))}</span><strong>${escapeHTML(t.date)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.time"))}</span><strong>${escapeHTML(t.time)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("matches.status"))}</span><strong>${escapeHTML(tx("matches." + st))}</strong></div>
${j.teamName ? `<div class="tournament-data"><span>${escapeHTML(tx("matches.team"))}</span><strong>${escapeHTML(j.teamName)}</strong></div>` : ""}
<div class="tournament-data"><span>${escapeHTML(tx("matches.ign"))}</span><strong>${escapeHTML((j.ign || []).join(", "))}</strong></div>
${st === "upcoming" ? cdHTML(t) : ""}
${done
    ? `<button class="room-toggle" data-mdet="${escapeHTML(t.id)}">${escapeHTML(tx("matches.details"))}</button>
<div class="room-details-panel ${openDetails.has(t.id) ? "open" : ""}" id="mdet-${escapeHTML(t.id)}">${matchDetailHTML(t)}</div>`
    : `<button class="room-toggle" data-id="${escapeHTML(t.id)}">${escapeHTML(tx("matches.room"))}</button>
<div class="room-details-panel ${openRooms.has(t.id) ? "open" : ""}" id="room-${escapeHTML(t.id)}">${roomHTML(t.id)}</div>
<button class="room-toggle" data-roster="${escapeHTML(t.id)}">${escapeHTML(tx("matches.players"))}</button>
<div class="room-details-panel ${openRoster.has(t.id) ? "open" : ""}" id="roster-${escapeHTML(t.id)}">${rosterHTML(t.id)}</div>`}
</div>`;
    }).join("")
    : `<div class="empty-matches">
<h2>${escapeHTML(tx("matches.none"))}</h2>
<p>${escapeHTML(tx("matches.noneText", { status: tx("matches." + matchStatus).toLowerCase() }))}</p>
</div>`;
}

function matchDetailHTML(t) {
  return `<div class="tournament-data"><span>${escapeHTML(tx("t.slots"))}</span><strong>${Number(t.joinedCount || 0)} / ${Number(t.slots || 0)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.fee"))}</span><strong>${Number(t.fee || 0)}</strong></div>
<div class="tournament-data"><span>${escapeHTML(tx("t.prize"))}</span><strong>${escapeHTML(t.prize ?? 0)}</strong></div>
${rewardsHTML(t)}`;
}

// Join-করা সবার Badge + IGN, Join-এর ক্রমে, এক লাইনে ২টা
function rosterHTML(tid) {
  const r = rosterCache.get(tid);
  if (r === "loading" || (r === undefined && openRoster.has(tid))) return `<p>${escapeHTML(tx("common.loading"))}</p>`;
  if (!Array.isArray(r) || !r.length) return `<p>${escapeHTML(tx("matches.noPlayers"))}</p>`;
  const bl = badgeList();
  return `<div class="roster">${r.map((x, i) => {
    const b = x.badge ? bl.find(y => y.id === x.badge) : null;
    return `<div class="rs"><i>${i + 1}</i>${b && b.icon ? `<img src="${escapeHTML(b.icon)}" alt="" referrerpolicy="no-referrer">` : ""}<b>${escapeHTML(x.ign)}</b></div>`;
  }).join("")}</div>`;
}
async function loadRoster(tid) {
  rosterCache.set(tid, "loading");
  try {
    const snap = await getDocs(query(collection(db, "joins"), where("tournamentId", "==", tid)));
    const arr = snap.docs.map(d => d.data()).map(d => ({
      ign: (Array.isArray(d.ign) ? d.ign : []).filter(Boolean).join(" • "),
      badge: typeof d.badge === "string" ? d.badge : "",
      at: d.createdAt && d.createdAt.toMillis ? d.createdAt.toMillis() : 0
    })).sort((a, b) => a.at - b.at);
    rosterCache.set(tid, arr);
  } catch (ex) { console.warn("roster", ex); rosterCache.set(tid, []); }
  const el = $("roster-" + tid);
  if (el) el.innerHTML = rosterHTML(tid);
}

function roomHTML(tid) {
  const r = roomCache.get(tid);
  if (r === undefined && openRooms.has(tid)) return `<div class="room-not-published"><p>${escapeHTML(tx("common.loading"))}</p></div>`;
  if (!r || !r.roomId || !r.roomPassword) {
    return `<div class="room-not-published"><strong>${escapeHTML(tx("matches.notPub"))}</strong><p>${escapeHTML(tx("matches.notPubText"))}</p></div>`;
  }
  const shown = shownPass.has(tid);
  return `
<div class="room-info-row">
<div class="room-info-content"><span>${escapeHTML(tx("matches.roomId"))}</span><strong>${escapeHTML(r.roomId)}</strong></div>
<button class="room-action" data-copy="${escapeHTML(r.roomId)}">${escapeHTML(tx("wallet.copy"))}</button>
</div>
<div class="room-info-row">
<div class="room-info-content"><span>${escapeHTML(tx("matches.roomPass"))}</span><strong>${shown ? escapeHTML(r.roomPassword) : "••••••••"}</strong></div>
<button class="room-action" data-showpass="${escapeHTML(tid)}">${escapeHTML(tx(shown ? "matches.hide" : "matches.show"))}</button>
<button class="room-action" data-copy="${escapeHTML(r.roomPassword)}">${escapeHTML(tx("wallet.copy"))}</button>
</div>`;
}

async function loadRoom(tid) {
  try {
    const snap = await getDoc(doc(db, "tournaments", tid, "private", "room"));
    roomCache.set(tid, snap.exists() ? snap.data() : null);
  } catch (e) {
    roomCache.set(tid, null);
  }
  const panel = $("room-" + tid);
  if (panel) panel.innerHTML = roomHTML(tid);
}

function copyText(text) {
  const fallback = () => {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    ta.remove();
    toast(tx(ok ? "m.copied" : "m.copyFail"));
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => toast(tx("m.copied"))).catch(fallback);
  } else fallback();
}

$("joinedMatchesList").addEventListener("click", e => {
  const toggle = e.target.closest(".room-toggle[data-id]");
  if (toggle) {
    const tid = toggle.dataset.id;
    const panel = $("room-" + tid);
    if (openRooms.has(tid)) { openRooms.delete(tid); panel.classList.remove("open"); }
    else {
      openRooms.add(tid); panel.classList.add("open");
      // প্রতিবার খোলার সময় নতুন করে আনা হয়, যাতে Admin পাবলিশ করলেই দেখা যায়
      roomCache.delete(tid);
      panel.innerHTML = roomHTML(tid);
      loadRoom(tid);
    }
    return;
  }
  const rt = e.target.closest("[data-roster]");
  if (rt) {
    const tid = rt.dataset.roster;
    const panel = $("roster-" + tid);
    if (openRoster.has(tid)) { openRoster.delete(tid); panel.classList.remove("open"); }
    else { openRoster.add(tid); panel.classList.add("open"); panel.innerHTML = rosterHTML(tid); loadRoster(tid); }
    return;
  }
  const md = e.target.closest("[data-mdet]");
  if (md) {
    const tid = md.dataset.mdet;
    const panel = $("mdet-" + tid);
    if (openDetails.has(tid)) { openDetails.delete(tid); panel.classList.remove("open"); }
    else { openDetails.add(tid); panel.classList.add("open"); }
    return;
  }
  const sp = e.target.closest("[data-showpass]");
  if (sp) {
    const tid = sp.dataset.showpass;
    if (shownPass.has(tid)) shownPass.delete(tid); else shownPass.add(tid);
    $("room-" + tid).innerHTML = roomHTML(tid);
    return;
  }
  const cp = e.target.closest("[data-copy]");
  if (cp) copyText(cp.dataset.copy);
});

/* ---------- theme (Light / Dark) ---------- */
const THEME_KEY = "thbd-theme";
const THEME_ICONS =
  '<svg class="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
  '<svg class="i-moon" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

function currentTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}
function applyTheme(t, save) {
  document.documentElement.setAttribute("data-theme", t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t === "light" ? "#ffffff" : "#000000");
  document.querySelectorAll(".theme-btn").forEach(b => {
    b.setAttribute("aria-label", t === "light" ? "Switch to dark mode" : "Switch to light mode");
  });
  if (save) { try { localStorage.setItem(THEME_KEY, t); } catch {} }
}
document.querySelectorAll(".theme-btn").forEach(b => {
  b.innerHTML = THEME_ICONS;
  b.onclick = () => applyTheme(currentTheme() === "light" ? "dark" : "light", true);
});
applyTheme(currentTheme(), false);


/* ---------- ছবি (Profile Photo): ফাইল/গ্যালারি থেকে, ছোট করে users/{uid}.photo-তে ---------- */
function fileToAvatar(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const m = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image")); };
    img.src = url;
  });
}
$("avatarBox").onclick = () => $("photoFile").click();
$("avatarBox").onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("photoFile").click(); } };
$("photoFile").onchange = async e => {
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!f || !currentUser) return;
  try {
    const data = await fileToAvatar(f);
    const b = writeBatch(db);
    b.update(doc(db, "users", currentUser.uid), { photo: data });
    await b.commit();
    toast(tx("m.photo.ok"));
  } catch (ex) { console.error(ex); toast(tx("m.photo.fail")); }
};
function renderAvatar() {
  const p = profile || {};
  const ph = typeof p.photo === "string" && p.photo.startsWith("data:image/") ? p.photo : "";
  const img = $("avatarImg");
  if (img.getAttribute("src") !== ph) { if (ph) img.src = ph; else img.removeAttribute("src"); }
  img.hidden = !ph;
  $("avatarSvg").style.display = ph ? "none" : "";
}

/* ---------- Refer & Earn, Privacy/Terms ---------- */
try {
  const r = new URLSearchParams(location.search).get("ref");
  if (r && /^[A-Za-z0-9_]{3,20}$/.test(r)) localStorage.setItem("thbd-ref", r);
} catch {}
function renderRegisterRefer() {
  const on = pub.referOn === true;
  $("regReferBox").hidden = !on;
  if (on) { try { const r = localStorage.getItem("thbd-ref"); if (r && !$("regRefer").value) $("regRefer").value = r; } catch {} }
}
function renderShare() {
  const on = pub.referOn === true && !!currentUser;
  $("shareSection").hidden = !on;
  if (!on) return;
  $("shareText").textContent = String(pub.referText || "").trim() || tx("profile.share");
  const url = safeHttps(pub.referUrl);
  $("dlBtn").hidden = !url;
  if (url) $("dlBtn").href = url;
}
function renderLegal() {
  [["privacyLink", pub.privacyUrl], ["termsLink", pub.termsUrl]].forEach(([id, u]) => {
    const url = safeHttps(u);
    $(id).hidden = !url;
    if (url) $(id).href = url;
  });
}
$("shareBtn").onclick = async () => {
  const code = (profile && profile.username) || "";
  const url = safeHttps(pub.referUrl) || "";
  let text = tx("share.msg", { code, url });
  if (!url) text = text.split("\n")[0];
  if (navigator.share) {
    try { await navigator.share({ title: appName(), text }); }
    catch (e) { if (e && e.name !== "AbortError") copyText(text); }
  } else copyText(text);
};
$("copyRefBtn").onclick = () => copyText((profile && profile.username) || "");

/* ---------- NOTIFICATIONS (Admin-এর মেসেজ, Room ID, Reply) ---------- */
const seenKey = () => "thbd-notif-seen:" + (currentUser ? currentUser.uid : "");
function seenMs() { try { return Number(localStorage.getItem(seenKey())) || 0; } catch { return 0; } }
function allNotifs() {
  const born = profile ? ms(profile.createdAt) : 0;
  const gone = new Set(profile && Array.isArray(profile.dismissed) ? profile.dismissed : []);
  const now = Date.now();
  return [...notifAll.filter(n => !born || ms(n.createdAt) >= born - 60000), ...notifMine]
    .filter(n => !gone.has(n.id) && !(n.expiresAt && ms(n.expiresAt) <= now))
    .sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
}
async function dismissNotifs(ids) {
  if (!currentUser || !ids.length || busy) return;
  busy = true;
  try {
    const old = profile && Array.isArray(profile.dismissed) ? profile.dismissed : [];
    const next = [...new Set([...old, ...ids])].slice(-300);
    const b = writeBatch(db);
    b.update(doc(db, "users", currentUser.uid), { dismissed: next });
    await b.commit();
    if (profile) profile.dismissed = next;
  } catch (ex) { console.error(ex); toast(tx("m.reply.fail")); }
  finally { busy = false; renderNotifs(); }
}
function renderNotifBadge() {
  const s = seenMs();
  const n = allNotifs().filter(x => ms(x.createdAt) > s).length;
  $("notifCount").textContent = n;
  $("notifCount").hidden = n === 0;
  document.querySelector(".nav-item[data-page=profile]").classList.toggle("dot", n > 0);
}
function markNotifSeen() {
  const top = Math.max(0, ...allNotifs().map(n => ms(n.createdAt)));
  try { localStorage.setItem(seenKey(), String(top)); } catch {}
  renderNotifBadge();
}
let notifSeenAtOpen = 0;
function notifItemHTML(n) {
  const when = n.createdAt && n.createdAt.toDate ? n.createdAt.toDate().toLocaleString() : "";
  const isNew = ms(n.createdAt) > notifSeenAtOpen;
  const room = n.kind === "room" && (n.roomId || n.roomPassword) ? `
<div class="room-info-row"><div class="room-info-content"><span>${escapeHTML(tx("matches.roomId"))}</span><strong>${escapeHTML(n.roomId || "")}</strong></div>
<button class="room-action" data-copy="${escapeHTML(n.roomId || "")}">${escapeHTML(tx("wallet.copy"))}</button></div>
<div class="room-info-row"><div class="room-info-content"><span>${escapeHTML(tx("matches.roomPass"))}</span><strong>${escapeHTML(n.roomPassword || "")}</strong></div>
<button class="room-action" data-copy="${escapeHTML(n.roomPassword || "")}">${escapeHTML(tx("wallet.copy"))}</button></div>` : "";
  let reply = "";
  if (n.replyAllowed === true) {
    const open = openThreads.has(n.id);
    const thread = replies.filter(r => r.nid === n.id).sort((a, b) => ms(a.createdAt) - ms(b.createdAt));
    reply = `<button class="room-toggle" data-reply="${escapeHTML(n.id)}">${escapeHTML(tx("notif.reply"))}</button>`;
    if (open) {
      reply += `<div class="thread">${thread.length ? thread.map(r => `
<div class="bubble ${r.from === "admin" ? "adm" : "me"}"><span>${escapeHTML(tx(r.from === "admin" ? "notif.admin" : "notif.you"))}</span>${escapeHTML(r.text)}</div>`).join("")
        : `<p class="hint">${escapeHTML(tx("notif.noReplies"))}</p>`}
<textarea data-draft="${escapeHTML(n.id)}" maxlength="500" placeholder="${escapeHTML(tx("notif.hint"))}">${escapeHTML(drafts.get(n.id) || "")}</textarea>
<button class="primary" data-send="${escapeHTML(n.id)}">${escapeHTML(tx("notif.send"))}</button></div>`;
    }
  }
  return `<div class="notif-card">
<div class="notif-head"><strong>${escapeHTML(n.title || "")}</strong><button class="notif-x" data-remove="${escapeHTML(n.id)}" aria-label="${escapeHTML(tx("notif.remove"))}">✕</button>${isNew ? `<span class="new-tag">${escapeHTML(tx("notif.new"))}</span>` : ""}</div>
<p class="notif-time">${escapeHTML(when)}</p>
<p class="notif-text">${escapeHTML(n.text || "")}</p>${room}${reply}
</div>`;
}
function renderNotifs() {
  renderNotifBadge();
  if ($("notifPage").hidden) return;
  const list = allNotifs();
  $("notifList").innerHTML = list.length ? `<div class="notif-tools"><button class="mini-act" data-clearall>${escapeHTML(tx("notif.clear"))}</button></div>` + list.map(notifItemHTML).join("")
    : `<div class="empty-matches"><p>${escapeHTML(tx("notif.none"))}</p></div>`;
}
$("notifBtn").onclick = () => { notifSeenAtOpen = seenMs(); showPage("notif"); renderNotifs(); markNotifSeen(); };
$("backFromNotif").onclick = () => showPage("profile");
$("notifList").addEventListener("input", e => {
  const t = e.target.closest("textarea[data-draft]");
  if (t) drafts.set(t.dataset.draft, t.value);
});
$("notifList").addEventListener("click", async e => {
  const cp = e.target.closest("[data-copy]");
  if (cp) { copyText(cp.dataset.copy); return; }
  const rm = e.target.closest("[data-remove]");
  if (rm) { dismissNotifs([rm.dataset.remove]); return; }
  if (e.target.closest("[data-clearall]")) { dismissNotifs(allNotifs().map(n => n.id)); return; }
  const rp = e.target.closest("[data-reply]");
  if (rp) { const id = rp.dataset.reply; if (openThreads.has(id)) openThreads.delete(id); else openThreads.add(id); renderNotifs(); return; }
  const sd = e.target.closest("[data-send]");
  if (sd && currentUser) {
    const nid = sd.dataset.send;
    const text = (drafts.get(nid) || "").trim();
    if (!text || text.length > 500 || busy) return;
    busy = true; sd.disabled = true;
    try {
      const b = writeBatch(db);
      b.set(doc(collection(db, "msgReplies")), { nid, uid: currentUser.uid, from: "player", text, createdAt: serverTimestamp() });
      await b.commit();
      drafts.delete(nid);
    } catch (ex) { console.error(ex); toast(tx("m.reply.fail")); }
    finally { busy = false; renderNotifs(); }
  }
});

/* ---------- LEADERBOARD ---------- */
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-2.600A4.800 4.800 0 0 1 21 11c-2 4.600-9 9-9 9z"/></svg>';
const AVATAR_SVG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.400 3.600-8 8-8s8 3.600 8 8"/></svg>';
function lbFieldsHTML(p) {
  return (Array.isArray(p.fields) ? p.fields : []).filter(f => f && String(f.label || "").trim())
    .map(f => `<div class="id-row"><span>${escapeHTML(f.label)}</span><strong>${escapeHTML(f.value ?? "")}</strong></div>`).join("");
}
function renderLeader() {
  const box = $("leaderList");
  if (lbTab === "top") {
    const list = lbData.top;
    box.innerHTML = list.length ? list.map(p => {
      const photo = safeHttps(p.photo);
      const lk = likedSet.has(p.id);
      return `<div class="id-card">
<div class="id-photo">${photo ? `<img src="${escapeHTML(photo)}" alt="" referrerpolicy="no-referrer">` : AVATAR_SVG}</div>
<div class="id-line"></div>
<div class="id-info"><h3>${escapeHTML(p.name || "")}</h3>${lbFieldsHTML(p)}
<div class="like-row"><button class="like-btn ${lk ? "on" : ""}" data-like="${escapeHTML(p.id)}" ${lk ? "disabled" : ""}>${HEART}<span>${escapeHTML(tx(lk ? "lb.liked" : "lb.like"))}</span></button><strong>${Number(p.likesCount || 0)}</strong></div>
</div></div>`;
    }).join("") : `<div class="empty-matches"><p>${escapeHTML(tx("lb.none"))}</p></div>`;
  } else {
    const list = lbData.win;
    box.innerHTML = list.length ? list.map((w, i) => `<div class="win-card">
<div class="win-rank">#${i + 1}</div>
<div class="win-info"><h3>${escapeHTML(w.name || "")}</h3>${lbFieldsHTML(w)}</div>
<div class="win-count"><strong>${Number(w.wins || 0)}</strong><span>${escapeHTML(tx("lb.wins"))}</span></div>
</div>`).join("") : `<div class="empty-matches"><p>${escapeHTML(tx("lb.none"))}</p></div>`;
  }
}
async function openLeader() {
  showPage("leader");
  $("leaderList").innerHTML = `<div class="empty-matches"><p>${escapeHTML(tx("common.loading"))}</p></div>`;
  try {
    const [t, w] = await Promise.all([getDocs(collection(db, "topPlayers")), getDocs(collection(db, "winners"))]);
    lbData.top = t.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => p.enabled !== false)
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || Number(b.likesCount || 0) - Number(a.likesCount || 0));
    lbData.win = w.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => p.enabled !== false)
      .sort((a, b) => Number(b.wins || 0) - Number(a.wins || 0));
    likedSet.clear();
    if (currentUser) {
      const got = await Promise.all(lbData.top.map(p => getDoc(doc(db, "topPlayers", p.id, "likes", currentUser.uid)).then(s => s.exists()).catch(() => false)));
      lbData.top.forEach((p, i) => { if (got[i]) likedSet.add(p.id); });
    }
  } catch (e) { console.error(e); lbData = { top: [], win: [] }; }
  renderLeader();
}
$("leaderBtn").onclick = openLeader;
$("backFromLeader").onclick = () => showPage("profile");
document.querySelectorAll("#leaderPage [data-lb]").forEach(b => {
  b.onclick = () => {
    lbTab = b.dataset.lb;
    document.querySelectorAll("#leaderPage [data-lb]").forEach(x => x.classList.toggle("active", x === b));
    renderLeader();
  };
});
$("leaderList").addEventListener("error", e => {
  if (e.target && e.target.tagName === "IMG") e.target.replaceWith(Object.assign(document.createElement("span"), { innerHTML: AVATAR_SVG }).firstChild);
}, true);
$("leaderList").addEventListener("click", async e => {
  const btn = e.target.closest("[data-like]");
  if (!btn || !currentUser || busy) return;
  const id = btn.dataset.like;
  if (likedSet.has(id)) return;
  busy = true; btn.disabled = true;
  try {
    const b = writeBatch(db);
    b.set(doc(db, "topPlayers", id, "likes", currentUser.uid), { uid: currentUser.uid, createdAt: serverTimestamp() });
    b.update(doc(db, "topPlayers", id), { likesCount: increment(1) });
    await b.commit();
    likedSet.add(id);
    const p = lbData.top.find(x => x.id === id);
    if (p) p.likesCount = Number(p.likesCount || 0) + 1;
  } catch (ex) { console.error(ex); toast(tx("m.like.fail")); }
  finally { busy = false; renderLeader(); }
});

/* ---------- ভাষা বাটন (🌐): English ↔ বাংলা ---------- */
const GLOBE = '<svg viewBox="0 0 24 24"><circle class="g1" cx="12" cy="12" r="9"/><path class="g2" d="M3 12h18"/><path class="g3" d="M12 3c3.200 3 3.200 15 0 18M12 3c-3.200 3-3.200 15 0 18"/></svg>';
function applyLang() {
  document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-label", getLang() === "bn" ? "Switch to English" : "বাংলায় দেখুন"));
  renderAppTutorial();
  renderPublicTutorial(tutorialReturn);
  renderShare(); renderNotifs();
  if (!$("leaderPage").hidden) renderLeader();
  applySettings(settingsCache);
}
document.querySelectorAll(".theme-btn").forEach(tb => {
  const lb = document.createElement("button");
  lb.type = "button";
  lb.className = "lang-btn" + (tb.classList.contains("theme-corner") ? " lang-corner" : "");
  lb.innerHTML = GLOBE;
  lb.onclick = () => { setLang(getLang() === "bn" ? "en" : "bn"); applyLang(); };
  tb.before(lb);
});

/* ---------- init ---------- */
applyUiText();
showScreen("loading");
renderRegisterRefer();
applyLang();
try { applyColors(JSON.parse(localStorage.getItem("thbd-colors") || "{}")); } catch {}
listenPublic();

setManifest(appName(), (() => { try { return localStorage.getItem("thbd-insicon") || ""; } catch { return ""; } })());
initInstall("player", () => ({ on: (typeof pub.installPopupPlayer === "boolean" ? pub.installPopupPlayer : (() => { try { return localStorage.getItem("thbd-ins-on") === "1"; } catch { return false; } })()), manual: tx("ins.manual"), icon: safeHttps(pub.installIcon) || (() => { try { return localStorage.getItem("thbd-insicon") || ""; } catch { return ""; } })(), title: tx("ins.title"), text: tx("ins.text"), btn: tx("ins.btn"), later: tx("ins.later"), ios: tx("ins.ios") }));

// ইন্টারনেট না থাকলে ওপরে লাল বার
{
  const bar = document.createElement("div");
  bar.id = "netBar"; bar.hidden = true;
  document.body.appendChild(bar);
  const upd = () => { bar.textContent = tx("net.off"); bar.hidden = navigator.onLine !== false; };
  window.addEventListener("online", upd); window.addEventListener("offline", upd); upd();
}
