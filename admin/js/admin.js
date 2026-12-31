// Admin Panel (Firebase Auth + Firestore)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, collection, query, where, orderBy, limit, getDoc, getDocs,
  setDoc, updateDoc, deleteDoc, onSnapshot, runTransaction, writeBatch, serverTimestamp, increment, Timestamp, deleteField, arrayUnion, arrayRemove
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { initInstall, setManifest } from "./install.js";
import { applyColors, normalizeColors, PRESETS, COLOR_DEFAULT, UI_ROLES } from "./theme.js";
import { TEXTS } from "./texts.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);

function safeHttpsLite(u) { u = String(u || "").trim(); return /^https:\/\/[^\s]+$/.test(u) ? u : ""; }
function syncLangBtn(on) {
  try { localStorage.setItem("thbd-admin-lb", on ? "1" : "0"); } catch {}
  document.querySelectorAll(".lang-btn").forEach(b => { b.hidden = !on; });
}
/* ---------- App Name (Settings → APP NAME; লগইনের আগেও দেখায়) ---------- */
const NAME_KEY = "thbd-admin-appname";
function applyAppName(n) {
  const name = (String(n || "").trim() || "Tournament App").slice(0, 30);
  document.querySelectorAll(".app-name").forEach(e => { e.textContent = name; });
  document.title = name + " — Admin";
  document.documentElement.classList.remove("nm-wait");
  try { localStorage.setItem(NAME_KEY, name); } catch {}
  let ic = ""; try { ic = localStorage.getItem("thbd-admin-insicon") || ""; } catch {}
  setManifest(name + " Admin", ic);
}
try { const c = localStorage.getItem(NAME_KEY); if (c) applyAppName(c); } catch {}
try { applyColors(JSON.parse(localStorage.getItem("thbd-colors") || "{}")); } catch {}
(async () => {
  try { const s = await getDoc(doc(db, "settings", "public")); if (s.exists()) { applyAppName(s.data().appName); applyColors(s.data().colors); adminTx = parseAdminText(s.data().adminText); try { localStorage.setItem("thbd-admin-insicon", safeHttpsLite(s.data().installIconAdmin)); } catch {} applyAppName(s.data().appName); syncLangBtn(s.data().langBtnAdmin !== false); try { localStorage.setItem("thbd-admin-ins-on", s.data().installPopupAdmin === true ? "1" : "0"); } catch {} if (adminTx.size) applyLangAll(); try { localStorage.setItem("thbd-colors", JSON.stringify(s.data().colors || {})); } catch {} } } catch {}
  document.documentElement.classList.remove("nm-wait");
})();
const METHODS = ["bKash", "Nagad", "Rocket", "Upay"];
// Game Mode বানানো না থাকলে এই ৪টা ধরা হয় (Settings → GAME MODES থেকে বদলানো যায়)
const DEFAULT_MODES = [
  { key: "battle-royale", name: "BATTLE ROYALE" },
  { key: "clash-squad", name: "CLASH SQUAD" },
  { key: "lone-wolf", name: "LONE WOLF" },
  { key: "free-match", name: "FREE MATCH" }
];
const PRESET_TYPES = ["SOLO", "DUO", "1 VS 1", "2 VS 2", "3 VS 3", "4 VS 4", "6 VS 6"];
const PERM_GROUPS = [
  ["REQUESTS", [
    ["reqAddOk", "Add Point: শুধু APPROVE"],
    ["reqAddNo", "Add Point: শুধু REJECT"],
    ["reqWdOk", "Withdraw: শুধু APPROVE"],
    ["reqWdNo", "Withdraw: শুধু REJECT"],
    ["reqHide", "Request Hide / Restore (Admin তালিকা ও প্লেয়ারের History)"]]],
  ["TOURNAMENTS", [
    ["tCreate", "নতুন বানানো / Edit / Duplicate / Status বদলানো"],
    ["tRoom", "Room ID Publish ও Inbox-এ পাঠানো"],
    ["tPlayers", "Joined Players দেখা, Join বাতিল ও Refund"],
    ["tDelete", "Tournament মোছা"]]],
  ["PLAYERS", [
    ["pView", "Players তালিকা ও ডিটেইল দেখা"],
    ["pBan", "Ban / Unban"],
    ["pRemove", "Remove / Restore"],
    ["pPhoto", "প্লেয়ারের ছবি বদলানো / সরানো"],
    ["pBadge", "Badges বানানো ও প্লেয়ারকে আনলক করা"],
    ["pRefer", "Refer দেখা ও BONUS DONE টিক"],
    ["balance", "হাতে Points বাড়ানো / কমানো (ঝুঁকিপূর্ণ)"]]],
  ["SETTINGS", [
    ["sBrand", "App Name ও App Colors"],
    ["sNotice", "Notice, Rules, Developer Link ও Popup"],
    ["sPayment", "Payment (নম্বর ও নোটিশ)"],
    ["sModes", "Game Modes"],
    ["sLinks", "Public Links ও Community Links"],
    ["sMaint", "Maintenance ও App Version / Force Update"],
    ["sRefer", "Refer & Earn সেটিংস"],
    ["lbManage", "Leaderboard (ON/OFF, Top Players, Winners)"],
    ["appText", "App Text: অ্যাপের লেখা বদলানো"]]],
  ["MESSAGES", [
    ["mSend", "মেসেজ পাঠানো ও Reply Allow বদলানো"],
    ["mReply", "প্লেয়ারের Reply-এর উত্তর দেওয়া"],
    ["mDelete", "মেসেজ ও পুরনো মেসেজ মোছা"]]],
  ["LOGS", [["logs", "Logs: কে কী করেছে দেখা"]]]
];
const PERMS = PERM_GROUPS.flatMap(g => g[1]);
const SET_PERMS = ["pBadge", "sBrand", "sNotice", "sPayment", "sModes", "sLinks", "sMaint", "sRefer"];
const PANEL_PERM = { "APP NAME": "sBrand", "APP COLORS": "sBrand", "PUBLIC LINKS": "sLinks", "COMMUNITY LINKS": "sLinks", "REFER & EARN": "sRefer", "MAINTENANCE MODE": "sMaint", "APP VERSION / FORCE UPDATE": "sMaint", "APP CONTENT": "sNotice", "TUTORIAL VIDEOS": "sLinks", "BADGE DISPLAY": "pBadge", "POPUP ANNOUNCEMENT": "sNotice", "GAME MODES": "sModes", "PAYMENT": "sPayment", "APP TEXT": "appText", "ADMIN PANEL TEXT": "appText" };
// ভাঙা অনুমতির বড় ভাই (পুরনো বড় অনুমতি থাকলে সব ছোটগুলোও পাওয়া যায়)
const PARENT = {
  reqAdd: "requests", reqWithdraw: "requests", reqHide: "requests",
  reqAddOk: "reqAdd", reqAddNo: "reqAdd", reqWdOk: "reqWithdraw", reqWdNo: "reqWithdraw",
  tCreate: "tournaments", tRoom: "tournaments", tPlayers: "tournaments", tDelete: "tournaments",
  pBadge: "players", pView: "players", pBan: "players", pRemove: "players", pPhoto: "players", pRefer: "players",
  sBrand: "settings", sNotice: "settings", sPayment: "settings", sModes: "settings",
  sLinks: "settings", sMaint: "settings", sRefer: "settings", lbManage: "settings",
  mSend: "messages", mReply: "messages", mDelete: "messages"
};
const hasPerm = (p, k) => p[k] === true || (PARENT[k] ? hasPerm(p, PARENT[k]) : false);
const COMMUNITY_DEFAULT = ["Facebook", "WhatsApp", "Telegram", "YouTube", "Discord"]
  .map(n => ({ name: n, url: "", type: n.toLowerCase(), enabled: true }));

/* ---------- state ---------- */
let me = null;
let role = "owner";
let perms = {};
let myName = "";
let unsubs = [];
let reqUnsub = null;
let reqFilter = "pending";
let reqType = "add";
let requests = [];
let reqSeq = 0;
let tournaments = [];
let appS = {};                 // settings/app (লাইভ)
let users = [];
let usersLoaded = false;
let pFilter = "all";
const userCache = new Map();   // uid -> user data | null
let currentView = "requests";
let busy = false;

const can = p => role === "owner" || hasPerm(perms, p);
const isOwner = () => role === "owner";
function need(p) {
  if (can(p)) return true;
  toast("এই কাজের অনুমতি আপনার নেই।");
  return false;
}

/* ---------- helpers ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const ms = ts => (ts && ts.toMillis ? ts.toMillis() : 0);
const fmtDate = ts => (ts && ts.toDate ? ts.toDate().toLocaleString() : "");
const row = (k, v) => `<div class="row"><span>${esc(k)}</span><span>${v}</span></div>`;

function safeHttps(url) {
  try { const u = new URL(url); return u.protocol === "https:" ? u.href : ""; } catch { return ""; }
}

let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}

function openModal(html) { $("modalBox").innerHTML = html; $("modal").hidden = false; }
function closeModal() { $("modal").hidden = true; $("modalBox").innerHTML = ""; }
$("modal").addEventListener("click", e => { if (e.target === $("modal")) closeModal(); });

function errMsg(e) {
  if (!e) return "Unknown error";
  if (e.code === "permission-denied") return "অনুমতি নেই (Rules আপডেট করেছেন তো? অথবা এই কাজের Permission নেই) / Permission denied.";
  if (e.code === "unavailable" || e.code === "auth/network-request-failed") return "ইন্টারনেট সংযোগ নেই। / No internet.";
  return e.message || String(e);
}

// বাটন চাপার সময় একসাথে দুইবার কাজ হওয়া আটকায়
async function guarded(btn, fn) {
  if (busy) return;
  busy = true;
  if (btn) btn.disabled = true;
  try { await fn(); }
  catch (e) { console.error(e); toast(errMsg(e)); }
  finally { busy = false; if (btn) btn.disabled = false; }
}

// ✅ টিক দিলে তবেই CONFIRM চালু হয় (ভুল ট্যাপ আটকাতে)
function tickModal(title, bodyHtml, action, data) {
  const attrs = Object.entries(data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ");
  openModal(`<h3>${title}</h3>${bodyHtml}
<label class="check tick"><input type="checkbox" id="tickBox"> ✅ আমি নিশ্চিত</label>
<div class="modal-actions">
<button class="btn" data-action="closeModal">CANCEL</button>
<button class="btn solid" id="tickGo" data-action="${action}" ${attrs} disabled>CONFIRM</button>
</div>`);
}
document.addEventListener("change", e => {
  if (e.target && e.target.id === "tickBox") { const b = $("tickGo"); if (b) b.disabled = !e.target.checked; }
});

// কে কী করেছে: Logs-এ লেখা হয় (Admin-এর নামসহ)
const logRef = () => doc(collection(db, "adminLogs"));
const logData = (type, text, extra) => ({
  type, text, by: me.uid, byName: myName, createdAt: serverTimestamp(), ...(extra || {})
});

/* ---------- theme ---------- */
const THEME_KEY = "thbd-admin-theme";
const THEME_ICONS =
  '<svg class="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
  '<svg class="i-moon" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const currentTheme = () => (document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
function applyTheme(t, save) {
  document.documentElement.setAttribute("data-theme", t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t === "light" ? "#ffffff" : "#000000");
  document.querySelectorAll(".theme-btn").forEach(b =>
    b.setAttribute("aria-label", t === "light" ? "Switch to dark mode" : "Switch to light mode"));
  if (save) { try { localStorage.setItem(THEME_KEY, t); } catch {} }
}
document.querySelectorAll(".theme-btn").forEach(b => {
  b.innerHTML = THEME_ICONS;
  b.onclick = () => applyTheme(currentTheme() === "light" ? "dark" : "light", true);
});
applyTheme(currentTheme(), false);

/* ---------- auth ---------- */
function show(name) {
  $("loadingView").hidden = name !== "loading";
  $("loginView").hidden = name !== "login";
  $("appView").hidden = name !== "app";
}

$("eyeBtn").onclick = () => {
  const i = $("loginPassword");
  const hide = i.type === "password";
  i.type = hide ? "text" : "password";
  $("eyeBtn").classList.toggle("shown", hide);
  $("eyeBtn").setAttribute("aria-label", hide ? "Hide password" : "Show password");
};

function loginErr(code) {
  const map = {
    "auth/invalid-email": "ইমেইল সঠিক নয়।",
    "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড ভুল।",
    "auth/invalid-login-credentials": "ইমেইল বা পাসওয়ার্ড ভুল।",
    "auth/user-not-found": "ইমেইল বা পাসওয়ার্ড ভুল।",
    "auth/wrong-password": "ইমেইল বা পাসওয়ার্ড ভুল।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ নেই।"
  };
  return map[code] || "লগইন করা যায়নি।";
}

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("loginEmail").value.trim();
  const pass = $("loginPassword").value;
  const err = $("loginError");
  err.textContent = "";
  if (!email || !pass) { err.textContent = "ইমেইল ও পাসওয়ার্ড দিন।"; return; }
  const btn = $("loginButton");
  btn.disabled = true; btn.textContent = "PLEASE WAIT...";
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    $("loginPassword").value = "";
  } catch (ex) {
    err.textContent = loginErr(ex && ex.code);
  } finally {
    btn.disabled = false; btn.textContent = "LOGIN";
  }
});

onAuthStateChanged(auth, async user => {
  stopAll();
  if (!user) { me = null; show("login"); return; }
  show("loading");
  let adminDoc = null;
  try {
    const s = await getDoc(doc(db, "admins", user.uid));
    adminDoc = s.exists() ? s.data() : null;
  } catch (e) { console.error(e); }
  if (!adminDoc) {
    $("loginError").textContent = "এই অ্যাকাউন্ট Admin নয় (admins তালিকায় নেই)।";
    try { await signOut(auth); } catch {}
    show("login");
    return;
  }
  me = user;
  role = adminDoc.role === "moderator" ? "moderator" : "owner";   // role না থাকলে Owner
  perms = (adminDoc.perms && typeof adminDoc.perms === "object") ? adminDoc.perms : {};
  myName = String(adminDoc.name || user.email || "Admin").slice(0, 40);
  show("app");
  startApp();
});

$("logoutBtn").onclick = async () => { stopAll(); try { await signOut(auth); } catch {} };

function stopAll() {
  unsubs.forEach(u => { try { u(); } catch {} });
  unsubs = [];
  if (reqUnsub) { try { reqUnsub(); } catch {} reqUnsub = null; }
  requests = []; tournaments = []; users = []; usersLoaded = false; userCache.clear(); appS = {};
}

/* ---------- app start / tabs ---------- */
function tabAllowed(b) {
  const need = String(b.dataset.perm || "").split(",").filter(Boolean);
  if (need.includes("owner")) return isOwner();
  return need.some(p => can(p));
}

function startApp() {
  // কোন ট্যাব এই Admin দেখতে পারবে
  document.querySelectorAll("#homeGrid .tile").forEach(b => { b.hidden = !tabAllowed(b); });
  applyOrder($("homeGrid"), ORDER_HOME);

  // Pending সংখ্যা (ট্যাব ও Add Point / Withdraw বাটনের ব্যাজ)
  unsubs.push(onSnapshot(query(collection(db, "walletRequests"), where("status", "==", "pending")), snap => {
    let add = 0, wd = 0;
    snap.docs.forEach(d => { if (d.data().type === "withdraw") wd++; else add++; });
    $("pendingBadge").textContent = snap.size;
    $("pendingBadge").hidden = snap.size === 0;
    $("badgeAdd").textContent = add; $("badgeAdd").hidden = add === 0;
    $("badgeWd").textContent = wd; $("badgeWd").hidden = wd === 0;
  }, e => console.error(e)));

  unsubs.push(onSnapshot(collection(db, "tournaments"), snap => {
    tournaments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    tournaments.sort((a, b) => (String(b.date || "") + " " + String(b.time || "")).localeCompare(String(a.date || "") + " " + String(a.time || "")));
    renderTournaments();
  }, e => { console.error(e); toast(errMsg(e)); }));

  unsubs.push(onSnapshot(doc(db, "settings", "app"), snap => {
    appS = snap.exists() ? snap.data() : {};
    renderTournaments();
  }, e => console.warn("settings/app", e)));

  listenRequests();
  listenMessages();
  setArrange($("homeGrid"), false);
  showView("home");
}

const VIEWS = ["home", "requests", "tournaments", "players", "settings", "logs", "mods", "refer", "messages", "leaderboard"];
const ORDER_HOME = "thbd-admin-order-home";
const ORDER_SET = "thbd-admin-order-settings";

/* ---------- বক্স সাজানো (ARRANGE): ◀ ▶ বাটন বা টেনে ছেড়ে; সাজানো ক্রম এই ডিভাইসে মনে থাকে ---------- */
function applyOrder(box, key) {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(key) || "[]"); } catch {}
  if (!Array.isArray(saved)) saved = [];
  const items = [...box.children].filter(c => c.dataset && c.dataset.key);
  const pos = new Map(items.map((c, i) => [c, i]));
  const rank = c => { const i = saved.indexOf(c.dataset.key); return i < 0 ? 1000 + pos.get(c) : i; };
  items.sort((a, b) => rank(a) - rank(b)).forEach(c => box.appendChild(c));
}
function saveOrder(box) {
  const key = box.id === "homeGrid" ? ORDER_HOME : ORDER_SET;
  try { localStorage.setItem(key, JSON.stringify([...box.children].map(c => c.dataset.key).filter(Boolean))); } catch {}
}
function setArrange(box, on) {
  if (!box) return;
  box.classList.toggle("arranging", on);
  box.querySelectorAll(".mvbtn").forEach(m => m.remove());
  if (on) box.querySelectorAll(".tile").forEach(t => {
    t.insertAdjacentHTML("beforeend", '<span class="mvbtn" data-mv="-1">&#9664;</span><span class="mvbtn" data-mv="1">&#9654;</span>');
  });
  const btn = document.querySelector(`[data-action="arrangeToggle"][data-target="${box.id}"]`);
  if (btn) btn.innerHTML = on ? "&#10003; DONE" : "&#8645; ARRANGE";
}
function arrangeToggle(el) {
  const box = $(el.dataset.target);
  setArrange(box, !box.classList.contains("arranging"));
}
function moveTile(t, dir) {
  const sibs = [...t.parentElement.children].filter(c => !c.hidden && c.classList.contains("tile"));
  const i = sibs.indexOf(t), o = sibs[i + dir];
  if (!o) return;
  if (dir < 0) o.before(t); else o.after(t);
  saveOrder(t.parentElement);
}
let dragEl = null;
document.addEventListener("pointerdown", e => {
  const t = e.target.closest && e.target.closest(".tilegrid.arranging .tile");
  if (!t || e.target.closest(".mvbtn")) return;
  dragEl = t; t.classList.add("drag");
});
document.addEventListener("pointermove", e => {
  if (!dragEl) return;
  const over = document.elementFromPoint(e.clientX, e.clientY);
  const t = over && over.closest && over.closest(".tile");
  if (!t || t === dragEl || t.parentElement !== dragEl.parentElement) return;
  if (dragEl.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) t.after(dragEl); else t.before(dragEl);
});
const endDrag = () => { if (dragEl) { dragEl.classList.remove("drag"); saveOrder(dragEl.parentElement); dragEl = null; } };
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);

// বক্সে ক্লিক (সাজানোর সময় খোলে না)
document.addEventListener("click", e => {
  const mv = e.target.closest && e.target.closest(".mvbtn");
  if (mv) { e.preventDefault(); e.stopPropagation(); moveTile(mv.closest(".tile"), Number(mv.dataset.mv)); return; }
  const t = e.target.closest && e.target.closest(".tile");
  if (!t) return;
  if (t.parentElement.classList.contains("arranging")) return;
  if (t.dataset.view) showView(t.dataset.view);
  else if (t.dataset.set) openSetting(t.dataset.set);
  else if (t.dataset.tmode !== undefined) { tMode = t.dataset.tmode; renderTournaments(); window.scrollTo(0, 0); }
  else if (t.dataset.logcat) { logCat = t.dataset.logcat; logHidden = false; logSel.clear(); loadLogs(); window.scrollTo(0, 0); }
});

function goHome() { showView("home"); }

function showView(name) {
  currentView = name;
  VIEWS.forEach(v => { $("view-" + v).hidden = v !== name; });
  $("backBar").hidden = name === "home";
  const tile = document.querySelector(`#homeGrid .tile[data-view="${name}"]`);
  $("backTitle").textContent = tile ? tile.textContent.replace(/\d+$/, "").trim() : "";
  if (name === "players") $("badgeCatBtn").hidden = !can("pBadge");
  if (name === "players" && !usersLoaded) loadUsers();
  if (name === "settings") { settingsOpen = null; loadSettings(); }
  if (name === "tournaments") { tMode = null; renderTournaments(); }
  if (name === "logs") { logCat = null; logHidden = false; loadLogs(); }
  if (name === "refer") loadRefer();
  if (name === "messages") renderMessages();
  if (name === "leaderboard") loadLb();
  if (name === "mods") loadMods();
  window.scrollTo(0, 0);
}

/* ---------- Game Mode তালিকা ---------- */
function modesList() {
  if (Array.isArray(appS.gameModes)) {
    return appS.gameModes.filter(m => m && m.key).map(m => ({
      key: String(m.key), name: String(m.name || m.key), image: String(m.image || ""),
      color: m.color === true, enabled: m.enabled !== false
    }));
  }
  const mi = appS.modeImages || {};
  return DEFAULT_MODES.map(m => ({ ...m, image: String(mi[m.key] || ""), color: false, enabled: true }));
}
const modeName = key => { const m = modesList().find(x => x.key === key); return m ? m.name : key; };
function slugify(name, taken) {
  let base = String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "mode";
  let k = base, i = 2;
  while (taken.has(k)) k = base + "-" + (i++);
  return k;
}

/* ---------- users cache ---------- */
async function ensureUsers(uids) {
  const need = [...new Set(uids)].filter(u => u && !userCache.has(u));
  await Promise.all(need.map(async uid => {
    try {
      const s = await getDoc(doc(db, "users", uid));
      userCache.set(uid, s.exists() ? s.data() : null);
    } catch { userCache.set(uid, null); }
  }));
}
const userName = uid => {
  const u = userCache.get(uid);
  return u ? `${esc(u.username)} <span class="muted">(${esc(u.email || "")})</span>` : esc(uid);
};
const plainName = uid => { const u = userCache.get(uid); return u ? u.username : uid; };

/* =====================================================================
   REQUESTS (Add Point / Withdraw আলাদা সেকশন)
   ===================================================================== */
document.querySelectorAll("#reqTypes .seg-btn").forEach(b => {
  b.onclick = () => {
    reqType = b.dataset.type;
    document.querySelectorAll("#reqTypes .seg-btn").forEach(x => x.classList.toggle("active", x === b));
    renderRequests();
  };
});
document.querySelectorAll("#reqFilters .seg-btn").forEach(b => {
  b.onclick = () => {
    reqFilter = b.dataset.filter;
    document.querySelectorAll("#reqFilters .seg-btn").forEach(x => x.classList.toggle("active", x === b));
    listenRequests();
  };
});

function listenRequests() {
  if (reqUnsub) { try { reqUnsub(); } catch {} reqUnsub = null; }
  const col = collection(db, "walletRequests");
  const q = (reqFilter === "all" || reqFilter === "hidden")
    ? query(col, orderBy("createdAt", "desc"), limit(300))
    : query(col, where("status", "==", reqFilter), limit(300));
  reqUnsub = onSnapshot(q, snap => {
    requests = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    requests.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
    renderRequests();
  }, e => { console.error(e); toast(errMsg(e)); });
}

async function renderRequests() {
  const seq = ++reqSeq;
  const list = requests.filter(r => {
    const isAdd = r.type !== "withdraw";
    if ((reqType === "add") !== isAdd) return false;
    return reqFilter === "hidden" ? r.hiddenByAdmin === true : r.hiddenByAdmin !== true;
  });
  await ensureUsers(list.map(r => r.uid));
  await ensureUsers(list.map(r => (userCache.get(r.uid) || {}).referredBy));
  if (seq !== reqSeq) return;
  const qs = ($("reqSearch").value || "").trim().toLowerCase();
  if (qs) {
    const hay = r => { const u = userCache.get(r.uid) || {}; return [r.transactionId, r.mobile, r.method, r.amount, r.status, r.adminFeedback, u.username, u.email, u.mobile].join(" ").toLowerCase(); };
    for (let i = list.length - 1; i >= 0; i--) if (!hay(list[i]).includes(qs)) list.splice(i, 1);
  }
  const pb = $("reqPurgeBar");
  pb.hidden = !(reqFilter === "hidden" && isOwner() && list.length);
  pb.innerHTML = pb.hidden ? "" : `<button class="btn" data-action="reqPurgeAll">DELETE ALL HIDDEN (${list.length})</button>`;
  $("reqList").innerHTML = list.length
    ? list.map(reqCard).join("")
    : `<p class="empty">কোনো রিকোয়েস্ট নেই। / No requests.</p>`;
}

let reqSearchT = 0;
$("reqSearch").addEventListener("input", () => { clearTimeout(reqSearchT); reqSearchT = setTimeout(renderRequests, 200); });
function reqPerm(r, decision) {
  const w = r && r.type === "withdraw", ok = decision === "approved";
  return w ? (ok ? "reqWdOk" : "reqWdNo") : (ok ? "reqAddOk" : "reqAddNo");
}
function reqCard(r) {
  const u = userCache.get(r.uid) || {};
  const isAdd = r.type !== "withdraw";
  const st = String(r.status || "pending");
  const canOk = can(isAdd ? "reqAddOk" : "reqWdOk");
  const canNo = can(isAdd ? "reqAddNo" : "reqWdNo");
  const canReq = canOk || canNo;
  const canHide = can("reqHide");
  let actions = "";
  if (canReq && st === "pending") {
    actions = `<div class="actions">
${canOk ? `<button class="btn solid" data-action="reqAsk" data-id="${esc(r.id)}" data-decision="approved">APPROVE</button>` : ""}
${canNo ? `<button class="btn" data-action="reqAsk" data-id="${esc(r.id)}" data-decision="rejected">REJECT</button>` : ""}
</div>`;
  } else if (canHide) {
    actions = `<div class="actions">
${r.hiddenByAdmin === true && isOwner() ? `<button class="btn" data-action="reqPurgeAsk" data-id="${esc(r.id)}">DELETE FOREVER</button>` : ""}
${r.hiddenByAdmin === true
    ? `<button class="btn" data-action="reqRestore" data-id="${esc(r.id)}">RESTORE</button>`
    : `<button class="btn" data-action="reqHideAsk" data-id="${esc(r.id)}">HIDE</button>`}
${r.hiddenFromPlayer === true
    ? `<button class="btn" data-action="reqPlayerAsk" data-id="${esc(r.id)}" data-hide="0">SHOW TO PLAYER</button>`
    : `<button class="btn" data-action="reqPlayerAsk" data-id="${esc(r.id)}" data-hide="1">HIDE FROM PLAYER</button>`}
</div>`;
  }
  return `<div class="card">
<div class="card-head"><strong>${isAdd ? "ADD POINT" : "WITHDRAW"}</strong><span class="tag">${esc(st.toUpperCase())}</span></div>
${r.hiddenFromPlayer === true ? `<p class="hint" style="margin:0 0 6px">★ প্লেয়ারের History থেকে লুকানো</p>` : ""}
${row("Player", userName(r.uid))}
${isAdd && u.referredBy ? row("Referred by", esc(plainName(u.referredBy))) : ""}
${row("Current Balance", esc(u.credits ?? "?") + " Points")}
${row("Amount", esc(r.amount) + " Points")}
${row("Method", `<b class="pm-${esc(r.method)}">${esc(r.method)}</b>`)}
${isAdd ? row("Transaction ID", esc(r.transactionId)) : row("Mobile Number", esc(r.mobile))}
${row("Sent", esc(fmtDate(r.createdAt)))}
${isAdd && st === "pending" && canReq ? vfBox(r) : ""}
${r.reviewedAt ? row("Decided", esc(fmtDate(r.reviewedAt))) : ""}
${r.reviewedBy ? row("Decided by", esc(r.reviewedBy)) : ""}
${r.adminFeedback ? `<div class="note-box">Admin Feedback: ${esc(r.adminFeedback)}</div>` : ""}
${actions}
</div>`;
}

async function reqAsk(id, decision) {
  const _r0 = requests.find(x => x.id === id); if (!need(reqPerm(_r0, decision))) return;
  const r = requests.find(x => x.id === id);
  if (!r) return;
  await ensureUsers([r.uid]);
  const u = userCache.get(r.uid) || {};
  const isAdd = r.type !== "withdraw";
  const bal = Number(u.credits || 0);
  const amt = Number(r.amount || 0);
  const after = isAdd ? bal + amt : bal - amt;
  const approve = decision === "approved";

  // এই Transaction ID আগেই Approve হয়ে থাকলে আবার Approve করা যাবে না
  let usedAlready = false;
  if (approve && isAdd) {
    try { usedAlready = (await getDoc(doc(db, "usedTransactions", String(r.transactionId || "").toLowerCase()))).exists(); } catch {}
  }
  const lowBal = approve && !isAdd && bal < amt;
  const blocked = lowBal || usedAlready;

  openModal(`
<h3>${approve ? "APPROVE" : "REJECT"} — ${isAdd ? "ADD POINT" : "WITHDRAW"}</h3>
<p>Player: ${userName(r.uid)}</p>
<p>Amount: ${esc(amt)} Points via ${esc(r.method)}</p>
${isAdd ? `<p>Transaction ID: <b>${esc(r.transactionId)}</b></p>` : ""}
${approve
    ? `<p>Balance: <b>${esc(bal)}</b> → <b>${esc(after)}</b> Points</p>
${lowBal ? `<p class="note-box">⚠ ব্যালেন্স যথেষ্ট নয়, Approve করা যাবে না। Reject করে কারণ জানান।</p>` : ""}
${usedAlready ? `<p class="note-box">⚠ এই Transaction ID আগেই Approve করা হয়েছে, তাই আবার Approve করা যাবে না। শুধু Reject করতে পারবেন।</p>` : ""}`
    : `<p>Reject করলে ব্যালেন্স বদলাবে না।</p>`}
<label for="decNote">${approve ? "Note to player (optional)" : "Reject-এর কারণ (বাধ্যতামূলক)"}</label>
<textarea id="decNote" maxlength="200" placeholder="${approve ? "ঐচ্ছিক" : "যেমন: Transaction ID পাওয়া যায়নি"}"></textarea>
<label class="check tick"><input type="checkbox" id="decMsg"> প্লেয়ারকে মেসেজ দেখান (Inbox-এ)</label>
<div class="modal-actions">
<button class="btn" data-action="closeModal">CANCEL</button>
<button class="btn solid" data-action="reqDecide" data-id="${esc(id)}" data-decision="${esc(decision)}" ${blocked ? "disabled" : ""}>${approve ? "APPROVE" : "REJECT"}</button>
</div>`);
}

async function reqDecide(id, decision, btn) {
  const _r1 = requests.find(x => x.id === id); if (!need(reqPerm(_r1, decision))) return;
  const note = $("decNote").value.trim();
  if (decision === "rejected" && note.length < 3) { toast("Reject-এর কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।"); return; }
  const showMsg = !!($("decMsg") && $("decMsg").checked);
  await guarded(btn, async () => {
    let uid = null;
    await runTransaction(db, async tx => {
      const reqRef = doc(db, "walletRequests", id);
      const rs = await tx.get(reqRef);
      if (!rs.exists()) throw new Error("রিকোয়েস্ট পাওয়া যায়নি।");
      const r = rs.data();
      if (r.status !== "pending") throw new Error("এই রিকোয়েস্টের সিদ্ধান্ত আগেই হয়ে গেছে।");
      uid = r.uid;
      const userRef = doc(db, "users", r.uid);
      const isAdd = r.type !== "withdraw";
      const usedRef = isAdd ? doc(db, "usedTransactions", String(r.transactionId || "").toLowerCase()) : null;
      let us = null, used = null;
      if (decision === "approved") {
        us = await tx.get(userRef);
        if (!us.exists()) throw new Error("প্লেয়ার পাওয়া যায়নি।");
        if (usedRef) used = await tx.get(usedRef);
      }
      const amt = Number(r.amount || 0);
      if (decision === "approved") {
        if (used && used.exists()) throw new Error("এই Transaction ID আগেই Approve করা হয়েছে। শুধু Reject করা যাবে।");
        const cur = Number(us.data().credits || 0);
        let next;
        if (!isAdd) {
          if (cur < amt) throw new Error("প্লেয়ারের ব্যালেন্স যথেষ্ট নয়।");
          next = cur - amt;
        } else next = cur + amt;
        tx.update(userRef, { credits: next, lastReq: id });
        if (usedRef) tx.set(usedRef, { requestId: id, uid: r.uid, amount: amt, method: String(r.method || ""), at: serverTimestamp() });
      }
      tx.update(reqRef, { status: decision, adminFeedback: note, reviewedAt: serverTimestamp(), reviewedBy: myName });
      if (showMsg) tx.set(doc(collection(db, "notifications")), {
        to: r.uid, kind: "request", replyAllowed: false, by: me.uid, byName: myName, createdAt: serverTimestamp(),
        title: `${isAdd ? "Add Point" : "Withdraw"} ${decision === "approved" ? "Approved" : "Rejected"}`,
        text: `${amt} Points (${String(r.method || "")})${note ? "\n" + note : ""}`.slice(0, 1000)
      });
      tx.delete(doc(db, "pendingLocks", r.uid));   // প্লেয়ার আবার নতুন রিকোয়েস্ট পাঠাতে পারবে
      tx.set(logRef(), logData("request",
        `${decision === "approved" ? "Approved" : "Rejected"} ${isAdd ? "Add Point" : "Withdraw"} ${amt} pts (${plainName(r.uid)})`,
        { uid: r.uid, requestId: id }));
    });
    if (uid) { userCache.delete(uid); users = users.filter(u => u.uid !== uid); usersLoaded = false; }
    closeModal();
    toast(decision === "approved" ? "Approved ✓" : "Rejected ✕");
  });
}

// Admin তালিকা থেকে লুকানো (Pending লুকানো যায় না); প্লেয়ারের History বদলায় না
function reqHideAsk(id) {
  if (!need("reqHide")) return;
  const r = requests.find(x => x.id === id);
  if (!r || r.status === "pending") { toast("Pending রিকোয়েস্ট লুকানো যায় না। আগে Approve বা Reject করুন।"); return; }
  tickModal("HIDE REQUEST",
    `<p>এই রিকোয়েস্ট শুধু আপনার Admin তালিকা থেকে লুকাবে। Firebase-এ থেকে যাবে এবং প্লেয়ারের History আগের মতোই থাকবে। পরে HIDDEN ফিল্টার থেকে ফিরিয়ে আনতে পারবেন।</p>`,
    "reqHideYes", { id });
}
async function reqSetFlag(id, field, value, text, btn) {
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.update(doc(db, "walletRequests", id), { [field]: value });
    b.set(logRef(), logData("request-flag", text, { requestId: id }));
    await b.commit();
    closeModal();
    toast("Done ✓");
  });
}
const reqHideYes = (id, btn) => reqSetFlag(id, "hiddenByAdmin", true, "Hid request from Admin list", btn);
const reqRestore = (id, btn) => reqSetFlag(id, "hiddenByAdmin", false, "Restored request to Admin list", btn);

// প্লেয়ারের Transaction History থেকে লুকানো / আবার দেখানো
function reqPlayerAsk(id, hide) {
  if (!need("reqHide")) return;
  const r = requests.find(x => x.id === id) || playerTx.find(x => x.id === id);
  if (!r) return;
  if (hide && r.status === "pending") { toast("Pending রিকোয়েস্ট প্লেয়ারের কাছ থেকে লুকানো যায় না।"); return; }
  tickModal(hide ? "HIDE FROM PLAYER" : "SHOW TO PLAYER",
    hide
      ? `<p>এই রিকোয়েস্ট প্লেয়ারের Transaction History থেকে উধাও হবে। Firebase-এ রেকর্ড থেকে যাবে। যেকোনো সময় আবার দেখাতে পারবেন।</p>`
      : `<p>এই রিকোয়েস্ট আবার প্লেয়ারের Transaction History-তে দেখা যাবে।</p>`,
    "reqPlayerYes", { id, hide: hide ? "1" : "0" });
}
const reqPlayerYes = async (id, hide, btn) => {
  const h = hide === "1";
  await reqSetFlag(id, "hiddenFromPlayer", h, h ? "Hid request from player's history" : "Showed request to player", btn);
  const x = playerTx.find(t => t.id === id); if (x) x.hiddenFromPlayer = h;
};

/* =====================================================================
   TOURNAMENTS
   ===================================================================== */

function to12h(v) {
  const m = /^(\d{2}):(\d{2})$/.exec(v || "");
  if (!m) return "";
  let h = Number(m[1]);
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m[2]} ${ap}`;
}
function to24h(s) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(s || "").trim());
  if (!m) return "";
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return String(h).padStart(2, "0") + ":" + m[2];
}
const opts = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(l)}</option>`).join("");

function rewardRow(pos, text) {
  return `<div class="rw-row">
<input class="rw-pos" type="number" min="1" max="100" value="${esc(pos)}" placeholder="#">
<input class="rw-text" maxlength="40" value="${esc(text)}" placeholder="Reward (যেমন: 500 অথবা Elite Pass)">
<button type="button" class="btn" data-action="rwDel" aria-label="Remove">✕</button>
</div>`;
}

// id থাকলে EDIT, dupId থাকলে সেই টুর্নামেন্টের কপি, দুটোই না থাকলে নতুন
let tRestore = false;
// # নম্বর: Title-এর প্রথম "#সংখ্যা" (যেমন #7, MATCH #12)। একই Category-তে একই নম্বর দুইবার নেওয়া যায় না।
const tNoOf = t => { const m = /#\s*(\d+)/.exec(String(t.title || "")); return m ? Number(m[1]) : null; };
function tNextNo(mode, exceptId) {
  let mx = 0;
  tournaments.forEach(t => { if (t.mode === mode && t.id !== exceptId) { const n = tNoOf(t); if (n !== null && n > mx) mx = n; } });
  return mx + 1;
}
/* ---- Match ID, Template, Bulk ---- */
let tSel = new Set();
const nextMatchId = () => tournaments.reduce((m, t) => Math.max(m, Number(t.matchId) || 0), 0) + 1;
const tplList = () => (Array.isArray(appS.tTemplates) ? appS.tTemplates : []);
const tplOpts = () => `<option value="">— Template বাছাই করুন —</option>` + tplList().map(x => `<option value="${esc(x.id)}">${esc(x.tplName || x.name)}</option>`).join("");
function tTplLoad() {
  const t = tplList().find(x => x.id === $("tTplSel").value);
  if (!t) { toast("আগে একটা Template বাছাই করুন।"); return; }
  $("tName").value = t.name || "";
  if ([...$("tMode").options].some(o => o.value === t.mode)) {
    $("tMode").value = t.mode;
    const ti = $("tTitle");
    if (ti.dataset.auto !== undefined && ti.value === ti.dataset.auto) { ti.value = "#" + tNextNo(t.mode); ti.dataset.auto = ti.value; }
  }
  $("tType").value = [...$("tType").options].some(o => o.value === t.type) ? t.type : "SOLO";
  $("customTypeBox").hidden = $("tType").value !== "CUSTOM";
  $("tCustomN").value = t.customN || "";
  $("tSlots").value = t.slots; $("tFee").value = t.fee; $("tPrize").value = t.prize ?? "";
  $("rwList").innerHTML = (Array.isArray(t.rewards) ? t.rewards : []).map(r => rewardRow(r.pos, r.reward)).join("");
  $("tPerKill").value = t.perKill || ""; $("tRules").value = t.rules || "";
  $("tTeam").checked = t.teamName === true;
  if (t.time) $("tTime").value = t.time;
  toast("Template লোড হয়েছে। এখন তারিখ দিয়ে SAVE করুন।");
}
async function tTplSave(btn) {
  if (!need("tCreate")) return;
  const name = $("tTplName").value.trim();
  if (name.length < 2 || name.length > 30) { toast("Template-এর নাম ২–৩০ অক্ষর দিন।"); return; }
  const rewards = [...$("rwList").querySelectorAll(".rw-row")].map(r => ({ pos: Number(r.querySelector(".rw-pos").value), reward: r.querySelector(".rw-text").value.trim() })).filter(r => Number.isInteger(r.pos) && r.pos >= 1 && r.pos <= 100 && r.reward);
  const type = $("tType").value;
  const mode = $("tMode").value === "__new__" ? "" : $("tMode").value;
  const old = tplList().find(x => String(x.tplName || x.name).toLowerCase() === name.toLowerCase());
  const item = {
    id: old ? old.id : ("tp" + Date.now().toString(36)), tplName: name,
    name: $("tName").value.trim().slice(0, 40), mode, type, customN: $("tCustomN").value.trim(),
    slots: Number($("tSlots").value) || 0, fee: Number($("tFee").value) || 0, prize: $("tPrize").value.trim(),
    rewards, perKill: $("tPerKill").value.trim(), rules: $("tRules").value.trim().slice(0, 3000),
    teamName: $("tTeam").checked, time: $("tTime").value
  };
  const out = tplList().filter(x => x.id !== item.id);
  out.push(item);
  if (out.length > 30) { toast("সর্বোচ্চ ৩০টা Template।"); return; }
  await guarded(btn, async () => {
    await saveSettingsDoc("app", { tTemplates: out }, { merge: true }, `Saved tournament template "${name}"`, "Template saved ✓");
    appS.tTemplates = out;
    if ($("tTplSel")) $("tTplSel").innerHTML = tplOpts();
  });
}
async function tTplDel(btn) {
  if (!need("tCreate")) return;
  const id = $("tTplSel").value;
  const t = tplList().find(x => x.id === id);
  if (!t) { toast("আগে একটা Template বাছাই করুন।"); return; }
  await guarded(btn, async () => {
    const out = tplList().filter(x => x.id !== id);
    await saveSettingsDoc("app", { tTemplates: out }, { merge: true }, `Deleted tournament template "${t.tplName || t.name}"`, "Template deleted");
    appS.tTemplates = out;
    $("tTplSel").innerHTML = tplOpts();
  });
}
function tSelUpd() {
  const n = tSel.size;
  document.querySelectorAll(".tselN").forEach(e => { e.textContent = n; });
  const a = $("tSelAll"); if (a) { const v = tModeList(); a.checked = v.length > 0 && v.every(t => tSel.has(t.id)); }
}
function tSelTog(el) { if (el.checked) tSel.add(el.dataset.id); else tSel.delete(el.dataset.id); tSelUpd(); }
function tSelAllTog(el) {
  tModeList().forEach(t => { if (el.checked) tSel.add(t.id); else tSel.delete(t.id); });
  document.querySelectorAll(".tsel").forEach(c => { c.checked = el.checked; });
  tSelUpd();
}
function tBulkDup() {
  if (!need("tCreate")) return;
  const items = [...tSel].map(id => tournaments.find(t => t.id === id)).filter(Boolean);
  if (!items.length) { toast("আগে টুর্নামেন্ট বাছাই করুন।"); return; }
  openModal(`<h3>DUPLICATE — ${items.length}টা</h3>
<p class="hint">নাম, Type, Slots, Entry, Prize, Rewards, Rules একই থাকবে। Join, Room ID কপি হয় না। প্রতিটা নতুন Match ID ও পরের # নম্বর পাবে।</p>
<label for="bdDate">নতুন Date (সবার জন্য)</label>
<input id="bdDate" type="date">
<label class="check"><input type="checkbox" id="bdKeep" checked> প্রতিটার আগের সময় (Time) রাখুন</label>
<label for="bdTime">অথবা সবার জন্য একই Time</label>
<input id="bdTime" type="time">
<p class="form-error" id="bdErr2" role="alert"></p>
<div class="modal-actions"><button class="btn" data-action="closeModal">CANCEL</button><button class="btn solid" data-action="tBulkDupYes">DUPLICATE</button></div>`);
}
async function tBulkDupYes(btn) {
  if (!need("tCreate")) return;
  const err = $("bdErr2"); err.textContent = "";
  const date = $("bdDate").value, keep = $("bdKeep").checked, time = $("bdTime").value;
  if (!date) { err.textContent = "নতুন Date দিন।"; return; }
  if (!keep && !time) { err.textContent = "Time দিন অথবা আগের সময় রাখার টিক দিন।"; return; }
  const items = [...tSel].map(id => tournaments.find(t => t.id === id)).filter(Boolean)
    .sort((a, b) => rankV(a) - rankV(b) || ordV(a) - ordV(b));
  const day0 = new Date(`${date}T00:00:00+06:00`).getTime();
  if (isNaN(day0)) { err.textContent = "Date ঠিক নয়।"; return; }
  let mid = nextMatchId();
  const counters = {};
  const docs = [];
  for (const t of items) {
    let tod;
    if (keep) {
      const sm = t.startAt && t.startAt.toMillis ? t.startAt.toMillis() : null;
      if (sm !== null) tod = (((sm + 6 * 3600000) % 86400000) + 86400000) % 86400000;
      else { const m = /^(\d{1,2}):(\d{2})/.exec(to24h(t.time) || ""); if (!m) { err.textContent = `"${t.name}"-এর সময় বোঝা যায়নি। একই Time দিন।`; return; } tod = (Number(m[1]) * 60 + Number(m[2])) * 60000; }
    } else { const m = /^(\d{2}):(\d{2})/.exec(time); tod = (Number(m[1]) * 60 + Number(m[2])) * 60000; }
    const startMs = day0 + tod;
    if (startMs <= Date.now()) { err.textContent = "নতুন Date ও Time ভবিষ্যতের হতে হবে।"; return; }
    let title = t.title || "";
    if (tNoOf(t) !== null) {
      if (counters[t.mode] === undefined) counters[t.mode] = tNextNo(t.mode);
      title = "#" + (counters[t.mode]++);
    }
    const d = {
      name: t.name, mode: t.mode, type: t.type, slots: t.slots, fee: t.fee, prize: t.prize,
      rewards: Array.isArray(t.rewards) ? t.rewards : [], title, perKill: t.perKill || "", rules: t.rules || "",
      date, time: to12h(new Date(startMs + 6 * 3600000).toISOString().slice(11, 16)),
      status: "upcoming", active: true, teamName: t.teamName === true,
      startAt: Timestamp.fromMillis(startMs), joinedCount: 0, matchId: mid++, createdAt: serverTimestamp()
    };
    docs.push(d);
  }
  await guarded(btn, async () => {
    for (let i = 0; i < docs.length; i += 200) {
      const b = writeBatch(db);
      docs.slice(i, i + 200).forEach(d => b.set(doc(collection(db, "tournaments")), d));
      if (i + 200 >= docs.length) b.set(logRef(), logData("tournament", `Bulk duplicated ${docs.length} tournament(s)`));
      await b.commit();
    }
    tSel.clear(); renderTournaments(); closeModal();
    toast(`${docs.length}টা টুর্নামেন্ট তৈরি হয়েছে ✓`);
  });
}
function tBulkDel() {
  if (!need("tDelete")) return;
  const items = [...tSel].map(id => tournaments.find(t => t.id === id)).filter(Boolean);
  if (!items.length) { toast("আগে টুর্নামেন্ট বাছাই করুন।"); return; }
  const plain = items.filter(t => !Number(t.joinedCount || 0));
  const purge = items.filter(t => Number(t.joinedCount || 0) > 0 && tIsDone(t));
  const blocked = items.filter(t => Number(t.joinedCount || 0) > 0 && !tIsDone(t));
  const canPurge = can("tPlayers");
  openModal(`<h3>DELETE — ${items.length}টা</h3>
<p>${plain.length}টা সরাসরি মুছবে।</p>
${purge.length ? `<p>${purge.length}টা শেষ হয়ে যাওয়া ম্যাচ Join রেকর্ডসহ স্থায়ীভাবে মুছবে (কোনো Refund হয় না)।${canPurge ? "" : " <b>(অনুমতি নেই, এগুলো বাদ যাবে)</b>"}</p>` : ""}
${blocked.length ? `<p><b>${blocked.length}টা মুছবে না</b> (Join থাকা চালু ম্যাচ: আগে PLAYERS থেকে Join বাতিল করুন)।</p>` : ""}
<div class="modal-actions"><button class="btn" data-action="closeModal">CANCEL</button><button class="btn solid" data-action="tBulkDelYes">DELETE</button></div>`);
}
async function delTournament(t, purge) {
  if (purge) {
    const js = await getDocs(query(collection(db, "joins"), where("tournamentId", "==", t.id)));
    for (let i = 0; i < js.docs.length; i += 400) {
      const jb = writeBatch(db);
      js.docs.slice(i, i + 400).forEach(d => jb.delete(d.ref));
      await jb.commit();
    }
  }
  try { await deleteDoc(doc(db, "tournaments", t.id, "private", "room")); } catch {}
  await deleteDoc(doc(db, "tournaments", t.id));
}
async function tBulkDelYes(btn) {
  if (!need("tDelete")) return;
  const items = [...tSel].map(id => tournaments.find(t => t.id === id)).filter(Boolean);
  await guarded(btn, async () => {
    let n = 0, skipped = 0;
    for (const t of items) {
      const joined = Number(t.joinedCount || 0) > 0;
      if (joined && !(tIsDone(t) && can("tPlayers"))) { skipped++; continue; }
      await delTournament(t, joined);
      tSel.delete(t.id); n++;
    }
    try { await setDoc(logRef(), logData("tournament", `Bulk deleted ${n} tournament(s)`)); } catch {}
    renderTournaments(); closeModal();
    toast(`${n}টা মোছা হয়েছে${skipped ? `, ${skipped}টা বাদ গেছে` : ""}`);
  });
}
function tForm(id, dupId, restore) {
  tRestore = restore === true;
  const src = id || dupId;
  const t = src ? tournaments.find(x => x.id === src) : null;
  if (src && !t) return;
  const modes = modesList();
  const d = t
    ? { ...t, ...(restore ? { status: "upcoming", active: true } : {}), ...(dupId ? { name: "Copy of " + t.name, date: "", time: "", status: "upcoming", active: true, joinedCount: 0 } : {}) }
    : { name: "", mode: (tMode && modes.some(m => m.key === tMode) ? tMode : (modes.find(m => m.enabled) || modes[0] || { key: "" }).key), type: "SOLO", slots: 48, fee: 0, prize: 0, date: "", time: "", status: "upcoming", active: true, joinedCount: 0, rewards: [], teamName: false };

  if (!id) d.title = "#" + tNextNo(d.mode);   // নতুন বা Duplicate: পরের ফাঁকা নম্বর নিজে বসে (হাতে বদলানো যায়)
  let typeSel = d.type, customN = "";
  if (!PRESET_TYPES.includes(typeSel)) {
    const m = /^(\d{1,2}) VS \1$/i.exec(String(typeSel || ""));
    if (m) { typeSel = "CUSTOM"; customN = m[1]; } else typeSel = "SOLO";
  }
  const rewards = (Array.isArray(d.rewards) ? d.rewards : []).slice().sort((a, b) => Number(a.pos) - Number(b.pos));
  const modeOpts = modes.map(m => `<option value="${esc(m.key)}" ${m.key === d.mode ? "selected" : ""}>${esc(m.name)}${m.enabled ? "" : " (hidden)"}</option>`).join("")
    + (can("sModes") ? `<option value="__new__">+ ADD MODE</option>` : "");

  openModal(`
<h3>${id ? "EDIT TOURNAMENT" : dupId ? "DUPLICATE TOURNAMENT" : "NEW TOURNAMENT"}</h3>
${dupId ? `<p class="hint">কপি হয়েছে। নাম, তারিখ ও সময় ঠিক করে SAVE চাপুন। Room ID কপি হয় না।</p>` : ""}
${!id && can("tCreate") && tplList().length ? `<div class="box"><label for="tTplSel" style="margin-top:0">Template থেকে শুরু করুন</label>
<select id="tTplSel">${tplOpts()}</select>
<div class="actions"><button type="button" class="btn" data-action="tTplLoad">LOAD</button><button type="button" class="btn" data-action="tTplDel">DELETE TEMPLATE</button></div></div>` : ""}
${id && t && t.matchId ? `<p class="hint">MATCH ID: <b>${esc(t.matchId)}</b> (নিজে বসে, বদলানো যায় না)</p>` : ""}
<label for="tTitle">Tournament Title (#) — ঐচ্ছিক</label>
<input id="tTitle" maxlength="30" value="${esc(d.title || "")}" placeholder="যেমন: #101 অথবা MATCH #5">
<p class="hint">কার্ডে নামের উপরে বড় করে দেখায়। পরে যেকোনো সময় EDIT করে বদলাতে পারবেন।</p>
<label for="tName">Name</label>
<input id="tName" maxlength="40" value="${esc(d.name)}" placeholder="যেমন: Solo Tournament">
<label for="tMode">Game Mode</label>
<select id="tMode">${modeOpts}</select>
<div class="box" id="newModeBox" hidden>
<label for="nmName" style="margin-top:0">নতুন Game Mode-এর নাম</label>
<input id="nmName" maxlength="24" placeholder="যেমন: CS RANKED">
<label for="nmImg">থাম্বনেইল ছবির https লিংক (ঐচ্ছিক)</label>
<input id="nmImg" placeholder="https://...">
<p class="hint">SAVE করলে Player App-এর Home-এ নতুন Game Card আসবে।</p>
</div>
<label for="tType">Type</label>
<select id="tType">${opts([...PRESET_TYPES, "CUSTOM"].map(x => [x, x === "CUSTOM" ? "CUSTOM (N VS N)" : x]), typeSel)}</select>
<div class="box" id="customTypeBox" ${typeSel === "CUSTOM" ? "" : "hidden"}>
<label for="tCustomN" style="margin-top:0">প্রতি পক্ষে কতজন (১ থেকে ১০)</label>
<input id="tCustomN" type="number" min="1" max="10" value="${esc(customN)}" placeholder="যেমন: 5">
<p class="hint">৫ দিলে Type হবে "5 VS 5" এবং Join-এর সময় ৫টা IGN ঘর আসবে।</p>
</div>
<div class="two">
<div><label for="tSlots">Slots</label><input id="tSlots" type="number" min="1" max="100" value="${esc(d.slots)}"></div>
<div><label for="tFee">Entry Points</label><input id="tFee" type="number" min="0" max="10000" value="${esc(d.fee)}"></div>
</div>
<label for="tPrize">Prize</label>
<input id="tPrize" maxlength="30" value="${esc(d.prize)}" placeholder="যেমন: 100">
<h3 style="margin:16px 0 0;font-size:13px">POSITION REWARDS</h3>
<p class="hint">ঐচ্ছিক। #1, #2... অনুযায়ী Reward লিখুন, Player App-এর Details পেজে দেখাবে।</p>
<div id="rwList">${rewards.map(r => rewardRow(r.pos, r.reward)).join("")}</div>
<div class="actions"><button type="button" class="btn" data-action="rwAdd">+ ADD POSITION</button></div>
<label for="tPerKill">PER KILL (প্রতি কিলে কত) — ঐচ্ছিক</label>
<input id="tPerKill" maxlength="40" value="${esc(d.perKill || "")}" placeholder="যেমন: 5 Points">
<div class="two">
<div><label for="tDate">Date</label><input id="tDate" type="date" value="${esc(d.date)}"></div>
<div><label for="tTime">Time</label><input id="tTime" type="time" value="${esc(to24h(d.time))}"></div>
</div>
<label for="tRules">এই ম্যাচের Rules (Join-এর সময় প্লেয়ারকে পড়ে "I'm Agree" টিক দিতে হবে)</label>
<textarea id="tRules" maxlength="3000" rows="6" placeholder="প্রতি লাইনে একটা নিয়ম লিখুন। ফাঁকা রাখলে সাধারণ Rules (Settings → Rules) দেখানো হবে।">${esc(d.rules || "")}</textarea>
<label for="tStatus">Match Status</label>
<select id="tStatus">${opts([["upcoming", "UPCOMING"], ["live", "LIVE"], ["completed", "COMPLETED"]], d.status || "upcoming")}</select>
<label class="check"><input type="checkbox" id="tTeam" ${d.teamName === true ? "checked" : ""}> Team Name (ON হলে Join-এ Team Name দিতে হবে)</label>
<label class="check"><input type="checkbox" id="tActive" ${d.active === false ? "" : "checked"}> Available (প্লেয়াররা দেখবে ও Join করতে পারবে)</label>
<p class="hint">Status <b>UPCOMING</b> ও Available চালু থাকলে তবেই প্লেয়ার Join করতে পারে।${id && t ? ` এখন Join হয়েছে: ${esc(t.joinedCount || 0)} জন।` : ""}</p>
<p class="form-error" id="tErr" role="alert"></p>
<div class="modal-actions">
<button class="btn" data-action="closeModal">CANCEL</button>
<button class="btn solid" data-action="tSave" data-id="${esc(id || "")}">SAVE</button>
</div>
<div class="box"><label for="tTplName" style="margin-top:0">এই সেটিং Template হিসেবে রাখুন (তারিখ ও # ছাড়া)</label>
<input id="tTplName" maxlength="30" placeholder="Template-এর নাম, যেমন: Daily Solo">
<div class="actions"><button type="button" class="btn" data-action="tTplSave">SAVE AS TEMPLATE</button></div></div>
${id && can("tDelete") ? `<div class="actions"><button class="btn" data-action="tDelete" data-id="${esc(id)}">DELETE TOURNAMENT</button></div>` : ""}`);
  if ($("tMode").value === "__new__") $("newModeBox").hidden = false;
  if (!id) $("tTitle").dataset.auto = $("tTitle").value;
}

document.addEventListener("change", e => {
  if (e.target && e.target.id === "tMode") {
    $("newModeBox").hidden = e.target.value !== "__new__";
    const ti = $("tTitle");   // নম্বর নিজে বসানো থাকলে নতুন Category-র পরের নম্বর বসায়
    if (ti && ti.dataset.auto !== undefined && ti.value === ti.dataset.auto && e.target.value !== "__new__") { ti.value = "#" + tNextNo(e.target.value); ti.dataset.auto = ti.value; }
  }
  if (e.target && e.target.id === "tType") $("customTypeBox").hidden = e.target.value !== "CUSTOM";
});

function rwAdd() {
  const list = $("rwList");
  if (!list) return;
  const rows = list.querySelectorAll(".rw-row");
  if (rows.length >= 20) { toast("সর্বোচ্চ ২০টা Position।"); return; }
  const max = [...list.querySelectorAll(".rw-pos")].reduce((m, i) => Math.max(m, Number(i.value) || 0), 0);
  list.insertAdjacentHTML("beforeend", rewardRow(max + 1, ""));
}

async function tSave(id, btn) {
  if (!need("tCreate")) return;
  const v = x => $(x).value.trim();
  const err = $("tErr");
  err.textContent = "";
  const prizeRaw = v("tPrize");

  // Type
  let type = v("tType");
  if (type === "CUSTOM") {
    const n = Number(v("tCustomN"));
    if (!Number.isInteger(n) || n < 1 || n > 10) { err.textContent = "CUSTOM সংখ্যা ১ থেকে ১০-এর মধ্যে পূর্ণ সংখ্যা হতে হবে।"; return; }
    type = `${n} VS ${n}`;
  }

  // Position Rewards
  const rewards = [];
  const seen = new Set();
  for (const r of $("rwList").querySelectorAll(".rw-row")) {
    const posRaw = r.querySelector(".rw-pos").value.trim();
    const text = r.querySelector(".rw-text").value.trim();
    if (!posRaw && !text) continue;
    const pos = Number(posRaw);
    if (!Number.isInteger(pos) || pos < 1 || pos > 100) { err.textContent = "Position ১ থেকে ১০০-এর মধ্যে পূর্ণ সংখ্যা হতে হবে।"; return; }
    if (!text || text.length > 40) { err.textContent = `#${pos}-এর Reward লিখুন (সর্বোচ্চ ৪০ অক্ষর)।`; return; }
    if (seen.has(pos)) { err.textContent = `#${pos} দুইবার দেওয়া হয়েছে।`; return; }
    seen.add(pos);
    rewards.push({ pos, reward: text });
  }
  rewards.sort((a, b) => a.pos - b.pos);

  // Game Mode (নতুন হলে সাথে সাথে বানানো হয়)
  let mode = v("tMode");
  let newModes = null;
  if (mode === "__new__") {
    if (!can("sModes")) { err.textContent = "নতুন Game Mode বানানোর অনুমতি নেই।"; return; }
    const nm = v("nmName");
    if (nm.length < 2) { err.textContent = "নতুন Game Mode-এর নাম দিন।"; return; }
    const img = v("nmImg");
    if (img && !safeHttps(img)) { err.textContent = "ছবির লিংক https:// দিয়ে শুরু হতে হবে।"; return; }
    const list = modesList();
    mode = slugify(nm, new Set(list.map(m => m.key)));
    newModes = [...list, { key: mode, name: nm.toUpperCase(), image: img, color: false, enabled: true }];
  }

  const d = {
    name: v("tName"), mode, type,
    slots: Number(v("tSlots")), fee: Number(v("tFee")),
    prize: /^\d+$/.test(prizeRaw) ? Number(prizeRaw) : prizeRaw,
    rewards,
    title: v("tTitle"), perKill: v("tPerKill"), rules: $("tRules").value.trim(),
    date: v("tDate"), time: to12h(v("tTime")),
    status: v("tStatus"), active: $("tActive").checked, teamName: $("tTeam").checked
  };
  { const dt = new Date(`${d.date}T${v("tTime")}:00+06:00`); if (!isNaN(dt.getTime())) d.startAt = Timestamp.fromDate(dt); }
  {
    const old = id ? tournaments.find(x => x.id === id) : null;
    if (d.status === "completed") { if (!old || old.status !== "completed" || !old.completedAt) d.completedAt = Timestamp.now(); }
    else if (old && old.completedAt) d.completedAt = deleteField();
  }
  if (d.name.length < 3) { err.textContent = "নাম কমপক্ষে ৩ অক্ষর।"; return; }
  {
    const no = tNoOf(d);
    if (no !== null && d.mode !== "__new__") {
      const clash = tournaments.find(t => t.id !== id && t.mode === d.mode && tNoOf(t) === no);
      if (clash) { err.textContent = `#${no} এই Category-তে আগেই ব্যবহার হয়েছে ("${clash.name}")। পরের ফাঁকা নম্বর: #${tNextNo(d.mode, id)}`; return; }
    }
  }
  if (tRestore && d.status === "upcoming" && d.startAt && d.startAt.toMillis() <= Date.now()) { err.textContent = "আবার Upcoming করতে ভবিষ্যতের Date ও Time দিন।"; return; }
  if (d.rules.length > 3000) { err.textContent = "Rules সর্বোচ্চ ৩০০০ অক্ষর।"; return; }
  if (!mode) { err.textContent = "Game Mode বাছাই করুন।"; return; }
  if (!Number.isInteger(d.slots) || d.slots < 1 || d.slots > 100) { err.textContent = "Slots ১ থেকে ১০০।"; return; }
  if (!Number.isInteger(d.fee) || d.fee < 0 || d.fee > 10000) { err.textContent = "Entry Points ০ থেকে ১০০০০ (পূর্ণ সংখ্যা)।"; return; }
  if (!d.date) { err.textContent = "তারিখ দিন।"; return; }
  if (!d.time) { err.textContent = "সময় দিন।"; return; }
  if (id) {
    const t = tournaments.find(x => x.id === id);
    if (t && d.slots < Number(t.joinedCount || 0)) { err.textContent = `Slots এখন Join হওয়া ${t.joinedCount} জনের চেয়ে কম হতে পারে না।`; return; }
  }
  await guarded(btn, async () => {
    const b = writeBatch(db);
    if (newModes) b.set(doc(db, "settings", "app"), { gameModes: newModes }, { merge: true });
    if (id) b.update(doc(db, "tournaments", id), d);
    else b.set(doc(collection(db, "tournaments")), { ...d, joinedCount: 0, matchId: nextMatchId(), createdAt: serverTimestamp() });
    b.set(logRef(), logData("tournament", `${id ? "Edited" : "Created"} tournament "${d.name}"${newModes ? " + new mode" : ""}`));
    await b.commit();
    closeModal();
    toast("Saved ✓");
  });
}

function tDelete(id) {
  if (!need("tDelete")) return;
  const t = tournaments.find(x => x.id === id);
  if (!t) return;
  if (tIsDone(t) && Number(t.joinedCount || 0) > 0) {
    // শেষ হয়ে যাওয়া (COMPLETED) ম্যাচ: Join রেকর্ডসহ স্থায়ীভাবে মোছা যায় (কোনো Refund হয় না)
    if (!can("tPlayers")) { toast("Join রেকর্ডসহ মুছতে 'Joined Players' অনুমতি লাগে।"); return; }
    openModal(`<h3>DELETE FOREVER</h3>
<p>"${esc(t.name)}" শেষ হয়ে গেছে। এটা মুছলে ${esc(t.joinedCount)}টা Join রেকর্ডও স্থায়ীভাবে মুছে যাবে (প্লেয়ারদের MY MATCHES থেকেও চলে যাবে)। কোনো Points ফেরত যাবে না। নিশ্চিত?</p>
<div class="modal-actions">
<button class="btn" data-action="closeModal">CANCEL</button>
<button class="btn solid" data-action="tDeleteYes" data-id="${esc(id)}" data-purge="1">DELETE FOREVER</button>
</div>`);
    return;
  }
  if (Number(t.joinedCount || 0) > 0) {
    openModal(`<h3>DELETE করা যাবে না</h3>
<p>এই টুর্নামেন্টে ${esc(t.joinedCount)} জন Join করেছে। আগে PLAYERS থেকে সবার Join বাতিল করে Points ফেরত দিন, অথবা EDIT-এ Available বন্ধ করে দিন।</p>
<div class="modal-actions"><button class="btn solid" data-action="closeModal">OK</button></div>`);
    return;
  }
  openModal(`<h3>DELETE TOURNAMENT</h3>
<p>"${esc(t.name)}" স্থায়ীভাবে মুছে যাবে। নিশ্চিত?</p>
<div class="modal-actions">
<button class="btn" data-action="closeModal">CANCEL</button>
<button class="btn solid" data-action="tDeleteYes" data-id="${esc(id)}">DELETE</button>
</div>`);
}

async function tDeleteYes(id, btn, purge) {
  if (!need("tDelete")) return;
  await guarded(btn, async () => {
    const t = tournaments.find(x => x.id === id);
    if (purge === "1") {
      if (!need("tPlayers")) return;
      const js = await getDocs(query(collection(db, "joins"), where("tournamentId", "==", id)));
      for (let i = 0; i < js.docs.length; i += 400) {
        const jb = writeBatch(db);
        js.docs.slice(i, i + 400).forEach(d => jb.delete(d.ref));
        await jb.commit();
      }
    }
    try { await deleteDoc(doc(db, "tournaments", id, "private", "room")); } catch {}
    const b = writeBatch(db);
    b.delete(doc(db, "tournaments", id));
    b.set(logRef(), logData("tournament", `Deleted tournament "${t ? t.name : id}"`));
    await b.commit();
    closeModal();
    toast("Deleted");
  });
}

/* ---- Room ID / Password ---- */
async function tRoom(id) {
  const t = tournaments.find(x => x.id === id);
  if (!t) return;
  let room = null;
  try { const s = await getDoc(doc(db, "tournaments", id, "private", "room")); room = s.exists() ? s.data() : null; }
  catch (e) { toast(errMsg(e)); return; }
  openModal(`
<h3>ROOM — ${esc(t.name)}</h3>
<p>অবস্থা: <b>${room && room.roomId ? "PUBLISHED" : "NOT PUBLISHED"}</b>। শুধু যারা Join করেছে তারাই দেখতে পারবে।</p>
<label for="rId">Room ID</label>
<input id="rId" maxlength="40" value="${esc(room ? room.roomId : "")}" autocomplete="off">
<label for="rPass">Room Password</label>
<input id="rPass" maxlength="40" value="${esc(room ? room.roomPassword : "")}" autocomplete="off">
<label class="check"><input type="checkbox" id="rNotify" checked> Join করা প্লেয়ারদের Inbox-এ Room ID পাঠান</label>
<p class="form-error" id="rErr" role="alert"></p>
<div class="modal-actions">
<button class="btn" data-action="closeModal">CANCEL</button>
<button class="btn solid" data-action="rSave" data-id="${esc(id)}">PUBLISH</button>
</div>
${room ? `<div class="actions"><button class="btn" data-action="rClear" data-id="${esc(id)}">UNPUBLISH (লুকান)</button></div>` : ""}`);
}

async function rSave(id, btn) {
  if (!need("tRoom")) return;
  const roomId = $("rId").value.trim();
  const roomPassword = $("rPass").value.trim();
  if (!roomId || !roomPassword) { $("rErr").textContent = "Room ID ও Password দুটোই দিন।"; return; }
  await guarded(btn, async () => {
    await setDoc(doc(db, "tournaments", id, "private", "room"), { roomId, roomPassword, updatedAt: serverTimestamp() });
    let sent = 0;
    if ($("rNotify") && $("rNotify").checked) {
      const t = tournaments.find(x => x.id === id) || {};
      const js = await getDocs(query(collection(db, "joins"), where("tournamentId", "==", id)));
      const uids = [...new Set(js.docs.map(d => d.data().uid).filter(Boolean))];
      for (let i = 0; i < uids.length; i += 400) {
        const b = writeBatch(db);
        uids.slice(i, i + 400).forEach(to => b.set(doc(collection(db, "notifications")), {
          to, title: `Room ID — ${String(t.name || "Match").slice(0, 60)}`, text: "Room ID ও Password নিচে দেওয়া হলো।",
          kind: "room", roomId, roomPassword, tournamentId: id, replyAllowed: false,
          by: me.uid, byName: myName, createdAt: serverTimestamp()
        }));
        await b.commit();
      }
      sent = uids.length;
    }
    closeModal();
    toast(sent ? `Room published ✓ (${sent} জনকে Inbox-এ পাঠানো হয়েছে)` : "Room published ✓");
  });
}

async function rClear(id, btn) {
  if (!need("tRoom")) return;
  await guarded(btn, async () => {
    await deleteDoc(doc(db, "tournaments", id, "private", "room"));
    closeModal();
    toast("Room unpublished");
  });
}

/* ---- Joined players + cancel/refund ---- */
async function tPlayers(id) {
  const t = tournaments.find(x => x.id === id);
  if (!t) return;
  let joins = [];
  try {
    const s = await getDocs(query(collection(db, "joins"), where("tournamentId", "==", id)));
    joins = s.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { toast(errMsg(e)); return; }
  joins.sort((a, b) => ms(a.createdAt) - ms(b.createdAt));
  await ensureUsers(joins.map(j => j.uid));
  const bcat = await getBadges();
  const bIcon = id => { const b = bcat.find(x => x.id === id); const u = b && safeHttps(b.icon); return u ? `<img src="${esc(u)}" alt="" referrerpolicy="no-referrer" style="width:20px;height:20px;object-fit:contain;vertical-align:middle;margin-right:5px">` : ""; };
  openModal(`
<h3>PLAYERS — ${esc(t.name)}</h3>
<p>Join: ${joins.length} / ${esc(t.slots)}</p>
${joins.length ? joins.map((j, i) => `<div class="card" style="margin-top:10px">
<div class="card-head"><strong>#${i + 1} ${j.badge ? bIcon(j.badge) : ""}${userName(j.uid)}</strong></div>
${j.teamName ? row("Team Name", esc(j.teamName)) : ""}
${row("IGN", `${j.badge ? bIcon(j.badge) : ""}${esc((j.ign || []).join(", "))}`)}
${row("Paid", esc(j.fee) + " Points")}
${row("Joined", esc(fmtDate(j.createdAt)))}
<div class="actions"><button class="btn" data-action="jCancel" data-id="${esc(j.id)}">CANCEL JOIN & REFUND</button></div>
</div>`).join("") : `<p class="empty">কেউ Join করেনি।</p>`}
<div class="modal-actions"><button class="btn solid" data-action="closeModal">CLOSE</button></div>`);
}

function jCancel(jid) {
  if (!need("tPlayers")) return;
  openModal(`<h3>CANCEL JOIN & REFUND</h3>
<p>এই প্লেয়ারের Join বাতিল হবে, Slot খালি হবে এবং Entry Points ব্যালেন্সে ফেরত যাবে। নিশ্চিত?</p>
<label class="check"><input type="checkbox" id="jShow"> প্লেয়ারকে দেখান (WALLET → ADJUSTMENTS-এ REFUND হিসেবে)</label>
<label for="jReason">কারণ (প্লেয়ারকে দেখালে সে এটাও দেখবে)</label>
<input id="jReason" maxlength="100" placeholder="যেমন: Tournament cancelled">
<div class="modal-actions">
<button class="btn" data-action="closeModal">NO</button>
<button class="btn solid" data-action="jCancelYes" data-id="${esc(jid)}">YES, REFUND</button>
</div>`);
}

async function jCancelYes(jid, btn) {
  if (!need("tPlayers")) return;
  const showPlayer = $("jShow").checked;
  const reason = $("jReason").value.trim() || "Tournament refund";
  await guarded(btn, async () => {
    let tid = null;
    await runTransaction(db, async tx => {
      const jref = doc(db, "joins", jid);
      const js = await tx.get(jref);
      if (!js.exists()) throw new Error("এই Join আগেই বাতিল হয়েছে।");
      const j = js.data();
      tid = j.tournamentId;
      const uref = doc(db, "users", j.uid);
      const tref = doc(db, "tournaments", j.tournamentId);
      const us = await tx.get(uref);
      const ts = await tx.get(tref);
      const fee = Number(j.fee || 0);
      const before = us.exists() ? Number(us.data().credits || 0) : 0;
      tx.delete(jref);
      if (us.exists()) tx.update(uref, { credits: before + fee });
      if (ts.exists()) tx.update(tref, { joinedCount: Math.max(0, Number(ts.data().joinedCount || 0) - 1) });
      tx.set(logRef(), logData("refund", `Cancelled join & refunded ${fee} pts (${plainName(j.uid)})`,
        { uid: j.uid, tournamentId: j.tournamentId, amount: fee }));
      if (showPlayer) {
        tx.set(doc(collection(db, "pointAdjustments")), {
          uid: j.uid, kind: "refund", delta: fee, before, after: before + fee, reason,
          by: me.uid, byName: myName, hiddenFromPlayer: false, createdAt: serverTimestamp()
        });
      }
      userCache.delete(j.uid);
    });
    usersLoaded = false;
    toast("Refunded ✓");
    if (tid) await tPlayers(tid);
  });
}

/* =====================================================================
   PLAYERS
   ===================================================================== */
document.querySelectorAll("#pFilters .seg-btn").forEach(b => {
  b.onclick = () => {
    pFilter = b.dataset.pf;
    document.querySelectorAll("#pFilters .seg-btn").forEach(x => x.classList.toggle("active", x === b));
    renderPlayers();
  };
});

async function loadUsers() {
  $("pList").innerHTML = `<p class="empty">Loading...</p>`;
  try {
    const s = await getDocs(query(collection(db, "users"), orderBy("createdAt", "desc"), limit(300)));
    users = s.docs.map(d => ({ uid: d.id, ...d.data() }));
    users.forEach(u => userCache.set(u.uid, u));
    usersLoaded = true;
    renderPlayers();
  } catch (e) {
    console.error(e);
    $("pList").innerHTML = `<p class="empty">${esc(errMsg(e))}</p>`;
  }
}

let pSel = new Set(), pVisible = [];
function pSelUpd() {
  const n = $("pSelN"); if (n) n.textContent = pSel.size;
  const a = $("pSelAll"); if (a) a.checked = pVisible.length > 0 && pVisible.every(x => pSel.has(x));
}
function pSelTog(el) { if (el.checked) pSel.add(el.dataset.id); else pSel.delete(el.dataset.id); pSelUpd(); }
function pSelAll(el) {
  pVisible.forEach(x => { if (el.checked) pSel.add(x); else pSel.delete(x); });
  document.querySelectorAll(".psel").forEach(c => { c.checked = el.checked; });
  pSelUpd();
}
async function pBulkBadge() {
  if (!need("pBadge")) return;
  if (!pSel.size) { toast("আগে প্লেয়ার বাছাই করুন।"); return; }
  const list = await getBadges();
  openModal(`<h3>BADGE — ${pSel.size} জন প্লেয়ার</h3>
<label for="pbAct">কী করবেন</label>
<select id="pbAct"><option value="add">UNLOCK করুন</option><option value="remove">LOCK করুন (আনলক সরান)</option></select>
${list.length ? `<label class="check" style="margin-top:12px"><input type="checkbox" id="pbAll"> সব Badge (${list.length}টা)</label>` : `<input type="checkbox" id="pbAll" hidden>`}
${list.map(b => `<label class="check"><input type="checkbox" class="pb-cb" data-id="${esc(b.id)}"> ${esc(b.name)}</label>`).join("")}
${qbForm("pb")}
<p class="form-error" id="pbErr" role="alert"></p>
<div class="modal-actions"><button class="btn" data-action="closeModal">CANCEL</button><button class="btn solid" data-action="pBulkYes">APPLY</button></div>`);
  $("pbAll").onchange = e => document.querySelectorAll(".pb-cb").forEach(c => { c.checked = e.target.checked; });
}
async function pBulkYes(btn) {
  if (!need("pBadge")) return;
  const all = $("pbAll").checked;
  const ids = all ? (await getBadges()).map(b => b.id) : [...document.querySelectorAll(".pb-cb:checked")].map(c => c.dataset.id);
  const add = $("pbAct").value === "add";
  const qb = qbRead("pb", "pbErr");
  if (qb === null) return;
  if (qb && !add) { $("pbErr").textContent = "নতুন Badge শুধু UNLOCK-এর সময় দেওয়া যায়।"; return; }
  if (!ids.length && !qb) { $("pbErr").textContent = "কমপক্ষে একটা Badge বাছাই করুন বা নিচে নতুন Badge দিন।"; return; }
  const uids = [...pSel];
  await guarded(btn, async () => {
    if (qb) ids.push(await qbCreate(qb));
    for (let i = 0; i < uids.length; i += 200) {
      const b = writeBatch(db);
      uids.slice(i, i + 200).forEach(uid => {
        const u = userCache.get(uid) || {};
        const upd = { unlocked: add ? arrayUnion(...ids) : arrayRemove(...ids) };
        if (!add && u.badge && ids.includes(u.badge)) upd.badge = "";
        b.update(doc(db, "users", uid), upd);
      });
      await b.commit();
    }
    await guardedLog(`${add ? "Unlocked" : "Locked"} ${ids.length} badge(s) for ${uids.length} player(s)`);
    uids.forEach(uid => {
      const u = userCache.get(uid); if (!u) return;
      const cur = Array.isArray(u.unlocked) ? u.unlocked : [];
      u.unlocked = add ? [...new Set([...cur, ...ids])] : cur.filter(x => !ids.includes(x));
      if (!add && ids.includes(u.badge)) u.badge = "";
    });
    pSel.clear(); renderPlayers(); closeModal();
    toast("Badge আপডেট হয়েছে ✓");
  });
}
async function guardedLog(text) { try { await setDoc(logRef(), logData("player", text)); } catch {} }
function renderPlayers() {
  const q = $("playerSearch").value.trim().toLowerCase();
  let base = users.filter(u => pFilter === "hidden" ? u.hidden === true
    : pFilter === "banned" ? (u.banned === true && u.hidden !== true)
      : u.hidden !== true);
  const list = q
    ? base.filter(u => [u.username, u.email, u.mobile].some(x => String(x || "").toLowerCase().includes(q)))
    : base;
  const pp = $("pPurgeBar");
  pp.hidden = !(pFilter === "hidden" && isOwner() && base.length);
  pp.innerHTML = pp.hidden ? "" : `<button class="btn" data-action="pPurgeAll">DELETE ALL HIDDEN (${base.length})</button>`;
  $("playerCount").textContent = `(${list.length}${users.length >= 300 ? "+" : ""})`;
  pVisible = list.map(u => u.uid);
  const bb = $("pBulkBar");
  bb.hidden = !can("pBadge") || !list.length;
  if (!bb.hidden) {
    bb.innerHTML = `<label class="check" style="margin:0"><input type="checkbox" id="pSelAll" data-action="pSelAll" ${list.length && list.every(u => pSel.has(u.uid)) ? "checked" : ""}> সবাইকে বাছাই (${list.length})</label>
<button class="btn" data-action="pBulkBadge" id="pBulkBtn">BADGE UNLOCK / LOCK (<span id="pSelN">${pSel.size}</span>)</button>`;
  }
  $("pList").innerHTML = list.length
    ? list.map(u => `<div class="card click" data-action="pOpen" data-id="${esc(u.uid)}">
<div class="card-head"><strong>${can("pBadge") ? `<input type="checkbox" class="psel" data-action="pSel" data-id="${esc(u.uid)}" ${pSel.has(u.uid) ? "checked" : ""} style="margin-right:8px">` : ""}${esc(u.username)}</strong><span>${u.banned === true ? `<span class="tag solid">BANNED</span> ` : ""}<span class="tag">${esc(u.credits || 0)} PTS</span></span></div>
${row("Email", esc(u.email))}
${row("Mobile", esc(u.mobile))}
</div>`).join("")
    : `<p class="empty">কোনো প্লেয়ার পাওয়া যায়নি।</p>`;
}
$("playerSearch").addEventListener("input", renderPlayers);

/* ---------- BADGES (সব প্লেয়ারের জন্য তালিকা settings/app.badges; প্লেয়ার-ভিত্তিক আনলক users/{uid}.unlocked) ---------- */
async function getBadges() {
  try { const s = await getDoc(doc(db, "settings", "app")); const l = s.exists() ? s.data().badges : []; return Array.isArray(l) ? l : []; }
  catch { return []; }
}
// Catalog-এ আগে না বানিয়েই সরাসরি Badge দেওয়ার ফর্ম (পেছনে নিজে থেকে Catalog-এ যোগ হয়)
const qbForm = p => `<div class="box"><b>অথবা নতুন Badge সরাসরি দিন</b>
<p class="hint">নাম + ছবির http/https লিংক দিলে Badge নিজে থেকে বানিয়ে সিলেক্ট করা প্লেয়ারদের আনলক করে দেবে।</p>
<input id="${p}QName" maxlength="24" placeholder="Badge নাম">
<input id="${p}QIcon" placeholder="https://.../badge.png">
<input id="${p}QTask" maxlength="140" placeholder="Locked থাকলে কী লেখা দেখাবে (ঐচ্ছিক)"></div>`;
function qbRead(p, errId) {
  const name = $(p + "QName").value.trim(), icon = $(p + "QIcon").value.trim(), task = $(p + "QTask").value.trim();
  if (!name && !icon && !task) return false;
  if (!name) { $(errId).textContent = "নতুন Badge-এর নাম দিন।"; return null; }
  if (!icon || !safeHttps(icon)) { $(errId).textContent = "ছবির লিংক https:// দিয়ে শুরু হতে হবে।"; return null; }
  return { name, icon, task };
}
async function qbCreate(q) {
  const cur = await getBadges();
  if (cur.length >= 60) throw new Error("Catalog-এ সর্বোচ্চ ৬০টা Badge।");
  const id = "b" + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36);
  await saveSettingsDoc("app", { badges: [...cur, { id, name: q.name, icon: q.icon, task: q.task }] }, { merge: true }, `Created badge "${q.name}"`, "Badge বানানো হয়েছে ✓");
  return id;
}
const bdRow = b => `<div class="box bd-item" data-id="${esc(b.id)}">
<label style="margin-top:0">Badge নাম</label>
<input class="bd-name" maxlength="24" value="${esc(b.name || "")}" placeholder="যেমন: Champion">
<label>Icon ছবির লিংক (https://...)</label>
<div style="display:flex;gap:8px;align-items:center"><input class="bd-icon" style="flex:1;min-width:0" value="${esc(b.icon || "")}" placeholder="https://.../badge.png"><img class="bd-prev" alt="" referrerpolicy="no-referrer" ${safeHttps(b.icon) ? `src="${esc(b.icon)}"` : "hidden"} style="width:44px;height:44px;object-fit:contain;border:1px solid var(--soft);border-radius:8px;background:var(--card)"></div>
<label>Locked থাকলে প্লেয়ার যা দেখবে (কী করলে পাবে)</label>
<input class="bd-task" maxlength="140" value="${esc(b.task || "")}" placeholder="যেমন: ৫টা ম্যাচ জিতুন">
<label>Unlock বাটনের লিংক (https://..., ফাঁকা = বাটন নেই)</label>
<input class="bd-link" value="${esc(b.link || "")}" placeholder="https://...">
<label>Unlock বাটনের লেখা (ফাঁকা = UNLOCK BADGE)</label>
<input class="bd-btn" maxlength="30" value="${esc(b.btn || "")}" placeholder="ACCEPT MISSION">
<div class="actions"><button type="button" class="btn" data-action="bdUp">▲</button><button type="button" class="btn" data-action="bdDown">▼</button><button type="button" class="btn" data-action="bdDel">DELETE</button></div>
</div>`;
document.addEventListener("input", e => {
  if (!e.target || !e.target.classList || !e.target.classList.contains("bd-icon")) return;
  const im = e.target.parentElement.querySelector(".bd-prev"), u = safeHttps(e.target.value.trim());
  if (u) { im.src = u; im.hidden = false; } else { im.hidden = true; im.removeAttribute("src"); }
});
function bdMove(el, dir) {
  const it = el.closest(".bd-item"); if (!it) return;
  if (dir < 0 && it.previousElementSibling) it.parentElement.insertBefore(it, it.previousElementSibling);
  if (dir > 0 && it.nextElementSibling) it.parentElement.insertBefore(it.nextElementSibling, it);
}
async function badgeCat() {
  if (!need("pBadge")) return;
  const list = await getBadges();
  openModal(`<h3>BADGES</h3>
<p class="hint">এখানে বানানো সব Badge প্লেয়ারদের BADGE'S পেজে দেখাবে (Locked 🔒)। কাউকে আনলক করতে প্লেয়ারের ডিটেইল খুলে টিক দিন।</p>
<div id="bdList">${list.map(bdRow).join("")}</div>
<div class="actions"><button type="button" class="btn" data-action="bdAdd">+ ADD BADGE</button></div>
<p class="form-error" id="bdErr" role="alert"></p>
<div class="modal-actions"><button class="btn" data-action="closeModal">CLOSE</button><button class="btn solid" data-action="bdSave">SAVE BADGES</button></div>`);
}
function bdAdd() { $("bdList").insertAdjacentHTML("beforeend", bdRow({ id: "b" + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36), name: "", icon: "", task: "" })); }
async function bdSave(btn) {
  if (!need("pBadge")) return;
  const err = $("bdErr"); err.textContent = "";
  const out = [];
  for (const it of document.querySelectorAll("#bdList .bd-item")) {
    const name = it.querySelector(".bd-name").value.trim();
    const icon = it.querySelector(".bd-icon").value.trim();
    const task = it.querySelector(".bd-task").value.trim();
    if (!name && !icon && !task) continue;
    if (!name) { err.textContent = "প্রতিটা Badge-এর নাম দিন।"; return; }
    if (icon && !safeHttps(icon)) { err.textContent = `${name}: Icon লিংক https:// দিয়ে শুরু হতে হবে।`; return; }
    const link = it.querySelector(".bd-link").value.trim(), btn2 = it.querySelector(".bd-btn").value.trim();
    if (link && !safeHttps(link)) { err.textContent = `${name}: Unlock লিংক https:// দিয়ে শুরু হতে হবে।`; return; }
    out.push({ id: it.dataset.id, name, icon, task, link, btn: btn2 });
  }
  if (out.length > 60) { err.textContent = "সর্বোচ্চ ৬০টা Badge।"; return; }
  await guarded(btn, async () => { await saveSettingsDoc("app", { badges: out }, { merge: true }, `Saved badges (${out.length})`, "Badges saved ✓"); closeModal(); });
}
async function pBadgeSave(uid, btn) {
  if (!need("pBadge")) return;
  const ids = [...document.querySelectorAll(".pbd-cb:checked")].map(c => c.dataset.id);
  await guarded(btn, async () => {
    const b = writeBatch(db);
    const cur = userCache.get(uid) || {};
    const upd = { unlocked: ids };
    if (cur.badge && !ids.includes(cur.badge)) upd.badge = "";
    b.update(doc(db, "users", uid), upd);
    b.set(logRef(), logData("player", `Set unlocked badges (${ids.length})`, { uid }));
    await b.commit();
    const u = userCache.get(uid) || {}; u.unlocked = ids; if (u.badge && !ids.includes(u.badge)) u.badge = ""; userCache.set(uid, u);
    toast("Badges saved ✓");
  });
}
async function pBadges(uid) {
  if (!need("pBadge")) return;
  const bdgs = await getBadges();
  let u = userCache.get(uid);
  if (!u) { try { const sn = await getDoc(doc(db, "users", uid)); u = sn.exists() ? sn.data() : {}; userCache.set(uid, u); } catch (e) { toast(errMsg(e)); return; } }
  const unl = Array.isArray(u.unlocked) ? u.unlocked : [];
  const th = b => { const i = safeHttps(b.icon); return i ? `<img src="${esc(i)}" alt="" referrerpolicy="no-referrer" style="width:28px;height:28px;object-fit:contain;vertical-align:middle;margin:0 6px">` : `<span style="display:inline-block;width:28px;margin:0 6px"></span>`; };
  openModal(`<h3>BADGES — ${esc(u.username || "")}</h3>
${bdgs.length ? `<p class="hint">টিক = আনলক। নিচে Equip বেছে প্লেয়ারের Profile-এ পরিয়ে দিতে পারেন।</p>
${bdgs.map(b => `<label class="check"><input type="checkbox" class="pbd-cb" data-id="${esc(b.id)}" ${unl.includes(b.id) ? "checked" : ""}>${th(b)}${esc(b.name)}${u.badge === b.id ? " ★ (equipped)" : ""}</label>`).join("")}
<div class="actions"><button class="btn solid" data-action="pBadgeSave" data-id="${esc(uid)}">SAVE UNLOCKED BADGES</button></div>
<label for="pEquip">Profile-এ পরানো Badge (Equip)</label>
<select id="pEquip"><option value="">— কিছু না —</option>${bdgs.filter(b => unl.includes(b.id)).map(b => `<option value="${esc(b.id)}" ${u.badge === b.id ? "selected" : ""}>${esc(b.name)}</option>`).join("")}</select>
<div class="actions"><button class="btn solid" data-action="pEquipSave" data-id="${esc(uid)}">SAVE EQUIPPED BADGE</button></div>` : `<p class="hint">Catalog-এ কোনো Badge নেই। নিচে সরাসরি একটা দিন।</p>`}
${qbForm("ps")}
<p class="form-error" id="psErr" role="alert"></p>
<div class="actions"><button class="btn solid" data-action="pQbGive" data-id="${esc(uid)}">CREATE &amp; UNLOCK</button></div>
<div class="modal-actions"><button class="btn" data-action="pOpen" data-id="${esc(uid)}">← PLAYER</button><button class="btn" data-action="closeModal">CLOSE</button></div>`);
}
async function pQbGive(uid, btn) {
  if (!need("pBadge")) return;
  const qb = qbRead("ps", "psErr");
  if (qb === null) return;
  if (!qb) { $("psErr").textContent = "নাম ও ছবির লিংক দিন।"; return; }
  await guarded(btn, async () => {
    const id = await qbCreate(qb);
    const b = writeBatch(db);
    b.update(doc(db, "users", uid), { unlocked: arrayUnion(id) });
    b.set(logRef(), logData("player", `Gave custom badge "${qb.name}"`, { uid }));
    await b.commit();
    const u = userCache.get(uid) || {}; u.unlocked = [...(Array.isArray(u.unlocked) ? u.unlocked : []), id]; userCache.set(uid, u);
    toast("Badge দেওয়া হয়েছে ✓");
    pBadges(uid);
  });
}
async function pEquipSave(uid, btn) {
  if (!need("pBadge")) return;
  const id = $("pEquip").value;
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.update(doc(db, "users", uid), { badge: id });
    b.set(logRef(), logData("player", id ? "Equipped badge for player" : "Removed equipped badge", { uid }));
    await b.commit();
    const u = userCache.get(uid) || {}; u.badge = id; userCache.set(uid, u);
    toast("Equipped badge saved ✓");
  });
}
async function pOpen(uid) {
  let u;
  try { const s = await getDoc(doc(db, "users", uid)); if (!s.exists()) throw new Error("প্লেয়ার পাওয়া যায়নি।"); u = s.data(); userCache.set(uid, u); }
  catch (e) { toast(errMsg(e)); return; }
  let locked = false;
  try { locked = (await getDoc(doc(db, "pendingLocks", uid))).exists(); } catch {}
  const banned = u.banned === true;
  const hidden = u.hidden === true;
  const bdgs = can("pBadge") ? await getBadges() : [];
  const unl = Array.isArray(u.unlocked) ? u.unlocked : [];
  openModal(`
<h3>${esc(u.username)} ${banned ? `<span class="tag solid">BANNED</span>` : ""}</h3>
${row("Email", esc(u.email))}
${row("Mobile", esc(u.mobile))}
${row("Balance", `<b>${esc(u.credits || 0)}</b> Points`)}
${row("Registered", esc(fmtDate(u.createdAt)))}
${row("Photo", typeof u.photo === "string" && u.photo.startsWith("data:image/") ? `<img class="lb-thumb" src="${esc(u.photo)}" alt="">` : `<span class="muted">none</span>`)}
${can("pPhoto") ? `<div class="actions"><button class="btn small-btn" data-action="pPhoto" data-id="${esc(uid)}">CHANGE PHOTO</button>${u.photo ? `<button class="btn small-btn" data-action="pPhotoDel" data-id="${esc(uid)}">REMOVE PHOTO</button>` : ""}</div><input type="file" id="pPhotoFile" accept="image/*" hidden>` : ""}
${u.referredBy ? row("Referred by", esc(plainName(u.referredBy))) : ""}
${banned && u.banReason ? row("Ban Reason", esc(u.banReason)) : ""}
${row("UID", `<span class="muted">${esc(uid)}</span>`)}
${can("pBan") || can("pRemove") ? `<div class="actions">
${!can("pBan") ? "" : banned
    ? `<button class="btn" data-action="pUnbanAsk" data-id="${esc(uid)}">UNBAN</button>`
    : `<button class="btn" data-action="pBanAsk" data-id="${esc(uid)}">BAN</button>`}
${!can("pRemove") ? "" : hidden
    ? `<button class="btn" data-action="pRestoreAsk" data-id="${esc(uid)}">RESTORE PLAYER</button>`
    : `<button class="btn" data-action="pRemoveAsk" data-id="${esc(uid)}">REMOVE PLAYER</button>`}
</div>` : ""}
<div class="actions"><button class="btn" data-action="pTx" data-id="${esc(uid)}">TRANSACTIONS</button></div>
${hidden && isOwner() ? `<div class="actions"><button class="btn" data-action="pPurgeAsk" data-id="${esc(uid)}">DELETE FOREVER</button></div>` : ""}
${can("pBadge") ? `<div class="actions"><button class="btn" data-action="pBadges" data-id="${esc(uid)}">BADGES</button></div>` : ""}
${can("balance") ? `<h3 style="margin-top:16px">ADJUST POINTS</h3>
<div class="two">
<div><label for="adjDir">Action</label><select id="adjDir"><option value="add">ADD (+)</option><option value="deduct">DEDUCT (−)</option></select></div>
<div><label for="adjAmt">Points</label><input id="adjAmt" type="number" min="1" max="100000" placeholder="0"></div>
</div>
<label for="adjReason">Reason (বাধ্যতামূলক)</label>
<input id="adjReason" maxlength="100" placeholder="যেমন: ভুল Join-এর রিফান্ড">
<label class="check"><input type="checkbox" id="adjShow"> প্লেয়ারকে দেখান (WALLET → ADJUSTMENTS)</label>
<p class="hint">টিক দিলে ওপরের কারণটা প্লেয়ারও দেখবে। বন্ধ থাকলে শুধু আপনার Logs-এ থাকবে।</p>
<p class="form-error" id="adjErr" role="alert"></p>
<div class="actions"><button class="btn solid" data-action="pAdjust" data-id="${esc(uid)}">APPLY</button></div>
<div class="actions"><button class="btn" data-action="pAdjList" data-id="${esc(uid)}">ADJUSTMENT HISTORY</button></div>` : ""}
${locked && (can("reqAddOk") || can("reqAddNo") || can("reqWdOk") || can("reqWdNo") || can("pBan") || can("pRemove")) ? `<p class="hint" style="margin-top:14px">এই প্লেয়ারের একটা Pending লক আছে (নতুন রিকোয়েস্ট পাঠাতে পারছে না)। রিকোয়েস্ট আগেই সিদ্ধান্ত হয়ে গেলে লক সরান।</p>
<div class="actions"><button class="btn" data-action="pUnlock" data-id="${esc(uid)}">CLEAR PENDING LOCK</button></div>` : ""}
<div class="modal-actions"><button class="btn" data-action="closeModal">CLOSE</button></div>`);
}

async function pAdjust(uid, btn) {
  if (!need("balance")) return;
  const dir = $("adjDir").value;
  const amt = Number($("adjAmt").value);
  const reason = $("adjReason").value.trim();
  const showPlayer = $("adjShow").checked;
  const err = $("adjErr");
  err.textContent = "";
  if (!Number.isInteger(amt) || amt <= 0 || amt > 100000) { err.textContent = "সঠিক Points দিন (পূর্ণ সংখ্যা)।"; return; }
  if (reason.length < 3) { err.textContent = "কারণ লিখুন।"; return; }
  await guarded(btn, async () => {
    await runTransaction(db, async tx => {
      const ref = doc(db, "users", uid);
      const s = await tx.get(ref);
      if (!s.exists()) throw new Error("প্লেয়ার পাওয়া যায়নি।");
      const cur = Number(s.data().credits || 0);
      const next = dir === "add" ? cur + amt : cur - amt;
      if (next < 0) throw new Error("ব্যালেন্স ০-এর নিচে যাবে, তাই করা গেল না।");
      tx.update(ref, { credits: next });
      tx.set(logRef(), logData("adjust", `${dir === "add" ? "Added" : "Deducted"} ${amt} pts (${plainName(uid)}): ${reason}`,
        { uid, before: cur, after: next, delta: next - cur, reason }));
      if (showPlayer) {
        tx.set(doc(collection(db, "pointAdjustments")), {
          uid, kind: "adjust", delta: next - cur, before: cur, after: next, reason,
          by: me.uid, byName: myName, hiddenFromPlayer: false, createdAt: serverTimestamp()
        });
      }
    });
    userCache.delete(uid);
    usersLoaded = false;
    toast("Balance updated ✓");
    await pOpen(uid);
    if (currentView === "players") loadUsers();
  });
}

async function pUnlock(uid, btn) {
  await guarded(btn, async () => {
    await deleteDoc(doc(db, "pendingLocks", uid));
    toast("Lock cleared ✓");
    await pOpen(uid);
  });
}

/* ---- Ban / Unban ---- */
function pBanAsk(uid) {
  if (!need("pBan")) return;
  tickModal("BAN PLAYER",
    `<p>${userName(uid)}</p>
<p>ব্যান হলে প্লেয়ার অ্যাপে ঢুকতে পারবে না, লগইন করলেই Ban Notice দেখবে। Join, Add Point, Withdraw ও Room ID দেখাও বন্ধ থাকবে। ব্যালেন্স ও রেকর্ড আগের মতোই থাকবে।</p>
<label for="banReason">Ban-এর কারণ (প্লেয়ার দেখবে)</label>
<textarea id="banReason" maxlength="200" placeholder="যেমন: Cheating / Hack ব্যবহার"></textarea>`,
    "pBanYes", { id: uid });
}
async function pBanYes(uid, btn) {
  if (!need("pBan")) return;
  const reason = ($("banReason").value || "").trim();
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.update(doc(db, "users", uid), { banned: true, banReason: reason, bannedAt: serverTimestamp() });
    b.set(logRef(), logData("ban", `Banned ${plainName(uid)}${reason ? ": " + reason : ""}`, { uid }));
    await b.commit();
    userCache.delete(uid); usersLoaded = false;
    toast("Banned ✓");
    await pOpen(uid);
    if (currentView === "players") loadUsers();
  });
}
function pUnbanAsk(uid) {
  if (!need("pBan")) return;
  tickModal("UNBAN PLAYER", `<p>${userName(uid)}</p><p>Ban তুলে নেওয়া হবে। প্লেয়ার আবার অ্যাপ ব্যবহার করতে পারবে।</p>`, "pUnbanYes", { id: uid });
}
async function pUnbanYes(uid, btn) {
  if (!need("pBan")) return;
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.update(doc(db, "users", uid), { banned: false, banReason: "" });
    b.set(logRef(), logData("unban", `Unbanned ${plainName(uid)}`, { uid }));
    await b.commit();
    userCache.delete(uid); usersLoaded = false;
    toast("Unbanned ✓");
    await pOpen(uid);
    if (currentView === "players") loadUsers();
  });
}

/* ---- REMOVE PLAYER (তালিকা থেকে লুকানো + Username মুক্ত) ---- */
function pRemoveAsk(uid) {
  if (!need("pRemove")) return;
  tickModal("REMOVE PLAYER",
    `<p>${userName(uid)}</p>
<p>প্লেয়ার PLAYERS তালিকা থেকে লুকাবে (HIDDEN ফিল্টারে দেখা যাবে) এবং তার Username মুক্ত হবে, অর্থাৎ নতুন Account একই নাম নিতে পারবে। Firebase-এ রেকর্ড, ব্যালেন্স ও ইতিহাস থেকে যাবে।</p>
<p class="hint">আগে Firebase Console → Authentication থেকে তার লগইন মুছে নিন, নইলে সে এখনো লগইন করতে পারবে। আটকাতে চাইলে BAN ব্যবহার করুন।</p>`,
    "pRemoveYes", { id: uid });
}
async function pRemoveYes(uid, btn) {
  if (!need("pRemove")) return;
  await guarded(btn, async () => {
    const s = await getDoc(doc(db, "users", uid));
    if (!s.exists()) throw new Error("প্লেয়ার পাওয়া যায়নি।");
    const lower = String(s.data().usernameLower || String(s.data().username || "").toLowerCase());
    const b = writeBatch(db);
    b.update(doc(db, "users", uid), { hidden: true, hiddenAt: serverTimestamp() });
    if (lower) {
      const un = await getDoc(doc(db, "usernames", lower));
      if (un.exists() && un.data().uid === uid) b.delete(doc(db, "usernames", lower));
    }
    b.set(logRef(), logData("remove", `Removed player ${s.data().username} (username released)`, { uid }));
    await b.commit();
    userCache.delete(uid); usersLoaded = false;
    toast("Player removed ✓");
    closeModal();
    if (currentView === "players") loadUsers();
  });
}
function pRestoreAsk(uid) {
  if (!need("pRemove")) return;
  tickModal("RESTORE PLAYER", `<p>${userName(uid)}</p><p>প্লেয়ার আবার তালিকায় ফিরবে। তার Username অন্য কেউ না নিয়ে থাকলে সেটা আবার তার নামে বসবে।</p>`, "pRestoreYes", { id: uid });
}
async function pRestoreYes(uid, btn) {
  if (!need("pRemove")) return;
  await guarded(btn, async () => {
    const s = await getDoc(doc(db, "users", uid));
    if (!s.exists()) throw new Error("প্লেয়ার পাওয়া যায়নি।");
    const lower = String(s.data().usernameLower || String(s.data().username || "").toLowerCase());
    const b = writeBatch(db);
    b.update(doc(db, "users", uid), { hidden: false });
    let note = "";
    if (lower) {
      const un = await getDoc(doc(db, "usernames", lower));
      if (!un.exists()) b.set(doc(db, "usernames", lower), { uid });
      else if (un.data().uid !== uid) note = " (Username অন্য কেউ নিয়েছে)";
    }
    b.set(logRef(), logData("restore", `Restored player ${s.data().username}${note}`, { uid }));
    await b.commit();
    userCache.delete(uid); usersLoaded = false;
    toast("Player restored ✓" + note);
    closeModal();
    if (currentView === "players") loadUsers();
  });
}

/* ---- প্লেয়ারের Transaction তালিকা (প্লেয়ারের কাছ থেকে লুকানোর জন্য) ---- */
let playerTx = [];
/* ---------- স্থায়ীভাবে মোছা (শুধু Owner; শুধু HIDDEN প্লেয়ার/রিকোয়েস্ট) ---------- */
async function commitOps(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const b = writeBatch(db);
    ops.slice(i, i + 400).forEach(f => f(b));
    await b.commit();
  }
}
// রিকোয়েস্ট মুছলে তার Approve হওয়া Transaction ID-ও মুক্ত হয় (ডেমো ID আটকে না থাকে)
async function reqDeleteOps(r) {
  const ops = [b => b.delete(doc(db, "walletRequests", r.id))];
  if (r.type !== "withdraw" && r.status === "approved" && r.transactionId) {
    const ref = doc(db, "usedTransactions", String(r.transactionId).toLowerCase());
    try { const u = await getDoc(ref); if (u.exists() && u.data().requestId === r.id) ops.push(b => b.delete(ref)); } catch {}
  }
  return ops;
}
function reqPurgeAsk(id) {
  if (!isOwner()) { toast("শুধু Owner মুছতে পারে।"); return; }
  tickModal("DELETE FOREVER",
    `<p class="danger-note">এই রিকোয়েস্ট Firebase থেকে স্থায়ীভাবে মুছে যাবে। আর ফেরানো যাবে না।</p>`,
    "reqPurgeYes", { id });
}
async function reqPurgeYes(id, btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    const r = requests.find(x => x.id === id);
    if (!r || r.hiddenByAdmin !== true) throw new Error("শুধু HIDDEN রিকোয়েস্ট মোছা যায়।");
    const ops = await reqDeleteOps(r);
    ops.push(b => b.set(logRef(), logData("purge", "Permanently deleted 1 hidden request", { requestId: id })));
    await commitOps(ops);
    closeModal(); toast("Deleted ✓");
  });
}
function reqPurgeAll() {
  if (!isOwner()) { toast("শুধু Owner মুছতে পারে।"); return; }
  const n = requests.filter(r => (reqType === "add") === (r.type !== "withdraw") && r.hiddenByAdmin === true).length;
  tickModal("DELETE ALL HIDDEN",
    `<p class="danger-note">এই ${reqType === "add" ? "ADD POINT" : "WITHDRAW"} অংশের HIDDEN ${n}টা রিকোয়েস্ট স্থায়ীভাবে মুছে যাবে। আর ফেরানো যাবে না।</p>`,
    "reqPurgeAllYes", {});
}
async function reqPurgeAllYes(btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    const list = requests.filter(r => (reqType === "add") === (r.type !== "withdraw") && r.hiddenByAdmin === true);
    let ops = [];
    for (const r of list) ops = ops.concat(await reqDeleteOps(r));
    ops.push(b => b.set(logRef(), logData("purge", `Permanently deleted ${list.length} hidden requests`)));
    await commitOps(ops);
    closeModal(); toast(`${list.length}টা মুছে গেছে ✓`);
  });
}

// প্লেয়ারের সব রেকর্ড (রিকোয়েস্ট, Join, Adjustment, লক, Username) ও শেষে প্লেয়ার নিজে
async function playerPurgeOps(uid) {
  const ops = [];
  const s = await getDoc(doc(db, "users", uid));
  if (!s.exists()) return ops;
  const u = s.data();
  if (u.hidden !== true) throw new Error("শুধু HIDDEN প্লেয়ার মোছা যায়।");
  const reqs = await getDocs(query(collection(db, "walletRequests"), where("uid", "==", uid)));
  for (const d of reqs.docs) ops.push(...await reqDeleteOps({ id: d.id, ...d.data() }));
  const joins = await getDocs(query(collection(db, "joins"), where("uid", "==", uid)));
  joins.docs.forEach(d => {
    ops.push(b => b.delete(d.ref));
    const tid = d.data().tournamentId;
    if (tournaments.some(t => t.id === tid)) ops.push(b => b.update(doc(db, "tournaments", tid), { joinedCount: increment(-1) }));
  });
  const adj = await getDocs(query(collection(db, "pointAdjustments"), where("uid", "==", uid)));
  adj.docs.forEach(d => ops.push(b => b.delete(d.ref)));
  ops.push(b => b.delete(doc(db, "pendingLocks", uid)));
  const lower = String(u.usernameLower || String(u.username || "").toLowerCase());
  if (lower) {
    const un = await getDoc(doc(db, "usernames", lower));
    if (un.exists() && un.data().uid === uid) ops.push(b => b.delete(doc(db, "usernames", lower)));
  }
  ops.push(b => b.delete(doc(db, "users", uid)));   // সবশেষে
  return ops;
}
const PURGE_NOTE = `<p class="danger-note">প্লেয়ার, তার সব রিকোয়েস্ট, Join, Adjustment ও Username Firebase থেকে স্থায়ীভাবে মুছে যাবে। আর ফেরানো যাবে না।</p>
<p class="hint">আগে Firebase Console → Authentication থেকে তার লগইন মুছে নিন (না মুছলে ওই ইমেইল দিয়ে নতুন Account খোলা যাবে না)।</p>`;
function pPurgeAsk(uid) {
  if (!isOwner()) { toast("শুধু Owner মুছতে পারে।"); return; }
  tickModal("DELETE FOREVER", `<p>${userName(uid)}</p>${PURGE_NOTE}`, "pPurgeYes", { id: uid });
}
async function pPurgeYes(uid, btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    const name = plainName(uid);
    const ops = await playerPurgeOps(uid);
    ops.push(b => b.set(logRef(), logData("purge", `Permanently deleted player ${name}`)));
    await commitOps(ops);
    userCache.delete(uid); users = users.filter(u => u.uid !== uid);
    closeModal(); renderPlayers(); toast("Player deleted ✓");
  });
}
function pPurgeAll() {
  if (!isOwner()) { toast("শুধু Owner মুছতে পারে।"); return; }
  const n = users.filter(u => u.hidden === true).length;
  tickModal("DELETE ALL HIDDEN", `<p>HIDDEN ${n} জন প্লেয়ার।</p>${PURGE_NOTE}`, "pPurgeAllYes", {});
}
async function pPurgeAllYes(btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    const hid = users.filter(u => u.hidden === true);
    let done = 0;
    for (const u of hid) {
      const ops = await playerPurgeOps(u.uid);
      await commitOps(ops);
      done++;
    }
    await commitOps([b => b.set(logRef(), logData("purge", `Permanently deleted ${done} hidden players`))]);
    users = users.filter(u => u.hidden !== true);
    closeModal(); renderPlayers(); toast(`${done} জন মুছে গেছে ✓`);
  });
}

async function pTx(uid) {
  let list = [];
  try {
    const s = await getDocs(query(collection(db, "walletRequests"), where("uid", "==", uid)));
    list = s.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { toast(errMsg(e)); return; }
  list.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  playerTx = list;
  await ensureUsers([uid]);
  const canReq = can("reqHide");
  openModal(`
<h3>TRANSACTIONS — ${esc(plainName(uid))}</h3>
<p class="hint">HIDE FROM PLAYER দিলে রিকোয়েস্ট শুধু প্লেয়ারের History থেকে উধাও হয়, রেকর্ড থেকে যায়। Pending লুকানো যায় না।</p>
${list.length ? list.map(r => `<div class="card" style="margin-top:10px">
<div class="card-head"><strong>${r.type === "withdraw" ? "WITHDRAW" : "ADD POINT"} · ${esc(r.amount)} pts</strong><span class="tag">${esc(String(r.status || "pending").toUpperCase())}</span></div>
${row("Method", `<b class="pm-${esc(r.method)}">${esc(r.method)}</b>`)}
${r.type === "withdraw" ? row("Mobile", esc(r.mobile)) : row("Transaction ID", esc(r.transactionId))}
${row("Sent", esc(fmtDate(r.createdAt)))}
${r.hiddenFromPlayer === true ? `<p class="hint">★ প্লেয়ারের কাছ থেকে লুকানো</p>` : ""}
${canReq && r.status !== "pending" ? `<div class="actions">${r.hiddenFromPlayer === true
    ? `<button class="btn" data-action="reqPlayerAsk" data-id="${esc(r.id)}" data-hide="0">SHOW TO PLAYER</button>`
    : `<button class="btn" data-action="reqPlayerAsk" data-id="${esc(r.id)}" data-hide="1">HIDE FROM PLAYER</button>`}</div>` : ""}
</div>`).join("") : `<p class="empty">কোনো রিকোয়েস্ট নেই।</p>`}
<div class="modal-actions"><button class="btn" data-action="pOpen" data-id="${esc(uid)}">BACK</button></div>`);
}

/* ---- Adjust History (প্লেয়ারকে দেখানো সমন্বয় লুকানো/দেখানো; Admin থেকে HIDE; স্থায়ীভাবে মোছা) ---- */
let adjShowHid = false;
async function pAdjList(uid) {
  let list = [];
  try {
    const s = await getDocs(query(collection(db, "pointAdjustments"), where("uid", "==", uid)));
    list = s.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { toast(errMsg(e)); return; }
  list.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  const hidN = list.filter(a => a.hiddenByAdmin === true).length;
  const shown = list.filter(a => adjShowHid || a.hiddenByAdmin !== true);
  const canH = can("reqHide") || can("balance");
  openModal(`
<h3>ADJUSTMENT HISTORY — ${esc(plainName(uid))}</h3>
<p class="hint">শুধু যেগুলো "প্লেয়ারকে দেখান" টিক দিয়ে করা হয়েছিল সেগুলো এখানে থাকে। "HIDE FROM ADMIN" শুধু আপনাদের Admin তালিকা থেকে সরায় (প্লেয়ার আগের মতোই দেখে)।</p>
${hidN ? `<div class="actions"><button class="btn" data-action="adjToggleHid" data-uid="${esc(uid)}">${adjShowHid ? "HIDE THE HIDDEN" : `SHOW HIDDEN (${hidN})`}</button></div>` : ""}
${shown.length ? shown.map(a => `<div class="card" style="margin-top:10px">
<div class="card-head"><strong>${a.kind === "refund" ? "REFUND" : "ADJUSTMENT"} · ${Number(a.delta) >= 0 ? "+" : "−"}${Math.abs(Number(a.delta || 0))} pts</strong></div>
${row("Reason", esc(a.reason))}
${row("By", esc(a.byName || ""))}
${row("Date", esc(fmtDate(a.createdAt)))}
${a.hiddenFromPlayer === true ? `<p class="hint">★ প্লেয়ারের কাছ থেকে লুকানো</p>` : ""}
${a.hiddenByAdmin === true ? `<p class="hint">★ Admin তালিকা থেকে লুকানো</p>` : ""}
<div class="actions">
${canH ? `<button class="btn" data-action="adjFlag" data-id="${esc(a.id)}" data-uid="${esc(uid)}" data-hide="${a.hiddenFromPlayer === true ? "0" : "1"}">${a.hiddenFromPlayer === true ? "SHOW TO PLAYER" : "HIDE FROM PLAYER"}</button>
<button class="btn" data-action="adjAdminHide" data-id="${esc(a.id)}" data-uid="${esc(uid)}" data-hide="${a.hiddenByAdmin === true ? "0" : "1"}">${a.hiddenByAdmin === true ? "SHOW TO ADMIN" : "HIDE FROM ADMIN"}</button>` : ""}
${isOwner() ? `<button class="btn" data-action="adjDelAsk" data-id="${esc(a.id)}" data-uid="${esc(uid)}">DELETE FOREVER</button>` : ""}
</div>
</div>`).join("") : `<p class="empty">কিছু নেই।</p>`}
<div class="modal-actions"><button class="btn" data-action="pOpen" data-id="${esc(uid)}">BACK</button></div>`);
}
function adjToggleHid(uid) { adjShowHid = !adjShowHid; return pAdjList(uid); }
async function adjAdminHide(id, uid, hide, btn) {
  if (!(can("reqHide") || can("balance"))) { toast("অনুমতি নেই।"); return; }
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.update(doc(db, "pointAdjustments", id), { hiddenByAdmin: hide === "1" });
    b.set(logRef(), logData("adjust-flag", hide === "1" ? "Hid adjustment from Admin list" : "Showed adjustment in Admin list", { uid }));
    await b.commit();
    await pAdjList(uid);
  });
}
function adjDelAsk(id, uid) {
  if (!isOwner()) return;
  tickModal("DELETE FOREVER", `<p class="danger-note">এই Adjustment রেকর্ড Firebase থেকে স্থায়ীভাবে মুছে যাবে এবং প্লেয়ারের WALLET → ADJUSTMENTS থেকেও চলে যাবে। ব্যালেন্সে কোনো পরিবর্তন হবে না। ফেরানো যাবে না।</p>`, "adjDelYes", { id, uid });
}
async function adjDelYes(id, uid, btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.delete(doc(db, "pointAdjustments", id));
    b.set(logRef(), logData("adjust-flag", "Deleted an adjustment record forever", { uid }));
    await b.commit();
    toast("Deleted ✓");
    await pAdjList(uid);
  });
}
async function adjFlag(id, uid, hide, btn) {
  if (!(can("reqHide") || can("balance"))) { toast("অনুমতি নেই।"); return; }
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.update(doc(db, "pointAdjustments", id), { hiddenFromPlayer: hide === "1" });
    b.set(logRef(), logData("adjust-flag", hide === "1" ? "Hid adjustment from player" : "Showed adjustment to player", { uid }));
    await b.commit();
    await pAdjList(uid);
  });
}

/* =====================================================================
   SETTINGS
   ===================================================================== */
const gmRow = (m) => `<div class="box gm-item" data-key="${esc(m.key || "")}">
<label style="margin-top:0">Game Mode নাম</label>
<input class="gm-name" maxlength="24" value="${esc(m.name)}" placeholder="যেমন: BATTLE ROYALE">
<div class="thumb-row" style="margin-top:6px">
<div><label>থাম্বনেইল ছবির https লিংক</label><input class="gm-img" value="${esc(m.image)}" placeholder="https://..."></div>
<div class="thumb">${safeHttps(m.image) ? `<img src="${esc(safeHttps(m.image))}" referrerpolicy="no-referrer" alt="">` : "none"}</div>
</div>
<label class="check"><input type="checkbox" class="gm-color" ${m.color ? "checked" : ""}> Colour ছবি (বন্ধ থাকলে সাদা-কালো)</label>
<label class="check"><input type="checkbox" class="gm-on" ${m.enabled === false ? "" : "checked"}> অ্যাপে দেখাবে (Show)</label>
<div class="actions"><button type="button" class="btn mv" data-action="gmUp" aria-label="Up">▲</button><button type="button" class="btn mv" data-action="gmDown" aria-label="Down">▼</button><button type="button" class="btn" data-action="gmDel">DELETE</button></div>
</div>`;

const cmRow = (c) => `<div class="box cm-item" data-type="${esc(c.type || "custom")}">
<label style="margin-top:0">নাম</label>
<input class="cm-name" maxlength="24" value="${esc(c.name)}" placeholder="যেমন: Facebook">
<label>লিংক (https://...)</label>
<input class="cm-url" value="${esc(c.url)}" placeholder="https://...">
<label>ছবির লিংক (https://... ঐচ্ছিক — দিলে Player App-এ শুধু ছবি দেখাবে, ছবিতে চাপলে উপরের লিংকে যাবে)</label>
<input class="cm-img" value="${esc(c.img || "")}" placeholder="https://.../image.png">
<div class="two"><div><label>ছবির Width (px)</label><input class="cm-w" type="number" min="0" max="600" value="${esc(c.w || "")}" placeholder="যেমন 300"></div>
<div><label>ছবির Height (px)</label><input class="cm-h" type="number" min="0" max="600" value="${esc(c.h || "")}" placeholder="যেমন 120"></div></div>
<label class="check"><input type="checkbox" class="cm-on" ${c.enabled === false ? "" : "checked"}> অ্যাপে দেখাবে (Enable)</label>
${c.type === "custom" ? `<div class="actions"><button type="button" class="btn" data-action="cmDel">DELETE</button></div>` : ""}
</div>`;

async function loadSettings() {
  $("settingsBox").innerHTML = `<p class="muted">Loading...</p>`;
  let pub = {}, a = {};
  try {
    const [x, y] = await Promise.all([getDoc(doc(db, "settings", "public")), getDoc(doc(db, "settings", "app"))]);
    pub = x.exists() ? x.data() : {};
    a = y.exists() ? y.data() : {};
  } catch (e) { $("settingsBox").innerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; return; }

  const pm = a.paymentMethods || {};
  const modes = modesList();
  const links = Array.isArray(a.communityLinks) && a.communityLinks.length ? a.communityLinks : COMMUNITY_DEFAULT;
  const popup = a.popup || {};
  const uiApp = (a.uiText && typeof a.uiText === "object") ? a.uiText : {};
  const uiPub = (pub.uiTextPublic && typeof pub.uiTextPublic === "object") ? pub.uiTextPublic : {};
  const S = SET_PERMS.some(k => can(k));

  let html = "";
  if (S) html += `
<div class="panel">
<h2>PUBLIC LINKS</h2>
<p class="muted">লগইনের আগেও দেখা যায়। নম্বর বা গোপন কিছু এখানে রাখবেন না।</p>
<label for="sSupport">Admin Support URL</label>
<input id="sSupport" value="${esc(pub.supportUrl)}" placeholder="https://...">
<label class="check"><input type="checkbox" id="sLoginTutOn" ${pub.loginTutBtnOn === false ? "" : "checked"}> Login পেজে "LOGIN TUTORIAL" বাটন চালু</label>
<label class="check"><input type="checkbox" id="sRegTutOn" ${pub.registerTutBtnOn === false ? "" : "checked"}> Register পেজে "REGISTER TUTORIAL" বাটন চালু</label>
<label for="sLoginVid">Login Tutorial Video URL</label>
<input id="sLoginVid" value="${esc(pub.loginTutorialVideoUrl)}" placeholder="https://...">
<label for="sRegVid">Register Tutorial Video URL</label>
<input id="sRegVid" value="${esc(pub.registerTutorialVideoUrl)}" placeholder="https://...">
<label for="sTutVid">Tutorial Video URL (লগইনের পরের Tutorial পেজ)</label>
<input id="sTutVid" value="${esc(pub.tutorialVideoUrl)}" placeholder="https://...">
<label for="sPrivacy">Privacy Policy URL</label>
<input id="sPrivacy" value="${esc(pub.privacyUrl)}" placeholder="https://...">
<label for="sTerms">Terms &amp; Conditions URL</label>
<input id="sTerms" value="${esc(pub.termsUrl)}" placeholder="https://...">
<p class="form-error" id="sPubErr" role="alert"></p>
<button class="btn solid wide" data-action="sSavePublic">SAVE PUBLIC LINKS</button>
</div>

<div class="panel">
<h2>TUTORIAL VIDEOS</h2>
<p class="muted">Player App → Home → TUTORIAL পেজে ওপরে বাটন হয়ে দেখাবে (যেমন "Add Points Tutorial")। বাটনে চাপলে নিচে ওই ভিডিওর Title ও Player দেখাবে। কোনো ভিডিও না দিলে আগের একটা ভিডিও (Tutorial Video URL) দেখাবে। YouTube / Facebook / Vimeo / .mp4 লিংক চলে।</p>
<div id="tvList">${(Array.isArray(a.tutVideos) ? a.tutVideos : []).map(tvRow).join("")}</div>
<div class="actions"><button type="button" class="btn" data-action="tvAdd">+ ADD VIDEO</button></div>
<p class="form-error" id="sTvErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveTv">SAVE TUTORIAL VIDEOS</button>
</div>

<div class="panel">
<h2>BADGE DISPLAY</h2>
<p class="muted">Player App-এর BADGES পেজে ব্যাজ কেমন দেখাবে।</p>
<label class="check"><input type="checkbox" id="sBdBW" ${a.badgeBW === false ? "" : "checked"}> Locked ব্যাজ সাদা-কালো (B&amp;W) দেখাবে</label>
<label for="sBdSize">ব্যাজের সাইজ</label>
<select id="sBdSize"><option value="same" ${a.badgeSize === "auto" ? "" : "selected"}>Same: সব ব্যাজ একই সাইজ</option><option value="auto" ${a.badgeSize === "auto" ? "selected" : ""}>Auto: ছবির নিজের সাইজ অনুযায়ী</option></select>
<p class="form-error" id="sBdErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveBd">SAVE BADGE DISPLAY</button>
</div>

<div class="panel">
<h2>REFER &amp; EARN</h2>
<p class="muted">ON করলে Player App-এর Profile-এ Share বাটন ও Register-এ Referral Code ঘর আসবে। বোনাস আপনি হাতে (ADJUST POINTS) দেবেন।</p>
<label class="check"><input type="checkbox" id="sReferOn" ${pub.referOn === true ? "checked" : ""}> Refer &amp; Earn চালু (ON)</label>
<label for="sReferText">Share বাটনের নিচের লেখা (ফাঁকা = "Share app to Earn")</label>
<input id="sReferText" maxlength="60" value="${esc(pub.referText)}" placeholder="Share app to Earn">
<label for="sReferUrl">App Download URL (ফাঁকা = DOWNLOAD বাটন লুকানো)</label>
<input id="sReferUrl" value="${esc(pub.referUrl)}" placeholder="https://...">
<p class="form-error" id="sReferErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveRefer">SAVE REFER &amp; EARN</button>
</div>

<div class="panel">
<h2>MAINTENANCE MODE</h2>
<p class="muted">চালু করলে প্লেয়াররা লগইন করতে পারবে, কিন্তু Home পেজে শুধু মেসেজ দেখবে। নতুন Join, Add Point ও Withdraw Rules দিয়েও বন্ধ হবে। Admin Panel চলবে।</p>
<label class="check"><input type="checkbox" id="sMaint" ${pub.maintenance === true ? "checked" : ""}> Maintenance চালু (ON)</label>
<label for="sMaintText">মেসেজ (ঐচ্ছিক; ফাঁকা থাকলে ডিফল্ট লেখা)</label>
<textarea id="sMaintText" maxlength="300">${esc(pub.maintenanceText)}</textarea>
<p class="form-error" id="sMaintErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveMaint">SAVE MAINTENANCE</button>
</div>

<div class="panel">
<h2>APP VERSION / FORCE UPDATE</h2>
<p class="muted">অ্যাপের ভার্সন কোডে <b>1.0.0</b> ধরা আছে (www/js/app.js-এর APP_VERSION)। সুইচ চালু থাকলে এর চেয়ে পুরোনো ভার্সনের প্লেয়ার শুধু "নতুন ভার্সন ডাউনলোড করুন" স্ক্রিন দেখবে।</p>
<label class="check"><input type="checkbox" id="sForce" ${pub.forceUpdate === true ? "checked" : ""}> Force Update চালু</label>
<label for="sMinVer">সর্বনিম্ন ভার্সন (যেমন 1.0.1)</label>
<input id="sMinVer" maxlength="20" value="${esc(pub.minVersion)}" placeholder="1.0.0">
<label for="sUpdUrl">ডাউনলোড লিংক (https)</label>
<input id="sUpdUrl" value="${esc(pub.updateUrl)}" placeholder="https://...">
<label for="sUpdText">মেসেজ (ঐচ্ছিক)</label>
<textarea id="sUpdText" maxlength="300">${esc(pub.updateText)}</textarea>
<p class="form-error" id="sVerErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveVer">SAVE VERSION SETTINGS</button>
</div>

<div class="panel">
<h2>APP CONTENT</h2>
<label for="sDev">Developer Profile URL</label>
<input id="sDev" value="${esc(a.developerUrl)}" placeholder="https://...">
<label class="check"><input type="checkbox" id="sNoticeOn" ${a.noticeOn === false ? "" : "checked"}> Home Notice চালু (বন্ধ করলে Player App থেকে পুরো লুকিয়ে যাবে)</label>
<label class="check"><input type="checkbox" id="sTotalOn" ${a.totalBoxOn === false ? "" : "checked"}> Home-এর "Total Available Tournaments" বক্স চালু</label>
<label class="check"><input type="checkbox" id="sSwap" ${a.rulesTutSwap === true ? "checked" : ""}> Home-এ বাটনের জায়গা উল্টানো (TUTORIAL বামে, RULES ডানে)</label>
<label for="sNotice">Home Notice (বাংলা/English)</label>
<textarea id="sNotice" maxlength="500">${esc(a.noticeText)}</textarea>
<p class="hint">ফাঁকা রাখলে ডিফল্ট নোটিশ দেখাবে।</p>
<label for="sRules">Tournament Rules</label>
<textarea id="sRules" style="min-height:160px" maxlength="5000">${esc(a.rulesText)}</textarea>
<p class="hint">প্রতি লাইন আলাদা অনুচ্ছেদ। লাইন <b># </b> দিয়ে শুরু করলে সেটা শিরোনাম হবে (যেমন: # 01. GENERAL RULES)। ফাঁকা রাখলে ডিফল্ট Rules দেখাবে।</p>
<label for="sTutorial">Tutorial পেজের ধাপগুলো (Player App → Home → TUTORIAL)</label>
<textarea id="sTutorial" style="min-height:200px" maxlength="6000">${esc(a.tutorialText)}</textarea>
<p class="hint">প্রতিটা ধাপ <b># </b> দিয়ে শুরু করা শিরোনাম লাইন, তার নিচের লাইনগুলো ওই ধাপের লেখা। ফাঁকা রাখলে ডিফল্ট (ভাষা অনুযায়ী) দেখাবে। লেখা দুই ভাষাতেই একই দেখায়।</p>
<div class="actions"><button type="button" class="btn" data-action="sTutDefault">LOAD DEFAULT TEXT</button></div>
<p class="form-error" id="sAppErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveApp">SAVE APP CONTENT</button>
</div>

<div class="panel">
<h2>GAME MODES</h2>
<p class="muted">Player App-এর Home-এর Game Card এখান থেকে ঠিক হয়। নাম ও ছবি বদলানো যায়। যে মোডে টুর্নামেন্ট আছে সেটা মোছা যায় না, শুধু Show বন্ধ করা যায়।</p>
<div id="gmList">${modes.map(gmRow).join("")}</div>
<div class="actions"><button type="button" class="btn" data-action="gmAdd">+ ADD MODE</button></div>
<p class="form-error" id="sGmErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveModes">SAVE GAME MODES</button>
</div>

<div class="panel">
<h2>COMMUNITY LINKS</h2>
<p class="muted">Profile-এর COMMUNITY GROUP-এ বাটন হয়ে দেখায়। লিংক ফাঁকা বা বন্ধ থাকলে বাটন দেখাবে না।</p>
<div id="cmList">${links.map(cmRow).join("")}</div>
<div class="actions"><button type="button" class="btn" data-action="cmAdd">+ ADD CUSTOM</button></div>
<p class="form-error" id="sCmErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveCommunity">SAVE COMMUNITY LINKS</button>
</div>

<div class="panel">
<h2>POPUP ANNOUNCEMENT</h2>
<p class="muted">প্লেয়ার প্রতিবার অ্যাপ খুলে Home-এ ঢুকলে একবার দেখাবে। চাইলে নিচে একটা লিংক বাটন দিতে পারেন (Telegram, Facebook, যেকোনো লিংক)।</p>
<label class="check"><input type="checkbox" id="sPopOn" ${popup.enabled === true ? "checked" : ""}> Popup চালু</label>
<label for="sPopTitle">শিরোনাম</label>
<input id="sPopTitle" maxlength="60" value="${esc(popup.title)}">
<label for="sPopText">লেখা</label>
<textarea id="sPopText" maxlength="500">${esc(popup.text)}</textarea>
<label for="sPopLink">বাটনের লিংক (https://..., ফাঁকা = বাটন নেই)</label>
<input id="sPopLink" value="${esc(popup.link)}" placeholder="https://t.me/...">
<label for="sPopBtn">বাটনের লেখা (ফাঁকা = OPEN)</label>
<input id="sPopBtn" maxlength="30" value="${esc(popup.btn)}" placeholder="JOIN TELEGRAM">
<p class="form-error" id="sPopErr" role="alert"></p>
<button class="btn solid wide" data-action="sSavePopup">SAVE POPUP</button>
</div>

<div class="panel">
<h2>PAYMENT</h2>
<div class="box">
<strong>Payment Method বক্সের সাইজ</strong>
<div class="two">
<div><label for="sPayW">ছবির Width (px, ৪০–১৪০০; ফাঁকা = পুরো বক্স)</label><input id="sPayW" type="number" min="40" max="1400" value="${esc(a.payImgW || "")}" placeholder="যেমন: 140"></div>
<div><label for="sPayH">ছবির Height (px, ৪০–১৪০০; ফাঁকা = অটো)</label><input id="sPayH" type="number" min="40" max="1400" value="${esc(a.payImgH || "")}" placeholder="যেমন: 60"></div>
</div>
<label for="sPayCols">এক লাইনে কয়টা Method</label>
<select id="sPayCols"><option value="2" ${Number(a.payCols) === 1 ? "" : "selected"}>২টা</option><option value="1" ${Number(a.payCols) === 1 ? "selected" : ""}>১টা</option></select>
</div>
<label for="sAddMini">Add Point ফর্মের ছোট নোটিশ</label>
<textarea id="sAddMini" maxlength="300">${esc(a.addMiniNotice)}</textarea>
<label for="sWdMini">Withdraw ফর্মের ছোট নোটিশ</label>
<textarea id="sWdMini" maxlength="300">${esc(a.withdrawMiniNotice)}</textarea>
${METHODS.map(m => { const x = pm[m] || {}; return `
<div class="pm" data-m="${esc(m)}">
<strong>${esc(m)}</strong>
<label class="check"><input type="checkbox" id="pm_${m}_en" ${x.enabled === false ? "" : "checked"}> অ্যাপে দেখাবে (Enabled)</label>
<label for="pm_${m}_thumb">Thumbnail ছবির https লিংক (মাপ ১৪০০ × ৬০০ px)</label>
<input id="pm_${m}_thumb" value="${esc(x.thumb || "")}" placeholder="https://...">
${safeHttps(x.thumb) ? `<div class="thumb" style="width:140px;height:60px;margin:6px 0"><img src="${esc(safeHttps(x.thumb))}" referrerpolicy="no-referrer" alt="" style="width:100%;height:100%;object-fit:cover"></div>` : ""}
<label for="pm_${m}_num">Number (Add Point ফর্মে COPY বাটনসহ দেখাবে)</label>
<input id="pm_${m}_num" maxlength="30" value="${esc(x.number)}" placeholder="01XXXXXXXXX">
<label for="pm_${m}_add">Add Point নোটিশ</label>
<textarea id="pm_${m}_add" maxlength="300">${esc(x.addNotice)}</textarea>
<label for="pm_${m}_wd">Withdraw নোটিশ</label>
<textarea id="pm_${m}_wd" maxlength="300">${esc(x.withdrawNotice)}</textarea>
</div>`; }).join("")}
<p class="form-error" id="sPayErr" role="alert"></p>
<button class="btn solid wide" data-action="sSavePay">SAVE PAYMENT SETTINGS</button>
</div>`;

  if (can("appText")) {
    const groups = [];
    TEXTS.forEach(t => {
      let g = groups.find(x => x.name === t.g);
      if (!g) { g = { name: t.g, items: [] }; groups.push(g); }
      g.items.push(t);
    });
    html += `
<div class="panel">
<h2>APP TEXT</h2>
<p class="muted">অ্যাপের লেখা এখান থেকে বদলান। ঘরে এখন অ্যাপে যে লেখা দেখাচ্ছে সেটাই থাকে। ঘর পুরো ফাঁকা করে SAVE করলে অ্যাপেও ফাঁকাই থাকবে। ডিফল্টে ফিরতে ঘরের পাশের <b>↺ DEFAULT</b> বাটন চাপুন। <b>{name}</b>, <b>{amount}</b> ধরনের চিহ্ন প্লেয়ারের নাম বা সংখ্যার জায়গা, সেগুলো রেখে দিন।</p>
<input id="txSearch" type="search" placeholder="লেখা খুঁজুন..." style="margin-top:10px">
<div id="txGroups">${groups.map(g => `<details class="grp"><summary>${esc(g.name)} (${g.items.length})</summary>${g.items.map(t => {
    const cur = (t.p ? uiPub : uiApp)[t.k];
    const shown = cur === "\u200b" ? "" : (typeof cur === "string" && cur.trim() ? cur : t.d);
    return `<div class="item" data-search="${esc((t.k + " " + t.d).toLowerCase())}">
<label for="tx_${esc(t.k)}">${esc(t.k)} <button type="button" class="btn small-btn" data-action="txDefault" data-k="${esc(t.k)}">↺ DEFAULT</button></label>
<textarea id="tx_${esc(t.k)}" class="tx-in" data-k="${esc(t.k)}" data-p="${t.p ? 1 : 0}" data-d="${esc(t.d)}" maxlength="400" style="min-height:44px">${esc(shown)}</textarea>
</div>`; }).join("")}</details>`).join("")}</div>
<p class="form-error" id="sTxErr" role="alert"></p>
<div class="actions"><button class="btn" data-action="txResetAll">সব ঘর ডিফল্টে ফেরান (RESET)</button></div>
<button class="btn solid wide" data-action="sSaveText">SAVE APP TEXT</button>
</div>`;
  }

  if (S) html = appNamePanel(pub) + colorsPanel(pub) + adminTextPanel(pub) + html;

  // প্রতিটা .panel আলাদা বক্স (টাইল) হয়; টাইলে চাপলে শুধু সেই অংশ খোলে
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  settingsPanels = new Map();
  const tiles = [...tmp.children].filter(p => can(PANEL_PERM[p.querySelector("h2").textContent.trim()] || "sBrand")).map(p => {
    const title = p.querySelector("h2").textContent.trim();
    const key = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    settingsPanels.set(key, { title, html: p.outerHTML });
    return `<button class="tile small" data-key="${esc(key)}" data-set="${esc(key)}"><span>${esc(title)}</span></button>`;
  });
  if (!tiles.length) { $("settingsBox").innerHTML = `<p class="empty">এই Admin-এর Settings দেখার অনুমতি নেই।</p>`; return; }
  $("settingsBox").innerHTML = `<div id="setHome"><div class="tilegrid" id="setGrid">${tiles.join("")}</div>
<div class="actions"><button class="btn" data-action="arrangeToggle" data-target="setGrid">&#8645; ARRANGE</button></div></div>
<div id="setPanel" hidden></div>`;
  applyOrder($("setGrid"), ORDER_SET);
  if (settingsOpen && settingsPanels.has(settingsOpen)) openSetting(settingsOpen); else settingsOpen = null;
}

let settingsPanels = new Map();
let settingsOpen = null;
function openSetting(key) {
  const p = settingsPanels.get(key);
  if (!p) return;
  settingsOpen = key;
  $("setHome").hidden = true;
  $("setPanel").hidden = false;
  $("setPanel").innerHTML = `<div class="actions" style="margin:0 0 12px"><button class="btn" data-action="setBack">&larr; SETTINGS</button></div>` + p.html;
  window.scrollTo(0, 0);
}
function setBack() { settingsOpen = null; loadSettings(); window.scrollTo(0, 0); }

function appNamePanel(pub) {
  return `<div class="panel">
<h2>APP NAME</h2>
<p class="muted">Admin Panel-এর Login পেজ, ওপরের হেডার ও ব্রাউজার ট্যাবে এই নাম দেখাবে। ফাঁকা রাখলে TOUR HUB BD।</p>
<label for="sAppName">App Name</label>
<input id="sAppName" maxlength="30" value="${esc(pub.appName)}" placeholder="Tournament App">
<label for="sInsIcon">Player App-এর "Install App" popup-এর আইকন (https ছবির লিংক, ফাঁকা = ডিফল্ট)</label>
<input id="sInsIcon" value="${esc(pub.installIcon)}" placeholder="https://.../icon.png">
<label for="sInsIconAdmin">Admin Panel-এর "Install App" popup-এর আইকন (https লিংক, ফাঁকা = ডিফল্ট)</label>
<input id="sInsIconAdmin" value="${esc(pub.installIconAdmin)}" placeholder="https://.../icon.png">
<label class="check"><input type="checkbox" id="sInsOnP" ${pub.installPopupPlayer === true ? "checked" : ""}> Player App-এ "Install App" popup চালু</label>
<label class="check"><input type="checkbox" id="sInsOnA" ${pub.installPopupAdmin === true ? "checked" : ""}> Admin Panel-এ "Install App" popup চালু</label>
<label for="sLogoUrl">App Logo (https ছবির লিংক, Player App-এর Home-এর একদম বামে; ফাঁকা = লোগো নেই)</label>
<input id="sLogoUrl" value="${esc(pub.logoUrl)}" placeholder="https://.../logo.png">
<div class="two-col"><div><label for="sLogoSize">Logo সাইজ (px, ২০-১২০)</label>
<input id="sLogoSize" type="number" min="20" max="120" value="${esc(pub.logoSize)}" placeholder="40"></div>
<div><label for="sNameSize">App Name লেখার সাইজ (px, ১২-৪০)</label>
<input id="sNameSize" type="number" min="12" max="40" value="${esc(pub.nameSize)}" placeholder="20"></div></div>
<label for="sLogoShape">Logo আকার</label>
<select id="sLogoShape"><option value="square" ${pub.logoShape === "round" || pub.logoShape === "half" ? "" : "selected"}>Square (চৌকো)</option><option value="half" ${pub.logoShape === "half" ? "selected" : ""}>Half Round (কোণা গোল)</option><option value="round" ${pub.logoShape === "round" ? "selected" : ""}>Round (পুরো গোল)</option></select>
<label class="check"><input type="checkbox" id="sThemeOn" ${pub.themeBtnOn === false ? "" : "checked"}> Player App-এ থিম বদলের (☀/🌙) বাটন চালু</label>
<label class="check"><input type="checkbox" id="sLangP" ${pub.langBtnPlayer === false ? "" : "checked"}> Player App-এ ভাষা বদলের (🌐) বাটন চালু</label>
<label class="check"><input type="checkbox" id="sLangA" ${pub.langBtnAdmin === false ? "" : "checked"}> Admin Panel-এ ভাষা বদলের (🌐) বাটন চালু</label>
<p class="form-error" id="sNameErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveName">SAVE APP NAME</button>
</div>`;
}
async function sSaveName(btn) {
  if (!need("sBrand")) return;
  const appName = $("sAppName").value.trim();
  if (appName.length > 30) { $("sNameErr").textContent = "সর্বোচ্চ ৩০ অক্ষর।"; return; }
  const ic1 = $("sInsIcon").value.trim(), ic2 = $("sInsIconAdmin").value.trim();
  if ((ic1 && !safeHttps(ic1)) || (ic2 && !safeHttps(ic2))) { $("sNameErr").textContent = "আইকনের লিংক https:// দিয়ে শুরু হতে হবে।"; return; }
  const langBtnPlayer = $("sLangP").checked, langBtnAdmin = $("sLangA").checked;
  const lgU = $("sLogoUrl").value.trim();
  if (lgU && !safeHttps(lgU)) { $("sNameErr").textContent = "লোগোর লিংক https:// দিয়ে শুরু হতে হবে।"; return; }
  const lgS = Math.max(0, Math.min(120, Math.round(Number($("sLogoSize").value) || 0)));
  const nmS = Math.max(0, Math.min(40, Math.round(Number($("sNameSize").value) || 0)));
  await guarded(btn, async () => {
    await saveSettingsDoc("public", { appName, installIcon: ic1, installIconAdmin: ic2, langBtnPlayer, langBtnAdmin, themeBtnOn: $("sThemeOn").checked, logoUrl: lgU, logoSize: lgS, nameSize: nmS, logoShape: $("sLogoShape").value, installPopupPlayer: $("sInsOnP").checked, installPopupAdmin: $("sInsOnA").checked }, { merge: true }, `Saved app name/icon/language switch ("${appName || "TOUR HUB BD"}")`, "Saved ✓");
    try { localStorage.setItem("thbd-admin-insicon", ic2); localStorage.setItem("thbd-admin-ins-on", $("sInsOnA").checked ? "1" : "0"); } catch {}
    applyAppName(appName);
    syncLangBtn(langBtnAdmin);
  });
}

// ছবির প্রিভিউ ও APP TEXT সার্চ (একবারই বসে)
$("settingsBox").addEventListener("input", e => {
    if (e.target.classList && e.target.classList.contains("gm-img")) {
      const u = safeHttps(e.target.value.trim());
      const box = e.target.closest(".thumb-row").querySelector(".thumb");
      box.innerHTML = u ? `<img src="${esc(u)}" referrerpolicy="no-referrer" alt="">` : "none";
    }
    if (e.target.id === "txSearch") {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll("#txGroups details.grp").forEach(g => {
        let any = false;
        g.querySelectorAll(".item").forEach(it => {
          const hit = !q || it.dataset.search.includes(q);
          it.hidden = !hit;
          if (hit) any = true;
        });
        g.hidden = !any;
        if (q && any) g.open = true;
      });
    }
  });

// ফাঁকা বা বৈধ https লিংক
function urlField(id, errId, label) {
  const v = $(id).value.trim();
  if (v && !safeHttps(v)) { $(errId).textContent = `${label}: সঠিক https:// লিংক দিন।`; return null; }
  return v;
}

// একটা settings ডকুমেন্ট লেখা + Logs
async function saveSettingsDoc(docId, data, opt, logText, okMsg) {
  const b = writeBatch(db);
  b.set(doc(db, "settings", docId), data, opt);
  b.set(logRef(), logData("settings", logText));
  await b.commit();
  toast(okMsg);
}

async function sSavePublic(btn) {
  if (!need("sLinks")) return;
  $("sPubErr").textContent = "";
  const supportUrl = urlField("sSupport", "sPubErr", "Admin Support"); if (supportUrl === null) return;
  const loginTutorialVideoUrl = urlField("sLoginVid", "sPubErr", "Login Video"); if (loginTutorialVideoUrl === null) return;
  const registerTutorialVideoUrl = urlField("sRegVid", "sPubErr", "Register Video"); if (registerTutorialVideoUrl === null) return;
  const tutorialVideoUrl = urlField("sTutVid", "sPubErr", "Tutorial Video"); if (tutorialVideoUrl === null) return;
  const privacyUrl = urlField("sPrivacy", "sPubErr", "Privacy Policy"); if (privacyUrl === null) return;
  const termsUrl = urlField("sTerms", "sPubErr", "Terms"); if (termsUrl === null) return;
  await guarded(btn, () => saveSettingsDoc("public",
    { supportUrl, loginTutorialVideoUrl, registerTutorialVideoUrl, tutorialVideoUrl, privacyUrl, termsUrl, loginTutBtnOn: $("sLoginTutOn").checked, registerTutBtnOn: $("sRegTutOn").checked }, { merge: true },
    "Saved public links", "Public links saved ✓"));
}

async function sSaveMaint(btn) {
  if (!need("sMaint")) return;
  const on = $("sMaint").checked;
  await guarded(btn, () => saveSettingsDoc("public",
    { maintenance: on, maintenanceText: $("sMaintText").value.trim() }, { merge: true },
    `Maintenance mode ${on ? "ON" : "OFF"}`, on ? "Maintenance ON ✓" : "Maintenance OFF ✓"));
}

async function sSaveVer(btn) {
  if (!need("sMaint")) return;
  $("sVerErr").textContent = "";
  const minVersion = $("sMinVer").value.trim();
  if (minVersion && !/^\d+(\.\d+){0,3}$/.test(minVersion)) { $("sVerErr").textContent = "ভার্সন এই ধরনের হতে হবে: 1.0.1"; return; }
  const updateUrl = urlField("sUpdUrl", "sVerErr", "ডাউনলোড লিংক"); if (updateUrl === null) return;
  const forceUpdate = $("sForce").checked;
  if (forceUpdate && !minVersion) { $("sVerErr").textContent = "Force Update চালু করতে সর্বনিম্ন ভার্সন দিন।"; return; }
  await guarded(btn, () => saveSettingsDoc("public",
    { forceUpdate, minVersion, updateUrl, updateText: $("sUpdText").value.trim() }, { merge: true },
    `Version settings saved (force ${forceUpdate ? "ON" : "OFF"}, min ${minVersion || "-"})`, "Version settings saved ✓"));
}

const TUT_DEFAULT = "# 01. CREATE ACCOUNT\nTap CREATE ACCOUNT and register with a username, mobile number, email and a password (at least 8 characters).\n# 02. LOGIN\nLogin with your email and password. You stay logged in even after closing the app.\n# 03. ADD POINT\nGo to PROFILE → WALLET → ADD POINT. After choosing a payment method, the number and instructions appear above the form. Follow them, then send a request with the amount and Transaction ID. Your Points are added once Admin verifies and approves.\n# 04. JOIN TOURNAMENT\nPick a Game Mode on HOME, open a tournament and tap JOIN NOW. Enter your Free Fire IGN (all IGNs for team matches, and a Team Name if asked). If you have enough Points you join instantly and the entry Points are deducted. Add Points first if you are short. Contact Admin Support to cancel a join.\n# 05. MY MATCHES\nJoined matches appear in MY MATCHES (Upcoming, Live, Completed). Tap ROOM DETAILS to see the Room ID and Password. It says NOT PUBLISHED YET until Admin publishes it.\n# 06. WITHDRAW\nGo to PROFILE → WALLET → WITHDRAW. Send a request with the payment method, amount and your mobile number. Points are deducted when Admin approves.\n# 07. REQUEST RULES\nAdd Point and Withdraw requests cannot be cancelled or edited once sent. You cannot send a new request while one is pending. If rejected, the reason shows in WALLET's TRANSACTION HISTORY. When Admin adds or removes Points by hand, it may show under WALLET → ADJUSTMENTS.\n# 08. NEED HELP?\nTap the ADMIN SUPPORT button for any problem.";
async function sSaveApp(btn) {
  if (!need("sNotice")) return;
  $("sAppErr").textContent = "";
  const developerUrl = urlField("sDev", "sAppErr", "Developer URL"); if (developerUrl === null) return;
  await guarded(btn, () => saveSettingsDoc("app", {
    developerUrl, noticeOn: $("sNoticeOn").checked, totalBoxOn: $("sTotalOn").checked, rulesTutSwap: $("sSwap").checked, noticeText: $("sNotice").value.trim(), rulesText: $("sRules").value.trim(), tutorialText: $("sTutorial").value.trim()
  }, { merge: true }, "Saved app content", "App content saved ✓"));
}

function gmAdd() { $("gmList").insertAdjacentHTML("beforeend", gmRow({ key: "", name: "", image: "", color: false, enabled: true })); }
function gmMove(el, dir) {
  const it = el.closest(".gm-item");
  if (!it) return;
  if (dir < 0 && it.previousElementSibling) it.parentElement.insertBefore(it, it.previousElementSibling);
  else if (dir > 0 && it.nextElementSibling) it.parentElement.insertBefore(it.nextElementSibling, it);
  toast("সাজানো হয়েছে — SAVE চাপলে Player App-এও বদলাবে");
}
function gmDel(el) {
  const item = el.closest(".gm-item");
  const key = item.dataset.key;
  if (key && tournaments.some(t => t.mode === key)) {
    toast("এই মোডে টুর্নামেন্ট আছে, তাই মোছা যাবে না। Show বন্ধ করে দিন।");
    return;
  }
  item.remove();
}
async function sSaveModes(btn) {
  if (!need("sModes")) return;
  const err = $("sGmErr");
  err.textContent = "";
  const items = [...document.querySelectorAll("#gmList .gm-item")];
  const list = [];
  const taken = new Set(items.map(i => i.dataset.key).filter(Boolean));
  for (const it of items) {
    const name = it.querySelector(".gm-name").value.trim();
    const image = it.querySelector(".gm-img").value.trim();
    if (name.length < 2) { err.textContent = "প্রতিটা Game Mode-এর নাম দিন (কমপক্ষে ২ অক্ষর)।"; return; }
    if (image && !safeHttps(image)) { err.textContent = `${name}: ছবির লিংক https:// হতে হবে।`; return; }
    let key = it.dataset.key;
    if (!key) { key = slugify(name, taken); taken.add(key); }
    list.push({ key, name, image, color: it.querySelector(".gm-color").checked, enabled: it.querySelector(".gm-on").checked });
  }
  // মোছা হয়েছে এমন মোডে টুর্নামেন্ট থাকলে আটকানো
  const keys = new Set(list.map(m => m.key));
  const missing = modesList().filter(m => !keys.has(m.key) && tournaments.some(t => t.mode === m.key));
  if (missing.length) { err.textContent = `"${missing[0].name}"-এ টুর্নামেন্ট আছে, মোছা যাবে না।`; return; }
  await guarded(btn, async () => {
    await saveSettingsDoc("app", { gameModes: list }, { merge: true }, "Saved game modes", "Game modes saved ✓");
    loadSettings();
  });
}

function cmAdd() { $("cmList").insertAdjacentHTML("beforeend", cmRow({ name: "", url: "", type: "custom", enabled: true })); }
function cmDel(el) { el.closest(".cm-item").remove(); }
async function sSaveCommunity(btn) {
  if (!need("sLinks")) return;
  const err = $("sCmErr");
  err.textContent = "";
  const list = [];
  for (const it of document.querySelectorAll("#cmList .cm-item")) {
    const name = it.querySelector(".cm-name").value.trim();
    const url = it.querySelector(".cm-url").value.trim();
    if (!name && !url) continue;
    if (!name) { err.textContent = "প্রতিটা বাটনের নাম দিন।"; return; }
    if (url && !safeHttps(url)) { err.textContent = `${name}: লিংক https:// দিয়ে শুরু হতে হবে।`; return; }
    const img = it.querySelector(".cm-img").value.trim();
    if (img && !safeHttps(img)) { err.textContent = `${name}: ছবির লিংক https:// দিয়ে শুরু হতে হবে।`; return; }
    const w = Math.max(0, Math.min(600, Math.round(Number(it.querySelector(".cm-w").value) || 0)));
    const h = Math.max(0, Math.min(600, Math.round(Number(it.querySelector(".cm-h").value) || 0)));
    list.push({ name, url, type: it.dataset.type || "custom", enabled: it.querySelector(".cm-on").checked, img, w, h });
  }
  await guarded(btn, () => saveSettingsDoc("app", { communityLinks: list }, { merge: true },
    "Saved community links", "Community links saved ✓"));
}

function tvRow(v) {
  v = v || {};
  return `<div class="tv-item cm-item"><input class="tv-btn" maxlength="30" placeholder="বাটনের লেখা (যেমন Add Points Tutorial)" value="${esc(v.btn)}">
<input class="tv-title" maxlength="80" placeholder="ভিডিওর Title" value="${esc(v.title)}">
<input class="tv-url" placeholder="https://... ভিডিও লিংক" value="${esc(v.url)}">
<div class="actions"><button type="button" class="btn" data-action="tvUp">▲</button><button type="button" class="btn" data-action="tvDown">▼</button><button type="button" class="btn" data-action="tvDel">DELETE</button></div></div>`;
}
function tvMove(el, dir) {
  const it = el.closest(".tv-item");
  if (!it) return;
  if (dir < 0 && it.previousElementSibling) it.parentElement.insertBefore(it, it.previousElementSibling);
  else if (dir > 0 && it.nextElementSibling) it.parentElement.insertBefore(it.nextElementSibling, it);
}
async function sSaveTv(btn) {
  if (!need("sLinks")) return;
  const err = $("sTvErr"); err.textContent = "";
  const list = [];
  for (const it of document.querySelectorAll("#tvList .tv-item")) {
    const b = it.querySelector(".tv-btn").value.trim(), title = it.querySelector(".tv-title").value.trim(), url = it.querySelector(".tv-url").value.trim();
    if (!b && !title && !url) continue;
    if (!url || !safeHttps(url)) { err.textContent = "প্রতিটা ভিডিওর সঠিক https:// লিংক দিন।"; return; }
    if (!b && !title) { err.textContent = "বাটনের লেখা বা Title দিন।"; return; }
    list.push({ btn: b, title, url });
  }
  if (list.length > 20) { err.textContent = "সর্বোচ্চ ২০টা ভিডিও।"; return; }
  await guarded(btn, () => saveSettingsDoc("app", { tutVideos: list }, { merge: true }, "Saved tutorial videos (" + list.length + ")", "Tutorial videos saved ✓"));
}
async function sSaveBd(btn) {
  if (!need("pBadge")) return;
  await guarded(btn, () => saveSettingsDoc("app", { badgeBW: $("sBdBW").checked, badgeSize: $("sBdSize").value === "auto" ? "auto" : "same" }, { merge: true }, "Saved badge display", "Badge display saved ✓"));
}

async function sSavePopup(btn) {
  if (!need("sNotice")) return;
  const enabled = $("sPopOn").checked;
  const title = $("sPopTitle").value.trim();
  const text = $("sPopText").value.trim();
  const link = $("sPopLink").value.trim(), pbtn = $("sPopBtn").value.trim();
  if (link && !safeHttps(link)) { $("sPopErr").textContent = "লিংক https:// দিয়ে শুরু হতে হবে।"; return; }
  if (enabled && !title && !text && !link) { $("sPopErr").textContent = "শিরোনাম, লেখা বা লিংক দিন।"; return; }
  await guarded(btn, () => saveSettingsDoc("app", { popup: { enabled, title, text, link, btn: pbtn } }, { merge: true },
    `Popup ${enabled ? "ON" : "OFF"} saved`, "Popup saved ✓"));
}

async function sSavePay(btn) {
  if (!need("sPayment")) return;
  const paymentMethods = {};
  for (const m of METHODS) {
    const u = $(`pm_${m}_thumb`).value.trim();
    if (u && !safeHttps(u)) { toast(`${m}: Thumbnail লিংক https:// দিয়ে শুরু হতে হবে।`); return; }
  }
  METHODS.forEach(m => {
    paymentMethods[m] = {
      enabled: $(`pm_${m}_en`).checked,
      thumb: $(`pm_${m}_thumb`).value.trim(),
      number: $(`pm_${m}_num`).value.trim(),
      addNotice: $(`pm_${m}_add`).value.trim(),
      withdrawNotice: $(`pm_${m}_wd`).value.trim()
    };
  });
  const pw = $("sPayW").value.trim(), ph = $("sPayH").value.trim();
  for (const [v, n] of [[pw, "Width"], [ph, "Height"]]) {
    if (v && !(Number.isInteger(Number(v)) && Number(v) >= 40 && Number(v) <= 1400)) { toast(`${n} ৪০ থেকে ১৪০০ এর মধ্যে পূর্ণ সংখ্যা দিন।`); return; }
  }
  await guarded(btn, () => saveSettingsDoc("app", {
    payImgW: pw ? Number(pw) : 0, payImgH: ph ? Number(ph) : 0, payCols: Number($("sPayCols").value) === 1 ? 1 : 2,
    addMiniNotice: $("sAddMini").value.trim(),
    withdrawMiniNotice: $("sWdMini").value.trim(),
    paymentMethods
  }, { merge: true }, "Saved payment settings", "Payment settings saved ✓"));
}

// APP TEXT: ডিফল্টের চেয়ে আলাদা ঘরগুলোই শুধু সেভ হয়। লগইনের আগের লেখা settings/public-এ, বাকি settings/app-এ
function txResetAll() { document.querySelectorAll(".tx-in").forEach(i => { i.value = i.dataset.d; }); toast("সব ঘর ডিফল্টে ফিরেছে। SAVE চাপলে কার্যকর হবে।"); }
function txDefault(el) { const i = document.querySelector(`.tx-in[data-k="${el.dataset.k}"]`); if (i) i.value = i.dataset.d; }
async function sSaveText(btn) {
  if (!need("appText")) return;
  const mapApp = {}, mapPub = {};
  document.querySelectorAll(".tx-in").forEach(i => {
    const v = i.value.trim();
    if (v === i.dataset.d) return;                       // ডিফল্টের সমান = কিছু সেভ করা লাগে না
    (i.dataset.p === "1" ? mapPub : mapApp)[i.dataset.k] = v || "\u200b";   // ফাঁকা = ইচ্ছা করে ফাঁকা
  });
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.set(doc(db, "settings", "app"), { uiText: mapApp }, { mergeFields: ["uiText"] });
    b.set(doc(db, "settings", "public"), { uiTextPublic: mapPub }, { mergeFields: ["uiTextPublic"] });
    b.set(logRef(), logData("settings", `Saved app text (${Object.keys(mapApp).length + Object.keys(mapPub).length} custom)`));
    await b.commit();
    toast("App text saved ✓");
  });
}

/* =====================================================================
   LOGS
   ===================================================================== */

/* =====================================================================
   MODERATORS (শুধু Owner)
   ===================================================================== */
let mods = [];
async function loadMods() {
  if (!isOwner()) { $("modList").innerHTML = `<p class="empty">শুধু Owner দেখতে পারে।</p>`; return; }
  $("modList").innerHTML = `<p class="empty">Loading...</p>`;
  try {
    const s = await getDocs(collection(db, "admins"));
    mods = s.docs.map(d => ({ uid: d.id, ...d.data() }));
  } catch (e) { $("modList").innerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; return; }
  $("modList").innerHTML = mods.map(m => {
    const owner = m.role !== "moderator";
    const p = m.perms || {};
    return `<div class="card">
<div class="card-head"><strong>${esc(m.name || (owner ? "Owner" : "Moderator"))}</strong><span class="tag">${owner ? "OWNER" : "MODERATOR"}</span></div>
${row("UID", `<span class="muted">${esc(m.uid)}</span>`)}
${owner ? row("Access", "সব অনুমতি") : row("Access", esc(PERMS.filter(([k]) => hasPerm(p, k)).map(([k]) => k).join(", ") || "কিছু নেই"))}
${!owner && m.uid !== me.uid ? `<div class="actions">
<button class="btn" data-action="mEdit" data-id="${esc(m.uid)}">EDIT</button>
<button class="btn" data-action="mRemoveAsk" data-id="${esc(m.uid)}">REMOVE</button>
</div>` : ""}
</div>`;
  }).join("") || `<p class="empty">কেউ নেই।</p>`;
}

function permChecks(p) {
  return `<div class="perm-list">${PERM_GROUPS.map(([g, items]) => `<div class="perm-grp">
<label class="check perm-head"><input type="checkbox" class="m-grp" data-g="${esc(g)}" ${items.every(([k]) => hasPerm(p, k)) ? "checked" : ""}> <b>${esc(g)}</b> (সব)</label>
${items.map(([k, l]) => `<label class="check"><input type="checkbox" class="m-perm" data-g="${esc(g)}" data-k="${k}" ${hasPerm(p, k) ? "checked" : ""}> ${esc(l)}</label>`).join("")}</div>`).join("")}</div>`;
}
document.addEventListener("change", e => {
  const t = e.target;
  if (t && t.classList && t.classList.contains("m-grp")) {
    document.querySelectorAll(`.m-perm[data-g="${t.dataset.g}"]`).forEach(x => { x.checked = t.checked; });
  } else if (t && t.classList && t.classList.contains("m-perm")) {
    const all = [...document.querySelectorAll(`.m-perm[data-g="${t.dataset.g}"]`)];
    const g = document.querySelector(`.m-grp[data-g="${t.dataset.g}"]`);
    if (g) g.checked = all.every(x => x.checked);
  }
});
function mForm(uid) {
  if (!isOwner()) return;
  const m = uid ? mods.find(x => x.uid === uid) : null;
  openModal(`
<h3>${m ? "EDIT MODERATOR" : "ADD MODERATOR"}</h3>
${m ? "" : `<p class="hint">আগে Firebase Console → Authentication → Users → Add user দিয়ে তার একটা আলাদা অ্যাকাউন্ট বানান। তারপর সেই অ্যাকাউন্টের <b>User UID</b> এখানে বসান।</p>
<label for="mUid">User UID</label>
<input id="mUid" maxlength="60" placeholder="Firebase-এর User UID" autocomplete="off">`}
<label for="mName">নাম (Logs-এ দেখাবে)</label>
<input id="mName" maxlength="40" value="${esc(m ? m.name : "")}" placeholder="যেমন: Rahim">
<label>অনুমতি (যেটা টিক দেবেন শুধু সেটাই পারবে)</label>
${permChecks(m ? (m.perms || {}) : {})}
<p class="form-error" id="mErr" role="alert"></p>
<div class="modal-actions">
<button class="btn" data-action="closeModal">CANCEL</button>
<button class="btn solid" data-action="mSave" data-id="${esc(uid || "")}">SAVE</button>
</div>`);
}
async function mSave(uid, btn) {
  if (!isOwner()) return;
  const err = $("mErr");
  err.textContent = "";
  const name = $("mName").value.trim();
  const target = uid || ($("mUid").value.trim());
  if (!name) { err.textContent = "নাম দিন।"; return; }
  if (!target || /[\/\s]/.test(target) || target.length < 10) { err.textContent = "সঠিক User UID দিন।"; return; }
  if (target === me.uid) { err.textContent = "নিজের অনুমতি বদলানো যাবে না।"; return; }
  const p = {};
  document.querySelectorAll(".m-perm").forEach(c => { p[c.dataset.k] = c.checked; });
  await guarded(btn, async () => {
    const ref = doc(db, "admins", target);
    const b = writeBatch(db);
    if (uid) b.update(ref, { name, perms: p });
    else {
      const ex = await getDoc(ref);
      if (ex.exists()) throw new Error("এই UID আগেই Admin তালিকায় আছে।");
      b.set(ref, { role: "moderator", name, perms: p, createdAt: serverTimestamp() });
    }
    b.set(logRef(), logData("moderator", `${uid ? "Updated" : "Added"} moderator ${name}`));
    await b.commit();
    closeModal();
    toast("Saved ✓");
    loadMods();
  });
}
function mRemoveAsk(uid) {
  const m = mods.find(x => x.uid === uid);
  tickModal("REMOVE MODERATOR", `<p>${esc(m ? m.name : uid)} আর Admin Panel ব্যবহার করতে পারবে না।</p>`, "mRemoveYes", { id: uid });
}
async function mRemoveYes(uid, btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    const m = mods.find(x => x.uid === uid);
    const b = writeBatch(db);
    b.delete(doc(db, "admins", uid));
    b.set(logRef(), logData("moderator", `Removed moderator ${m ? m.name : uid}`));
    await b.commit();
    closeModal();
    toast("Removed");
    loadMods();
  });
}

/* =====================================================================
   click dispatcher
   ===================================================================== */

/* =====================================================================
   PLAYER PHOTO (Admin দেখে, বদলায় বা সরায়)
   ===================================================================== */
function fileToAvatar(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const m = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 256, 256);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("ছবিটা পড়া যায়নি।")); };
    img.src = url;
  });
}
let photoTarget = null;
async function setPlayerPhoto(uid, data, btn) {
  if (!need("pPhoto")) return;
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.update(doc(db, "users", uid), { photo: data });
    b.set(logRef(), logData("photo", `${data ? "Changed" : "Removed"} photo of ${plainName(uid)}`, { uid }));
    await b.commit();
    const u = userCache.get(uid) || {};
    userCache.set(uid, { ...u, photo: data });
    users = users.map(x => x.uid === uid ? { ...x, photo: data } : x);
    toast(data ? "Photo updated ✓" : "Photo removed ✓");
    pOpen(uid);
  });
}
document.addEventListener("change", async e => {
  if (!e.target || e.target.id !== "pPhotoFile") return;
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!f || !photoTarget) return;
  try { await setPlayerPhoto(photoTarget, await fileToAvatar(f), null); }
  catch (ex) { toast(errMsg(ex)); }
});

/* =====================================================================
   TOURNAMENTS — Game Mode বক্স
   ===================================================================== */
let tMode = null;
// LIVE হওয়ার ৫ মিনিট পর Player App থেকে লুকানো ম্যাচ ও COMPLETED ম্যাচ — Admin এগুলো "COMPLETED"-এ দেখে
function tStartMs(t) {
  if (t.startAt && t.startAt.toMillis) return t.startAt.toMillis();
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(t.time || "").trim());
  if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(String(t.date || ""))) return null;
  let h = Number(m[1]) % 12; if (m[3].toUpperCase() === "PM") h += 12;
  const v = Date.parse(`${t.date}T${String(h).padStart(2, "0")}:${m[2]}:00+06:00`);
  return Number.isFinite(v) ? v : null;
}
function tIsDone(t) {
  const st = t.status || "upcoming";
  if (st === "completed") return true;
  const v = tStartMs(t);
  return v !== null && Date.now() >= v + 5 * 60000 && (st === "live" || st === "upcoming");
}
let tShowDone = false;
function renderTournaments() {
  const canT = can("tCreate");
  const nb = document.querySelector('[data-action="tNew"]');
  if (nb) nb.hidden = !canT;
  const modes = modesList().filter(m => m.enabled || tournaments.some(t => t.mode === m.key));
  const known = new Set(modes.map(m => m.key));
  tournaments.forEach(t => { if (t.mode && !known.has(t.mode)) { known.add(t.mode); modes.push({ key: t.mode, name: String(t.mode).toUpperCase(), image: "", color: false, enabled: false }); } });
  if (tMode !== null && !known.has(tMode)) tMode = null;
  $("tModes").hidden = tMode !== null;
  $("tModeBar").hidden = tMode === null;
  $("tDoneBtn").hidden = tMode === null;
  $("tList").hidden = tMode === null;
  if (tMode === null) {
    $("tModes").innerHTML = modes.length ? modes.map(m => {
      const n = tournaments.filter(t => t.mode === m.key).length;
      const img = safeHttps(m.image);
      return `<button class="tile mode" data-key="${esc(m.key)}" data-tmode="${esc(m.key)}">
<div class="mode-thumb${m.color ? " color" : ""}">${img ? `<img src="${esc(img)}" alt="" referrerpolicy="no-referrer">` : esc(String(m.name).charAt(0))}</div>
<span>${esc(m.name)}</span><span class="cnt">${n} Tournaments</span></button>`;
    }).join("") : `<p class="empty">কোনো Game Mode নেই। + NEW চাপলে নতুন বানাতে পারবেন।</p>`;
    return;
  }
  $("tModeTitle").textContent = modeName(tMode) + (tShowDone ? " — COMPLETED" : "");
  const doneN = tournaments.filter(t => t.mode === tMode && tIsDone(t)).length;
  const db_ = $("tDoneBtn");
  db_.textContent = tShowDone ? "← ACTIVE TOURNAMENTS" : `COMPLETED (${doneN})`;
  const list = tModeList();
  const grid = tView === "grid";
  tSel = new Set([...tSel].filter(id => list.some(t => t.id === id)));
  const canB = canT || can("tDelete");
  const tools = `<div class="view-tools" style="grid-column:1/-1">
<button class="btn ${grid ? "" : "solid"}" data-action="tView" data-v="list">☰ LIST</button>
<button class="btn ${grid ? "solid" : ""}" data-action="tView" data-v="grid">▦ GRID</button>
</div>
${canB && list.length ? `<div class="view-tools" style="grid-column:1/-1;align-items:center">
<label class="check" style="margin:0"><input type="checkbox" id="tSelAll" data-action="tSelAll" ${list.every(t => tSel.has(t.id)) ? "checked" : ""}> সব বাছাই</label>
${canT ? `<button class="btn" data-action="tBulkDup">DUPLICATE (<span class="tselN">${tSel.size}</span>)</button>` : ""}
${can("tDelete") ? `<button class="btn" data-action="tBulkDel">DELETE (<span class="tselN">${tSel.size}</span>)</button>` : ""}
</div>` : ""}`;
  $("tList").classList.toggle("tgrid", grid);
  const mv = (t, i) => canT && !tShowDone && list.length > 1 ? `<button class="btn mv" data-action="tMove" data-id="${esc(t.id)}" data-dir="-1" ${i === 0 ? "disabled" : ""} aria-label="Up">▲</button><button class="btn mv" data-action="tMove" data-id="${esc(t.id)}" data-dir="1" ${i === list.length - 1 ? "disabled" : ""} aria-label="Down">▼</button>` : "";
  const acts = t => `<div class="actions">
${canT ? `<button class="btn" data-action="tEdit" data-id="${esc(t.id)}">EDIT</button><button class="btn" data-action="tDup" data-id="${esc(t.id)}">DUPLICATE</button>${tShowDone ? `<button class="btn solid" data-action="tRestore" data-id="${esc(t.id)}">↩ UPCOMING</button>` : ""}` : ""}
${can("tRoom") ? `<button class="btn" data-action="tRoom" data-id="${esc(t.id)}">ROOM</button>` : ""}
${can("tPlayers") ? `<button class="btn" data-action="tPlayers" data-id="${esc(t.id)}">PLAYERS</button>` : ""}
${can("tDelete") ? `<button class="btn" data-action="tDelete" data-id="${esc(t.id)}">DELETE</button>` : ""}
</div>`;
  const head = t => `<div class="card-head"><strong>${canB ? `<input type="checkbox" class="tsel" data-action="tSel" data-id="${esc(t.id)}" ${tSel.has(t.id) ? "checked" : ""} style="margin-right:8px">` : ""}${t.matchId ? `<span class="tag" title="Match ID">ID ${esc(t.matchId)}</span> ` : ""}${t.title ? `<span class="t-no">${esc(t.title)}</span> ` : ""}${esc(t.name)}</strong><span class="tag">${esc(String(t.status || "upcoming").toUpperCase())}${t.active === false ? " · OFF" : ""}</span></div>`;
  $("tList").innerHTML = tools + (list.length
    ? list.map((t, i) => grid ? `<div class="card tg-card">
${head(t)}
${row("Type", esc(t.type))}
${row("Slots", `${esc(t.joinedCount || 0)} / ${esc(t.slots)}`)}
${row("Entry", esc(t.fee))}
${row("Date", `${esc(t.date)} ${esc(t.time)}`)}
<div class="mv-row">${mv(t, i)}</div>
${acts(t)}
</div>` : `<div class="card">
${head(t)}
${row("Game Mode", esc(modeName(t.mode)))}
${row("Type", esc(t.type))}
${row("Slots", `${esc(t.joinedCount || 0)} / ${esc(t.slots)}`)}
${row("Entry Points", esc(t.fee))}
${row("Prize", esc(t.prize))}
${Array.isArray(t.rewards) && t.rewards.length ? row("Position Rewards", esc(t.rewards.length) + " টা") : ""}
${t.perKill ? row("PER KILL", esc(t.perKill)) : ""}
${row("Team Name", t.teamName === true ? "ON" : "OFF")}
${row("Date & Time", `${esc(t.date)} ${esc(t.time)}`)}
<div class="mv-row">${mv(t, i)}</div>
${acts(t)}
</div>`).join("")
    : `<p class="empty">${tShowDone ? "কোনো Completed টুর্নামেন্ট নেই।" : "এই Mode-এ কোনো টুর্নামেন্ট নেই। উপরের + NEW TOURNAMENT চাপুন।"}</p>`);
}

// ক্রম: Admin যা সাজিয়েছে (order), নইলে আগের ক্রম। Player App-ও একই ক্রম মানে।
const ordV = t => (typeof t.order === "number" ? t.order : 1e12);
const rankV = t => { const n = tNoOf(t); return n === null ? 1e9 : n; };
function tModeList() { return tournaments.filter(t => t.mode === tMode && tIsDone(t) === tShowDone).sort((a, b) => rankV(a) - rankV(b) || ordV(a) - ordV(b)); }
let tView = "list";
try { tView = localStorage.getItem("thbd-tview") === "grid" ? "grid" : "list"; } catch {}
function tViewSet(v) {
  tView = v === "grid" ? "grid" : "list";
  try { localStorage.setItem("thbd-tview", tView); } catch {}
  renderTournaments();
}
async function tMove(id, dir, btn) {
  if (!need("tCreate")) return;
  const list = tModeList();
  const i = list.findIndex(t => t.id === id), j = i + Number(dir);
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await guarded(btn, async () => {
    const b = writeBatch(db);
    let n = 0;
    list.forEach((t, k) => { if (t.order !== k + 1) { b.update(doc(db, "tournaments", t.id), { order: k + 1 }); n++; } });
    if (n) await b.commit();
    toast("ক্রম বদলেছে ✓");
  });
}

/* =====================================================================
   LOGS — ক্যাটাগরি বক্স, Owner-এর HIDE / DELETE
   ===================================================================== */
const LOG_CATS = [
  ["request", "REQUEST LOGS"], ["player", "PLAYER LOGS"], ["tournament", "TOURNAMENT LOGS"],
  ["settings", "SETTINGS LOGS"], ["moderator", "MODERATOR LOGS"], ["other", "OTHER LOGS"]
];
let logCat = null, logHidden = false, logItems = [];
const logSel = new Set();
function logCatOf(l) {
  const t = String(l.type || "");
  if (t === "request" || t === "request-flag") return "request";
  if (t === "purge") return /request/i.test(l.text || "") ? "request" : /player/i.test(l.text || "") ? "player" : "other";
  if (["ban", "unban", "remove", "restore", "adjust", "adjust-flag", "refund", "refer", "photo"].includes(t)) return "player";
  if (t === "tournament") return "tournament";
  if (t === "settings") return "settings";
  if (t === "moderator") return "moderator";
  return "other";
}
async function loadLogs() {
  if (!can("logs")) { $("logCats").innerHTML = ""; $("logList").innerHTML = `<p class="empty">Logs দেখার অনুমতি নেই।</p>`; return; }
  if (logCat === null) {
    $("logBar").hidden = true; $("logList").innerHTML = ""; $("logCats").hidden = false;
    $("logCats").innerHTML = LOG_CATS.map(([k, n]) => `<button class="tile small" data-key="${k}" data-logcat="${k}"><span>${n}</span></button>`).join("");
    return;
  }
  $("logCats").hidden = true; $("logBar").hidden = false;
  $("logTitle").textContent = (LOG_CATS.find(c => c[0] === logCat) || [])[1] || "";
  $("logList").innerHTML = `<p class="empty">Loading...</p>`;
  try {
    const s = await getDocs(query(collection(db, "adminLogs"), orderBy("createdAt", "desc"), limit(400)));
    logItems = s.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { $("logList").innerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; return; }
  await ensureUsers(logItems.map(l => l.uid));
  renderLogs();
}
function renderLogs() {
  const owner = isOwner();
  const all = logItems.filter(l => logCatOf(l) === logCat);
  const hiddenN = all.filter(l => l.hidden === true).length;
  const list = all.filter(l => owner && logHidden ? l.hidden === true : l.hidden !== true);
  [...logSel].forEach(id => { if (!list.some(l => l.id === id)) logSel.delete(id); });
  const tools = $("logTools");
  tools.hidden = !owner;
  const n = logSel.size;
  tools.innerHTML = owner ? `<button class="btn" data-action="logToggle">${logHidden ? "&larr; BACK TO LOGS" : `SHOW HIDDEN (${hiddenN})`}</button>
${list.length ? `<button class="btn" data-action="logSelAll">${n === list.length ? "UNSELECT ALL" : "SELECT ALL"}</button>` : ""}
${n ? (logHidden ? `<button class="btn" data-action="logRestoreSel">RESTORE SELECTED (${n})</button>` : `<button class="btn" data-action="logHideSel">HIDE SELECTED (${n})</button>`) + `<button class="btn" data-action="logPurgeSel">DELETE FOREVER (${n})</button>` : ""}
${logHidden && list.length ? `<button class="btn" data-action="logPurgeAll">DELETE ALL HIDDEN (${list.length})</button>` : ""}` : "";
  $("logList").innerHTML = list.length ? list.map(l => {
    let text = l.text;
    if (!text) {
      if (l.type === "adjust") text = `Adjusted ${Number(l.delta || 0)} pts (${plainName(l.uid)}): ${l.reason || ""}`;
      else if (l.type === "refund") text = `Refunded ${l.amount} pts (${plainName(l.uid)})`;
      else text = String(l.type || "");
    }
    const btns = !owner ? "" : logHidden
      ? `<div class="actions"><button class="btn small-btn" data-action="logRestore" data-id="${esc(l.id)}">RESTORE</button><button class="btn small-btn" data-action="logPurgeAsk" data-id="${esc(l.id)}">DELETE FOREVER</button></div>`
      : `<div class="actions"><button class="btn small-btn" data-action="logHide" data-id="${esc(l.id)}">HIDE</button></div>`;
    return `<div class="log-item">${owner ? `<label class="check log-sel"><input type="checkbox" data-logsel="${esc(l.id)}" ${logSel.has(l.id) ? "checked" : ""}> SELECT</label>` : ""}<b>${esc(String(l.type || "").toUpperCase())}</b> — ${esc(text)}
<span class="muted">${esc(l.byName || l.by || "")} · ${esc(fmtDate(l.createdAt))}</span>${btns}</div>`;
  }).join("") : `<p class="empty">${logHidden ? "কোনো Hidden Log নেই।" : "এখনো কিছু নেই।"}</p>`;
}

document.addEventListener("change", e => {
  const t = e.target;
  if (t && t.dataset && t.dataset.logsel !== undefined) {
    if (t.checked) logSel.add(t.dataset.logsel); else logSel.delete(t.dataset.logsel);
    renderLogs();
  }
});
function logVisibleIds() {
  return logItems.filter(l => logCatOf(l) === logCat && (logHidden ? l.hidden === true : l.hidden !== true)).map(l => l.id);
}
function logSelAll() {
  const ids = logVisibleIds();
  if (logSel.size === ids.length) logSel.clear(); else ids.forEach(i => logSel.add(i));
  renderLogs();
}
async function logBulkHide(v, btn) {
  if (!isOwner() || !logSel.size) return;
  await guarded(btn, async () => {
    const ids = [...logSel];
    for (let i = 0; i < ids.length; i += 400) {
      const b = writeBatch(db);
      ids.slice(i, i + 400).forEach(x => b.update(doc(db, "adminLogs", x), { hidden: v }));
      await b.commit();
    }
    logItems.forEach(l => { if (logSel.has(l.id)) l.hidden = v; });
    logSel.clear(); renderLogs(); toast(v ? "Hidden ✓" : "Restored ✓");
  });
}
function logPurgeSelAsk() {
  if (!isOwner() || !logSel.size) return;
  tickModal("DELETE SELECTED LOGS", `<p class="danger-note">${logSel.size}টা Log স্থায়ীভাবে মুছে যাবে। কোনো সারাংশ Log রাখা হবে না।</p>`, "logPurgeSelYes", {});
}
async function logPurgeSelYes(btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    const ids = [...logSel];
    for (let i = 0; i < ids.length; i += 400) {
      const b = writeBatch(db);
      ids.slice(i, i + 400).forEach(x => b.delete(doc(db, "adminLogs", x)));
      await b.commit();
    }
    logItems = logItems.filter(l => !logSel.has(l.id));
    logSel.clear(); closeModal(); renderLogs(); toast("Deleted ✓");
  });
}
async function logSetHidden(id, v, btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    await updateDoc(doc(db, "adminLogs", id), { hidden: v });
    const l = logItems.find(x => x.id === id); if (l) l.hidden = v;
    renderLogs();
  });
}
function logPurgeAsk(id) {
  if (!isOwner()) return;
  tickModal("DELETE LOG FOREVER", `<p class="danger-note">এই Log স্থায়ীভাবে মুছে যাবে। কোনো সারাংশ Log রাখা হবে না।</p>`, "logPurgeYes", { id });
}
async function logPurgeYes(id, btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    await deleteDoc(doc(db, "adminLogs", id));
    logItems = logItems.filter(x => x.id !== id);
    closeModal(); renderLogs(); toast("Deleted ✓");
  });
}
function logPurgeAll() {
  if (!isOwner()) return;
  const n = logItems.filter(l => logCatOf(l) === logCat && l.hidden === true).length;
  tickModal("DELETE ALL HIDDEN LOGS", `<p class="danger-note">${n}টা Hidden Log স্থায়ীভাবে মুছে যাবে। কোনো সারাংশ Log রাখা হবে না।</p>`, "logPurgeAllYes", {});
}
async function logPurgeAllYes(btn) {
  if (!isOwner()) return;
  await guarded(btn, async () => {
    const ids = logItems.filter(l => logCatOf(l) === logCat && l.hidden === true).map(l => l.id);
    for (let i = 0; i < ids.length; i += 400) {
      const b = writeBatch(db);
      ids.slice(i, i + 400).forEach(x => b.delete(doc(db, "adminLogs", x)));
      await b.commit();
    }
    logItems = logItems.filter(l => !ids.includes(l.id));
    closeModal(); renderLogs(); toast("Deleted ✓");
  });
}

/* =====================================================================
   REFER (কে কাকে Refer করেছে) — বোনাস হাতে ADJUST POINTS দিয়ে দিন
   ===================================================================== */
async function loadRefer() {
  if (!can("pRefer")) { $("referList").innerHTML = `<p class="empty">অনুমতি নেই।</p>`; return; }
  $("referList").innerHTML = `<p class="empty">Loading...</p>`;
  let list = [];
  try {
    const s = await getDocs(query(collection(db, "users"), orderBy("referredBy"), limit(100)));
    list = s.docs.map(d => ({ uid: d.id, ...d.data() })).filter(u => u.referredBy);
  } catch (e) { $("referList").innerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; return; }
  list.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  list.forEach(u => userCache.set(u.uid, u));
  await ensureUsers(list.map(u => u.referredBy));
  const reqs = await Promise.all(list.map(u =>
    getDocs(query(collection(db, "walletRequests"), where("uid", "==", u.uid))).then(s => s.docs.map(d => d.data()).filter(r => r.type !== "withdraw").sort((a, b) => ms(b.createdAt) - ms(a.createdAt))).catch(() => [])));
  $("referCount").textContent = `(${list.length})`;
  $("referList").innerHTML = list.length ? list.map((u, i) => `<div class="card">
<div class="card-head"><strong>${esc(u.username)}</strong><span class="tag${u.referBonusDone ? " solid" : ""}">${u.referBonusDone ? "BONUS DONE" : "PENDING"}</span></div>
${row("Referred by", esc(plainName(u.referredBy)))}
${row("Joined", esc(fmtDate(u.createdAt)))}
<h3 style="font-size:12px;margin:10px 0 0">ADD POINT REQUESTS</h3>
${reqs[i].length ? reqs[i].map(r => row(`${esc(r.amount)} Pts · ${esc(r.method)}`, `<span class="tag">${esc(String(r.status || "pending").toUpperCase())}</span>`)).join("") : `<p class="hint">এখনো কোনো Add Point রিকোয়েস্ট নেই।</p>`}
<div class="actions"><button class="btn" data-action="referBonus" data-id="${esc(u.uid)}">${u.referBonusDone ? "UNDO BONUS DONE" : "BONUS DONE ✓"}</button></div>
</div>`).join("") : `<p class="empty">কেউ এখনো Referral Code দিয়ে Register করেনি।</p>`;
}
function referBonusAsk(uid) {
  const u = userCache.get(uid) || {};
  tickModal(u.referBonusDone ? "UNDO BONUS DONE" : "BONUS DONE", `<p>${esc(u.username)}-এর Refer বোনাস ${u.referBonusDone ? "আবার Pending করবেন?" : "দেওয়া হয়ে গেছে বলে চিহ্নিত করবেন?"}</p><p class="hint">বোনাস Points আপনি PLAYERS → ADJUST POINTS দিয়ে হাতে দেবেন।</p>`, "referBonusYes", { id: uid });
}
async function referBonusYes(uid, btn) {
  if (!need("pRefer")) return;
  await guarded(btn, async () => {
    const u = userCache.get(uid) || {};
    const v = !(u.referBonusDone === true);
    const b = writeBatch(db);
    b.update(doc(db, "users", uid), { referBonusDone: v });
    b.set(logRef(), logData("refer", `Refer bonus ${v ? "marked done" : "unmarked"} for ${plainName(uid)}`, { uid }));
    await b.commit();
    closeModal(); toast("Saved ✓"); loadRefer();
  });
}
async function sSaveRefer(btn) {
  if (!need("sRefer")) return;
  $("sReferErr").textContent = "";
  const referUrl = urlField("sReferUrl", "sReferErr", "Download URL"); if (referUrl === null) return;
  const referOn = $("sReferOn").checked;
  const referText = $("sReferText").value.trim().slice(0, 60);
  await guarded(btn, () => saveSettingsDoc("public", { referOn, referText, referUrl }, { merge: true },
    `Refer & Earn ${referOn ? "ON" : "OFF"}`, "Refer settings saved ✓"));
}

/* =====================================================================
   MESSAGES (Notification: সবাইকে বা বাছাই করা প্লেয়ারকে; Reply শুধু অনুমতি দিলে)
   ===================================================================== */
let msgs = [], msgReplies = [];
const msgSel = new Set();
function listenMessages() {
  if (!(can("mSend") || can("mReply") || can("mDelete"))) return;
  unsubs.push(onSnapshot(query(collection(db, "notifications"), orderBy("createdAt", "desc"), limit(100)), snap => {
    msgs = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(m => m.kind === "msg");
    renderMessages();
  }, e => console.warn("notifications", e)));
  unsubs.push(onSnapshot(query(collection(db, "msgReplies"), orderBy("createdAt", "desc"), limit(200)), snap => {
    msgReplies = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderMessages();
    if ($("thrBox")) renderThread(openThread);
  }, e => console.warn("msgReplies", e)));
}
function unreadThreads() {
  const seen = new Set(), pending = new Set();
  msgReplies.forEach(r => {           // নতুন থেকে পুরনো ক্রমে
    const k = r.nid + "|" + r.uid;
    if (seen.has(k)) return;
    seen.add(k);
    if (r.from === "player") pending.add(r.nid);
  });
  return pending;
}
function renderMessages() {
  const pend = unreadThreads();
  const n = msgs.filter(m => pend.has(m.id)).length;
  $("msgBadge").textContent = n; $("msgBadge").hidden = n === 0;
  if ($("view-messages").hidden) return;
  [...msgSel].forEach(id => { if (!msgs.some(m => m.id === id)) msgSel.delete(id); });
  const cd = can("mDelete"), cs = can("mSend"), cr = can("mReply");
  const nSel = msgSel.size;
  const tools = cd ? `<div class="actions">
<button class="btn" data-action="msgSelAll">${nSel && nSel === msgs.length ? "UNSELECT ALL" : "SELECT ALL"}</button>
${nSel ? `<button class="btn" data-action="msgDelSel">DELETE SELECTED (${nSel})</button>` : ""}
<button class="btn" data-action="msgCleanAsk">🧹 DELETE OLD MESSAGES</button></div>` : "";
  $("msgList").innerHTML = tools + (msgs.length ? msgs.map(m => {
    const cnt = msgReplies.filter(r => r.nid === m.id).length;
    const exp = m.expiresAt ? ms(m.expiresAt) : 0;
    return `<div class="card">
${cd ? `<label class="check log-sel"><input type="checkbox" data-msgsel="${esc(m.id)}" ${msgSel.has(m.id) ? "checked" : ""}> SELECT</label>` : ""}
<div class="card-head"><strong>${esc(m.title)}</strong><span class="tag">${m.to === "all" ? "ALL" : esc(plainName(m.to))}</span></div>
<p style="white-space:pre-wrap">${esc(m.text)}</p>
${row("Sent", esc(fmtDate(m.createdAt)) + (m.byName ? " · " + esc(m.byName) : ""))}
${row("Reply Allow", m.replyAllowed === true ? "ON" : "OFF")}
${exp ? row("Auto-remove", exp <= Date.now() ? "মেয়াদ শেষ (প্লেয়ার আর দেখছে না)" : esc(fmtDate(m.expiresAt))) : ""}
<div class="actions">
<button class="btn" data-action="msgThread" data-id="${esc(m.id)}">REPLIES (${cnt})${pend.has(m.id) ? " ●" : ""}</button>
${cs ? `<button class="btn" data-action="msgToggle" data-id="${esc(m.id)}">REPLY ${m.replyAllowed === true ? "OFF" : "ON"}</button>` : ""}
${cd ? `<button class="btn" data-action="msgDelAsk" data-id="${esc(m.id)}">DELETE</button>` : ""}
</div></div>`;
  }).join("") : `<p class="empty">কোনো মেসেজ পাঠানো হয়নি।</p>`);
}
async function msgNew() {
  if (!need("mSend")) return;
  if (!usersLoaded) await loadUsers();
  const list = users.filter(u => u.hidden !== true && u.banned !== true);
  openModal(`<h3>NEW MESSAGE</h3>
<label for="mgTitle">Title</label><input id="mgTitle" maxlength="80" placeholder="যেমন: Match Update">
<label for="mgText">Message</label><textarea id="mgText" maxlength="1000"></textarea>
<label>Recipients</label>
<label class="check"><input type="radio" name="mgTo" value="all" checked> ALL PLAYERS</label>
<label class="check"><input type="radio" name="mgTo" value="sel"> SELECT PLAYERS</label>
<div id="mgSel" hidden>
<input id="mgSearch" type="search" placeholder="Search username...">
<div class="sel-list" id="mgList">${list.map(u => `<label class="check" data-s="${esc(String(u.username).toLowerCase())}"><input type="checkbox" class="mg-u" value="${esc(u.uid)}"> ${esc(u.username)}</label>`).join("") || `<p class="hint">কোনো প্লেয়ার নেই।</p>`}</div>
</div>
<label class="check tick"><input type="checkbox" id="mgReply"> Reply Allow (প্লেয়ার উত্তর দিতে পারবে)</label>
<label for="mgExp">মেসেজ কতদিন থাকবে (এরপর প্লেয়ার আর দেখবে না)</label>
<select id="mgExp"><option value="0">সবসময় (নিজে মুছলে তবেই যাবে)</option><option value="1">১ দিন</option><option value="3">৩ দিন</option><option value="7">৭ দিন</option><option value="30">৩০ দিন</option></select>
<p class="form-error" id="mgErr" role="alert"></p>
<div class="modal-actions"><button class="btn" data-action="closeModal">CANCEL</button><button class="btn solid" data-action="msgSend">SEND</button></div>`);
}
document.addEventListener("change", e => {
  if (e.target && e.target.name === "mgTo") $("mgSel").hidden = e.target.value !== "sel";
});
document.addEventListener("input", e => {
  if (e.target && e.target.id === "mgSearch") {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll("#mgList [data-s]").forEach(l => { l.hidden = !!q && !l.dataset.s.includes(q); });
  }
});
async function msgSend(btn) {
  if (!need("mSend")) return;
  const title = $("mgTitle").value.trim(), text = $("mgText").value.trim();
  const sel = document.querySelector('input[name="mgTo"]:checked').value === "sel";
  const uids = sel ? [...document.querySelectorAll(".mg-u:checked")].map(x => x.value) : ["all"];
  if (!title || !text) { $("mgErr").textContent = "Title ও Message দুটোই লিখুন।"; return; }
  if (!uids.length) { $("mgErr").textContent = "কমপক্ষে একজন প্লেয়ার বাছাই করুন।"; return; }
  const replyAllowed = $("mgReply").checked;
  const expDays = Number($("mgExp").value) || 0;
  await guarded(btn, async () => {
    for (let i = 0; i < uids.length; i += 200) {
      const b = writeBatch(db);
      uids.slice(i, i + 200).forEach(to => b.set(doc(collection(db, "notifications")), {
        to, title, text, kind: "msg", replyAllowed, by: me.uid, byName: myName, createdAt: serverTimestamp(),
        ...(expDays > 0 ? { expiresAt: Timestamp.fromMillis(Date.now() + expDays * 86400000) } : {})
      }));
      await b.commit();
    }
    await setDoc(logRef(), logData("message", `Sent message "${title}" to ${sel ? uids.length + " player(s)" : "ALL players"}`));
    closeModal(); toast("Sent ✓");
  });
}

document.addEventListener("change", e => {
  const t = e.target;
  if (t && t.dataset && t.dataset.msgsel !== undefined) {
    if (t.checked) msgSel.add(t.dataset.msgsel); else msgSel.delete(t.dataset.msgsel);
    renderMessages();
  }
});
function msgSelAll() {
  if (msgSel.size === msgs.length) msgSel.clear(); else msgs.forEach(m => msgSel.add(m.id));
  renderMessages();
}
function msgDelSelAsk() {
  if (!need("mDelete") || !msgSel.size) return;
  tickModal("DELETE SELECTED MESSAGES", `<p>${msgSel.size}টা মেসেজ ও তাদের সব Reply স্থায়ীভাবে মুছে যাবে।</p>`, "msgDelSelYes", {});
}
async function deleteNotifs(ids) {
  for (const id of ids) {
    const rs = await getDocs(query(collection(db, "msgReplies"), where("nid", "==", id)));
    const b = writeBatch(db);
    rs.docs.forEach(d => b.delete(d.ref));
    b.delete(doc(db, "notifications", id));
    await b.commit();
  }
}
async function msgDelSelYes(btn) {
  if (!need("mDelete")) return;
  await guarded(btn, async () => {
    const ids = [...msgSel];
    await deleteNotifs(ids);
    await setDoc(logRef(), logData("message", `Deleted ${ids.length} message(s)`));
    msgSel.clear(); closeModal(); toast("Deleted ✓");
  });
}
function msgCleanAsk() {
  if (!need("mDelete")) return;
  tickModal("DELETE OLD MESSAGES", `<p>কোন মেসেজগুলো মুছবেন? (Room ID ও Request-এর অটো মেসেজও ধরা হবে)</p>
<select id="clnWhat">
<option value="expired">শুধু মেয়াদ-শেষ (Auto-remove পেরোনো) মেসেজ</option>
<option value="1">১ দিনের পুরনো</option>
<option value="7">৭ দিনের পুরনো</option>
<option value="30">৩০ দিনের পুরনো</option>
<option value="all">সব মেসেজ</option></select>
<p class="danger-note">স্থায়ীভাবে মুছে যাবে, ফেরানো যাবে না।</p>`, "msgCleanYes", {});
}
async function msgCleanYes(btn) {
  if (!need("mDelete")) return;
  const w = $("clnWhat").value;
  await guarded(btn, async () => {
    let q;
    if (w === "expired") q = query(collection(db, "notifications"), where("expiresAt", "<=", Timestamp.fromMillis(Date.now())), limit(400));
    else if (w === "all") q = query(collection(db, "notifications"), limit(400));
    else q = query(collection(db, "notifications"), where("createdAt", "<=", Timestamp.fromMillis(Date.now() - Number(w) * 86400000)), limit(400));
    const snap = await getDocs(q);
    const ids = snap.docs.map(d => d.id);
    await deleteNotifs(ids);
    await setDoc(logRef(), logData("message", `Cleaned ${ids.length} old message(s) (${w})`));
    msgSel.clear(); closeModal(); toast(ids.length ? `${ids.length}টা মুছেছে ✓ (বাকি থাকলে আবার চাপুন)` : "মোছার মতো কিছু নেই");
  });
}
async function msgToggle(id, btn) {
  if (!need("mSend")) return;
  const m = msgs.find(x => x.id === id); if (!m) return;
  await guarded(btn, () => updateDoc(doc(db, "notifications", id), { replyAllowed: m.replyAllowed !== true }));
}
function msgDelAsk(id) {
  const m = msgs.find(x => x.id === id); if (!m) return;
  tickModal("DELETE MESSAGE", `<p>"${esc(m.title)}" ও এর সব Reply মুছে যাবে।</p>`, "msgDelYes", { id });
}
async function msgDelYes(id, btn) {
  if (!need("mDelete")) return;
  await guarded(btn, async () => {
    const rs = await getDocs(query(collection(db, "msgReplies"), where("nid", "==", id)));
    const b = writeBatch(db);
    rs.docs.forEach(d => b.delete(d.ref));
    b.delete(doc(db, "notifications", id));
    b.set(logRef(), logData("message", `Deleted message "${(msgs.find(x => x.id === id) || {}).title || id}"`));
    await b.commit();
    closeModal(); toast("Deleted ✓");
  });
}
let openThread = null;
async function msgThread(id) {
  const m = msgs.find(x => x.id === id); if (!m) return;
  openThread = id;
  await ensureUsers(msgReplies.filter(r => r.nid === id).map(r => r.uid).concat(m.to === "all" ? [] : [m.to]));
  openModal(`<div id="thrBox"></div>`);
  renderThread(id);
}
function renderThread(id) {
  const m = msgs.find(x => x.id === id); const box = $("thrBox");
  if (!m || !box) return;
  const rs = msgReplies.filter(r => r.nid === id).sort((a, b) => ms(a.createdAt) - ms(b.createdAt));
  const uids = [...new Set((m.to === "all" ? [] : [m.to]).concat(rs.map(r => r.uid)))];
  const keep = {};
  box.querySelectorAll("textarea[data-ruid]").forEach(t => { keep[t.dataset.ruid] = t.value; });
  box.innerHTML = `<h3>${esc(m.title)}</h3><p class="hint">Reply Allow: <b>${m.replyAllowed === true ? "ON" : "OFF"}</b></p>
${uids.length ? uids.map(u => `<div class="thread"><strong>${esc(plainName(u))}</strong>
${rs.filter(r => r.uid === u).map(r => `<div class="bubble ${r.from === "admin" ? "admin" : ""}">${esc(r.text)}<span class="muted">${r.from === "admin" ? esc(r.by === me.uid ? "You" : "Admin") : esc(plainName(u))} · ${esc(fmtDate(r.createdAt))}</span></div>`).join("") || `<p class="hint">এখনো Reply নেই।</p>`}
${m.replyAllowed === true && can("mReply") ? `<textarea data-ruid="${esc(u)}" maxlength="500" placeholder="Reply...">${esc(keep[u] || "")}</textarea><div class="actions"><button class="btn solid small-btn" data-action="msgReply" data-id="${esc(id)}" data-uid="${esc(u)}">SEND REPLY</button></div>` : ""}</div>`).join("") : `<p class="empty">এখনো কেউ Reply দেয়নি।</p>`}
<div class="modal-actions"><button class="btn solid" data-action="closeModal">CLOSE</button></div>`;
}
async function msgReply(id, uid, btn) {
  if (!need("mReply")) return;
  const t = document.querySelector(`#thrBox textarea[data-ruid="${CSS.escape(uid)}"]`);
  const text = t ? t.value.trim() : "";
  if (!text) return;
  await guarded(btn, async () => {
    await setDoc(doc(collection(db, "msgReplies")), { nid: id, uid, from: "admin", text: text.slice(0, 500), by: me.uid, createdAt: serverTimestamp() });
    if (t) t.value = "";
  });
}

/* =====================================================================
   LEADERBOARD (হাতে দেওয়া ডেটা; Player App-এ ON/OFF)
   ===================================================================== */
let lbTab = "top", lbTop = [], lbWin = [];
function renderLbSwitch() {
  const on = appS.leaderboardOn === true;
  $("lbSwitch").innerHTML = `<h2>LEADERBOARD</h2><p class="muted">ON করলে Player App-এর Profile-এ LEADERBOARD বাটন আসবে।</p>
<label class="check"><input type="checkbox" id="lbOn" ${on ? "checked" : ""}> ON (প্লেয়ারদের দেখাবে)</label>
<button class="btn solid wide" data-action="lbSaveOn">SAVE</button>`;
}
async function lbSaveOn(btn) {
  if (!need("lbManage")) return;
  const v = $("lbOn").checked;
  await guarded(btn, () => saveSettingsDoc("app", { leaderboardOn: v }, { merge: true }, `Leaderboard ${v ? "ON" : "OFF"}`, v ? "Leaderboard ON ✓" : "Leaderboard OFF ✓"));
}
async function loadLb() {
  renderLbSwitch();
  $("lbList").innerHTML = `<p class="empty">Loading...</p>`;
  try {
    const [t, w] = await Promise.all([getDocs(collection(db, "topPlayers")), getDocs(collection(db, "winners"))]);
    lbTop = t.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    lbWin = w.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => Number(b.wins || 0) - Number(a.wins || 0));
  } catch (e) { $("lbList").innerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; return; }
  renderLb();
}
function renderLb() {
  $("lbTitle").textContent = lbTab === "top" ? "TOP PLAYERS" : "WINNERS";
  const list = lbTab === "top" ? lbTop : lbWin;
  $("lbList").innerHTML = list.length ? list.map(p => {
    const img = safeHttps(p.photo);
    return `<div class="card${p.enabled === false ? " dim" : ""}">
<div class="card-head"><strong>${esc(p.name)}</strong><span class="tag">${lbTab === "top" ? `♥ ${esc(p.likesCount || 0)}` : `${esc(p.wins || 0)} WINS`}${p.enabled === false ? " · OFF" : ""}</span></div>
${lbTab === "top" && img ? `<img class="lb-thumb" src="${esc(img)}" alt="" referrerpolicy="no-referrer">` : ""}
${(Array.isArray(p.fields) ? p.fields : []).map(f => row(esc(f.label), esc(f.value))).join("")}
<div class="actions"><button class="btn" data-action="lbEdit" data-id="${esc(p.id)}">EDIT</button><button class="btn" data-action="lbDelAsk" data-id="${esc(p.id)}">DELETE</button></div>
</div>`;
  }).join("") : `<p class="empty">কিছু নেই। + ADD চাপুন।</p>`;
}
document.querySelectorAll("#lbTabs .seg-btn").forEach(b => {
  b.onclick = () => {
    lbTab = b.dataset.lbtab;
    document.querySelectorAll("#lbTabs .seg-btn").forEach(x => x.classList.toggle("active", x === b));
    renderLb();
  };
});
const lbFieldRow = (l, v) => `<div class="rw-row"><input class="lb-l" maxlength="30" placeholder="Label (যেমন Age)" value="${esc(l)}"><input class="lb-v" maxlength="80" placeholder="Value" value="${esc(v)}"><button type="button" class="btn" data-action="lbFieldDel">✕</button></div>`;
function lbForm(id) {
  if (!need("lbManage")) return;
  const top = lbTab === "top";
  const p = id ? (top ? lbTop : lbWin).find(x => x.id === id) : null;
  if (id && !p) return;
  const d = p || { name: "", photo: "", wins: 0, order: lbTop.length + 1, enabled: true, fields: [] };
  openModal(`<h3>${p ? "EDIT" : "ADD"} ${top ? "TOP PLAYER" : "WINNER"}</h3>
<label for="lbName">Name</label><input id="lbName" maxlength="40" value="${esc(d.name)}">
${top ? `<label for="lbPhoto">Photo URL (https)</label><input id="lbPhoto" value="${esc(d.photo)}" placeholder="https://...">
<label for="lbOrder">Order (ছোট সংখ্যা আগে)</label><input id="lbOrder" type="number" value="${esc(d.order ?? 0)}">`
    : `<label for="lbWins">Wins</label><input id="lbWins" type="number" min="0" value="${esc(d.wins ?? 0)}">`}
<label>Fields</label>
<div id="lbFields" class="lb-fields">${(d.fields || []).map(f => lbFieldRow(f.label, f.value)).join("")}</div>
<div class="actions"><button type="button" class="btn" data-action="lbFieldAdd">+ ADD NEW FIELD</button></div>
<label class="check"><input type="checkbox" id="lbEn" ${d.enabled === false ? "" : "checked"}> Enabled (প্লেয়ারদের দেখাবে)</label>
<p class="form-error" id="lbErr" role="alert"></p>
<div class="modal-actions"><button class="btn" data-action="closeModal">CANCEL</button><button class="btn solid" data-action="lbSave" data-id="${esc(id || "")}">SAVE</button></div>`);
}
async function lbSave(id, btn) {
  if (!need("lbManage")) return;
  const top = lbTab === "top";
  const name = $("lbName").value.trim();
  if (name.length < 2) { $("lbErr").textContent = "নাম লিখুন।"; return; }
  const fields = [...document.querySelectorAll("#lbFields .rw-row")].map(r => ({ label: r.querySelector(".lb-l").value.trim(), value: r.querySelector(".lb-v").value.trim() })).filter(f => f.label);
  const data = { name, fields, enabled: $("lbEn").checked };
  if (top) {
    const photo = $("lbPhoto").value.trim();
    if (photo && !safeHttps(photo)) { $("lbErr").textContent = "ছবির লিংক https:// দিয়ে শুরু হতে হবে।"; return; }
    data.photo = photo; data.order = Number($("lbOrder").value) || 0;
  } else {
    const w = Number($("lbWins").value);
    if (!Number.isInteger(w) || w < 0) { $("lbErr").textContent = "Wins পূর্ণ সংখ্যা হতে হবে।"; return; }
    data.wins = w;
  }
  const col = top ? "topPlayers" : "winners";
  await guarded(btn, async () => {
    const b = writeBatch(db);
    if (id) b.update(doc(db, col, id), data);
    else b.set(doc(collection(db, col)), top ? { ...data, likesCount: 0, createdAt: serverTimestamp() } : { ...data, createdAt: serverTimestamp() });
    b.set(logRef(), logData("settings", `${id ? "Edited" : "Added"} ${top ? "top player" : "winner"} "${name}"`));
    await b.commit();
    closeModal(); toast("Saved ✓"); loadLb();
  });
}
function lbDelAsk(id) {
  const p = (lbTab === "top" ? lbTop : lbWin).find(x => x.id === id); if (!p) return;
  tickModal("DELETE", `<p>"${esc(p.name)}" মুছে যাবে।</p>`, "lbDelYes", { id });
}
async function lbDelYes(id, btn) {
  if (!need("lbManage")) return;
  await guarded(btn, async () => {
    const b = writeBatch(db);
    b.delete(doc(db, lbTab === "top" ? "topPlayers" : "winners", id));
    b.set(logRef(), logData("settings", `Deleted ${lbTab === "top" ? "top player" : "winner"}`));
    await b.commit();
    closeModal(); toast("Deleted ✓"); loadLb();
  });
}


/* =====================================================================
   APP COLORS (Admin ঠিক করে → Player App ও Admin Panel-এ বদলায়)
   ===================================================================== */
/* ---------- ADMIN PANEL TEXT: Admin Panel-এর যেকোনো লেখা নিজের মতো বদলানো (প্রতি লাইনে: পুরনো লেখা = নতুন লেখা) ---------- */
function adminTextPanel(pub) {
  const list = Array.isArray(pub.adminText) ? pub.adminText : [];
  return `<div class="panel">
<h2>ADMIN PANEL TEXT</h2>
<p class="muted">Admin Panel-এ যে লেখা যেমন দেখাচ্ছে, সেটা বদলাতে প্রতি লাইনে লিখুন: <b>পুরনো লেখা = নতুন লেখা</b> (যেমন <b>REQUESTS = অনুরোধ</b>)। বড়/ছোট হাতের অক্ষর আলাদা ধরা হয় না। SAVE চাপলে সবার Admin Panel-এ বদলায়। (Player App-এর লেখা বদলাতে APP TEXT ব্যবহার করুন।)</p>
<textarea id="sAdmTx" style="min-height:140px" maxlength="8000" placeholder="REQUESTS = অনুরোধ">${esc(list.join("\n"))}</textarea>
<p class="form-error" id="sAdmTxErr" role="alert"></p>
<button class="btn solid wide" data-action="sSaveAdminText">SAVE ADMIN PANEL TEXT</button>
</div>`;
}
function parseAdminText(lines) {
  const m = new Map();
  (Array.isArray(lines) ? lines : []).forEach(l => {
    const i = String(l).indexOf("=");
    if (i < 1) return;
    const k = String(l).slice(0, i).trim().replace(/\s+/g, " ").toUpperCase(), v = String(l).slice(i + 1).trim();
    if (k && v) m.set(k, v);
  });
  return m;
}
async function sSaveAdminText(btn) {
  if (!need("appText")) return;
  const lines = $("sAdmTx").value.split("\n").map(x => x.trim()).filter(Boolean);
  if (lines.length > 200) { $("sAdmTxErr").textContent = "সর্বোচ্চ ২০০ লাইন।"; return; }
  if (lines.some(l => l.indexOf("=") < 1 || l.length > 200)) { $("sAdmTxErr").textContent = "প্রতি লাইনে 'পুরনো = নতুন' হতে হবে (সর্বোচ্চ ২০০ অক্ষর)।"; return; }
  await guarded(btn, async () => {
    await saveSettingsDoc("public", { adminText: lines }, { merge: true }, `Saved admin panel text (${lines.length})`, "Saved ✓");
    adminTx = parseAdminText(lines); applyLangAll();
  });
}
function colorsPanel(pub) {
  const c = normalizeColors(pub.colors);
  const inp = (id, v) => `<input type="color" id="${id}" value="${esc(v)}" class="cpick">`;
  const fgSel = (id, v) => `<select id="${id}" class="cpick fgsel"><option value="#000000" ${v === "#000000" ? "selected" : ""}>লেখা: কালো</option><option value="#ffffff" ${v === "#ffffff" ? "selected" : ""}>লেখা: সাদা</option></select>`;
  const themeBlock = (th, pre, title) => `<h3 style="font-size:12px;margin-top:14px">${title}</h3>
<div class="cgrid"><span>Accent ১ (লিংক/লেবেল/ফোকাস)</span>${inp(pre + "A0", c[th][0])}<span>Accent ২ (বর্ডার)</span>${inp(pre + "A1", c[th][1])}<span>Accent ৩</span>${inp(pre + "A2", c[th][2])}</div>
<div class="cgrid">${UI_ROLES.map(([k, label, fk]) => `<span>${esc(label)}</span><div class="cpair">${inp(pre + "_" + k, c.ui[th][k])}${fk ? fgSel(pre + "_" + fk, c.ui[th][fk]) : ""}</div>`).join("")}</div>`;
  return `<div class="panel">
<h2>APP COLORS</h2>
<p class="muted">কোনো Gradient নেই — প্রতিটা বাটন ও ট্যাবের Fill রং আপনি আলাদা করে ঠিক করবেন। বাটনের ভেতরের লেখা শুধু কালো বা সাদা (Dark/Light থিমের জন্য আলাদা সেট, তাই থিম বদলালেও লেখা পড়া যাবে)। রং বাছলেই এই Admin Panel-এ সাথে সাথে দেখা যায়; SAVE চাপলে সবার অ্যাপে বদলায়। ঠিক না লাগলে RESET।</p>
<label>তৈরি রঙের সেট (Preset) — চাপলে সব রং সেট হয়ে যায়, তারপর নিজে বদলাতে পারবেন</label>
<div class="actions">${Object.keys(PRESETS).map(n => `<button type="button" class="btn small-btn" data-action="colPreset" data-name="${esc(n)}">${esc(n)}</button>`).join("")}</div>
${themeBlock("dark", "colD", "DARK থিম")}
${themeBlock("light", "colL", "LIGHT থিম")}
<p class="form-error" id="sColErr" role="alert"></p>
<div class="actions"><button type="button" class="btn" data-action="colReset">RESET (ডিফল্ট রং)</button></div>
<button class="btn solid wide" data-action="sSaveColors">SAVE APP COLORS</button>
</div>`;
}
function readColors() {
  const g = id => $(id).value;
  const pay = { ...COLOR_DEFAULT.pay };
  const one = (th, pre) => {
    const o = {};
    UI_ROLES.forEach(([k, , fk]) => { o[k] = g(pre + "_" + k); if (fk) o[fk] = g(pre + "_" + fk); });
    return o;
  };
  return {
    dark: [g("colDA0"), g("colDA1"), g("colDA2")], light: [g("colLA0"), g("colLA1"), g("colLA2")],
    flat: true, pay, ui: { dark: one("dark", "colD"), light: one("light", "colL") }
  };
}
function fillColors(c) {
  c = normalizeColors(c);
  [["dark", "colD"], ["light", "colL"]].forEach(([th, pre]) => {
    [0, 1, 2].forEach(i => { $(pre + "A" + i).value = c[th][i]; });
    UI_ROLES.forEach(([k, , fk]) => { $(pre + "_" + k).value = c.ui[th][k]; if (fk) $(pre + "_" + fk).value = c.ui[th][fk]; });
  });
  applyColors(readColors());
}
document.addEventListener("input", e => {
  if (e.target && e.target.classList && e.target.classList.contains("cpick")) applyColors(readColors());
});
document.addEventListener("change", e => {
  if (e.target && e.target.classList && e.target.classList.contains("cpick")) applyColors(readColors());
});
async function sSaveColors(btn) {
  if (!need("sBrand")) return;
  const colors = normalizeColors(readColors());
  await guarded(btn, async () => {
    await saveSettingsDoc("public", { colors }, { merge: true }, "Changed app colors", "Colors saved ✓");
    try { localStorage.setItem("thbd-colors", JSON.stringify(colors)); } catch {}
  });
}
async function colReset(btn) {
  if (!need("sBrand")) return;
  fillColors({});
  await guarded(btn, async () => {
    await saveSettingsDoc("public", { colors: deleteField() }, { merge: true }, "Reset app colors", "Default colors restored ✓");
    try { localStorage.setItem("thbd-colors", "{}"); } catch {}
  });
}
function colPreset(name) {
  const p = PRESETS[name]; if (!p) return;
  const cur = readColors();
  fillColors({ dark: p.dark, light: p.light, pay: cur.pay });
}

/* =====================================================================
   Transaction ID যাচাই (Add Point রিকোয়েস্ট কার্ডে)
   ===================================================================== */
const vfVals = new Map();
function vfResultHTML(r) {
  const v = vfVals.get(r.id) || "";
  if (!v.trim()) return `<span class="muted">Transaction ID লিখুন বা PASTE করুন</span>`;
  const a = String(r.transactionId || ""), b = v.trim();
  if (a === b) return `<span class="vf-ok">✅ MATCH — হুবহু মিলেছে</span>`;
  if (a.toLowerCase() === b.toLowerCase()) return `<span class="vf-warn">⚠ অক্ষর মিলেছে, কিন্তু বড়/ছোট হাতের অক্ষর আলাদা</span>`;
  return `<span class="vf-bad">❌ NOT MATCH — মেলেনি</span>`;
}
function vfBox(r) {
  return `<div class="verify">
<label for="vf_${esc(r.id)}">Transaction ID যাচাই করুন</label>
<div class="verify-row"><input id="vf_${esc(r.id)}" class="vf-in" data-id="${esc(r.id)}" value="${esc(vfVals.get(r.id) || "")}" placeholder="Transaction ID" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="btn" data-action="vfPaste" data-id="${esc(r.id)}">PASTE</button></div>
<div class="vf-res" id="vfr_${esc(r.id)}">${vfResultHTML(r)}</div></div>`;
}
function vfUpdate(id) {
  const r = requests.find(x => x.id === id); const el = $("vfr_" + id);
  if (r && el) el.innerHTML = vfResultHTML(r);
}
document.addEventListener("input", e => {
  if (e.target && e.target.classList && e.target.classList.contains("vf-in")) { vfVals.set(e.target.dataset.id, e.target.value); vfUpdate(e.target.dataset.id); }
});
async function vfPaste(id) {
  let t = "";
  try { t = await navigator.clipboard.readText(); } catch { toast("Paste করা যায়নি — ঘরে চেপে ধরে Paste করুন।"); return; }
  vfVals.set(id, String(t || "").trim());
  const inp = $("vf_" + id); if (inp) inp.value = vfVals.get(id);
  vfUpdate(id);
}

const actions = {
  closeModal,
  vfPaste: el => vfPaste(el.dataset.id),
  sSaveAdminText: el => sSaveAdminText(el),
  sSaveColors: el => sSaveColors(el), colReset: el => colReset(el), colPreset: el => colPreset(el.dataset.name),
  badgeCat: () => badgeCat(),
  bdAdd: () => bdAdd(),
  bdDel: el => el.closest(".bd-item").remove(),
  bdSave: el => bdSave(el),
  pBadges: el => pBadges(el.dataset.id), bdUp: el => bdMove(el, -1), bdDown: el => bdMove(el, 1),
  pBadgeSave: el => pBadgeSave(el.dataset.id, el), pQbGive: el => pQbGive(el.dataset.id, el),
  pEquipSave: el => pEquipSave(el.dataset.id, el),
  pSel: el => pSelTog(el), pSelAll: el => pSelAll(el), pBulkBadge: () => pBulkBadge(), pBulkYes: el => pBulkYes(el),
  tBackModes: () => { tMode = null; tShowDone = false; renderTournaments(); },
  tDone: () => { tShowDone = !tShowDone; renderTournaments(); },
  tRestore: el => tForm(el.dataset.id, null, true),
  tView: el => tViewSet(el.dataset.v),
  tMove: el => tMove(el.dataset.id, el.dataset.dir, el),
  logBack: () => { logCat = null; logHidden = false; logSel.clear(); loadLogs(); },
  logToggle: () => { logHidden = !logHidden; logSel.clear(); renderLogs(); },
  logSelAll, logHideSel: el => logBulkHide(true, el), logRestoreSel: el => logBulkHide(false, el),
  logPurgeSel: logPurgeSelAsk, logPurgeSelYes: el => logPurgeSelYes(el),
  logHide: el => logSetHidden(el.dataset.id, true, el),
  logRestore: el => logSetHidden(el.dataset.id, false, el),
  logPurgeAsk: el => logPurgeAsk(el.dataset.id), logPurgeYes: el => logPurgeYes(el.dataset.id, el),
  logPurgeAll, logPurgeAllYes: el => logPurgeAllYes(el),
  referReload: () => loadRefer(),
  referBonus: el => referBonusAsk(el.dataset.id), referBonusYes: el => referBonusYes(el.dataset.id, el),
  sSaveRefer: el => sSaveRefer(el),
  msgNew, msgSend: el => msgSend(el),
  msgSelAll, msgDelSel: msgDelSelAsk, msgDelSelYes: el => msgDelSelYes(el), msgCleanAsk, msgCleanYes: el => msgCleanYes(el),
  msgThread: el => msgThread(el.dataset.id), msgToggle: el => msgToggle(el.dataset.id, el),
  msgDelAsk: el => msgDelAsk(el.dataset.id), msgDelYes: el => msgDelYes(el.dataset.id, el),
  msgReply: el => msgReply(el.dataset.id, el.dataset.uid, el),
  lbSaveOn: el => lbSaveOn(el), lbNew: () => lbForm(null), lbEdit: el => lbForm(el.dataset.id),
  lbSave: el => lbSave(el.dataset.id || null, el),
  lbDelAsk: el => lbDelAsk(el.dataset.id), lbDelYes: el => lbDelYes(el.dataset.id, el),
  lbFieldAdd: () => $("lbFields").insertAdjacentHTML("beforeend", lbFieldRow("", "")),
  lbFieldDel: el => el.closest(".rw-row").remove(),
  pPhoto: el => { photoTarget = el.dataset.id; $("pPhotoFile").click(); },
  pPhotoDel: el => setPlayerPhoto(el.dataset.id, "", el),
  reqAsk: el => reqAsk(el.dataset.id, el.dataset.decision),
  reqDecide: el => reqDecide(el.dataset.id, el.dataset.decision, el),
  reqHideAsk: el => reqHideAsk(el.dataset.id),
  reqHideYes: el => reqHideYes(el.dataset.id, el),
  reqRestore: el => reqRestore(el.dataset.id, el),
  reqPlayerAsk: el => reqPlayerAsk(el.dataset.id, el.dataset.hide === "1"),
  reqPlayerYes: el => reqPlayerYes(el.dataset.id, el.dataset.hide, el),
  tNew: () => tForm(null),
  tEdit: el => tForm(el.dataset.id),
  tDup: el => tForm(null, el.dataset.id),
  sTutDefault: () => { const ta = $("sTutorial"); if (ta.value.trim() && !confirm("এখনকার লেখা মুছে ডিফল্ট বসাবেন?")) return; ta.value = TUT_DEFAULT; },
  tTplLoad: () => tTplLoad(), tTplSave: el => tTplSave(el), tTplDel: el => tTplDel(el),
  tSel: el => tSelTog(el), tSelAll: el => tSelAllTog(el), tBulkDup: () => tBulkDup(), tBulkDupYes: el => tBulkDupYes(el),
  tBulkDel: () => tBulkDel(), tBulkDelYes: el => tBulkDelYes(el),
  tSave: el => tSave(el.dataset.id || null, el),
  tDelete: el => tDelete(el.dataset.id),
  tDeleteYes: el => tDeleteYes(el.dataset.id, el, el.dataset.purge),
  rwAdd,
  rwDel: el => el.closest(".rw-row").remove(),
  tRoom: el => tRoom(el.dataset.id),
  rSave: el => rSave(el.dataset.id, el),
  rClear: el => rClear(el.dataset.id, el),
  tPlayers: el => tPlayers(el.dataset.id),
  jCancel: el => jCancel(el.dataset.id),
  jCancelYes: el => jCancelYes(el.dataset.id, el),
  pReload: () => loadUsers(),
  pOpen: el => pOpen(el.dataset.id),
  pAdjust: el => pAdjust(el.dataset.id, el),
  pUnlock: el => pUnlock(el.dataset.id, el),
  pBanAsk: el => pBanAsk(el.dataset.id),
  pBanYes: el => pBanYes(el.dataset.id, el),
  pUnbanAsk: el => pUnbanAsk(el.dataset.id),
  pUnbanYes: el => pUnbanYes(el.dataset.id, el),
  pRemoveAsk: el => pRemoveAsk(el.dataset.id),
  pRemoveYes: el => pRemoveYes(el.dataset.id, el),
  pRestoreAsk: el => pRestoreAsk(el.dataset.id),
  pRestoreYes: el => pRestoreYes(el.dataset.id, el),
  pTx: el => pTx(el.dataset.id),
  pAdjList: el => pAdjList(el.dataset.id),
  adjFlag: el => adjFlag(el.dataset.id, el.dataset.uid, el.dataset.hide, el),
  adjAdminHide: el => adjAdminHide(el.dataset.id, el.dataset.uid, el.dataset.hide, el),
  adjToggleHid: el => adjToggleHid(el.dataset.uid),
  adjDelAsk: el => adjDelAsk(el.dataset.id, el.dataset.uid),
  adjDelYes: el => adjDelYes(el.dataset.id, el.dataset.uid, el),
  goHome, arrangeToggle: el => arrangeToggle(el), setBack, sSaveName: el => sSaveName(el),
  reqPurgeAsk: el => reqPurgeAsk(el.dataset.id), reqPurgeYes: el => reqPurgeYes(el.dataset.id, el),
  reqPurgeAll, reqPurgeAllYes: el => reqPurgeAllYes(el),
  pPurgeAsk: el => pPurgeAsk(el.dataset.id), pPurgeYes: el => pPurgeYes(el.dataset.id, el),
  pPurgeAll, pPurgeAllYes: el => pPurgeAllYes(el),
  sSavePublic: el => sSavePublic(el),
  tvAdd: () => $("tvList").insertAdjacentHTML("beforeend", tvRow({})), tvDel: el => el.closest(".tv-item").remove(), tvUp: el => tvMove(el, -1), tvDown: el => tvMove(el, 1),
  sSaveTv: el => sSaveTv(el), sSaveBd: el => sSaveBd(el),
  sSaveMaint: el => sSaveMaint(el),
  sSaveVer: el => sSaveVer(el),
  sSaveApp: el => sSaveApp(el),
  gmAdd, gmDel: el => gmDel(el), gmUp: el => gmMove(el, -1), gmDown: el => gmMove(el, 1),
  sSaveModes: el => sSaveModes(el),
  cmAdd, cmDel: el => cmDel(el),
  sSaveCommunity: el => sSaveCommunity(el),
  sSavePopup: el => sSavePopup(el),
  sSavePay: el => sSavePay(el),
  txResetAll, txDefault: el => txDefault(el),
  sSaveText: el => sSaveText(el),
  lReload: () => loadLogs(),
  mNew: () => mForm(null),
  mEdit: el => mForm(el.dataset.id),
  mSave: el => mSave(el.dataset.id || null, el),
  mRemoveAsk: el => mRemoveAsk(el.dataset.id),
  mRemoveYes: el => mRemoveYes(el.dataset.id, el)
};

document.addEventListener("click", e => {
  const el = e.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el);
});

/* =====================================================================
   ভাষা বাটন (🌐) — English ↔ বাংলা (Best effort: পরিচিত লেখাগুলো বদলায়)
   ===================================================================== */
const LANG_KEY = "thbd-admin-lang";
let lang = "en";
try { lang = localStorage.getItem(LANG_KEY) === "bn" ? "bn" : "en"; } catch {}
const BN_DICT = {
  "ADMIN LOGIN": "অ্যাডমিন লগইন", "EMAIL": "ইমেইল", "PASSWORD": "পাসওয়ার্ড", "LOGIN": "লগইন", "LOGOUT": "লগআউট", "LOADING...": "লোড হচ্ছে...",
  "ADMIN": "অ্যাডমিন", "MENU": "মেনু", "← MENU": "← মেনু",
  "REQUESTS": "রিকোয়েস্ট", "TOURNAMENTS": "টুর্নামেন্ট", "PLAYERS": "প্লেয়ার", "MESSAGES": "মেসেজ", "REFER": "রেফার", "LEADERBOARD": "লিডারবোর্ড",
  "MODERATORS": "মডারেটর", "SETTINGS": "সেটিংস", "LOGS": "লগ", "← SETTINGS": "← সেটিংস", "← MODES": "← মোড", "← LOGS": "← লগ",
  "ADD POINT": "পয়েন্ট যোগ", "WITHDRAW": "উত্তোলন", "PENDING": "অপেক্ষমাণ", "APPROVED": "অনুমোদিত", "REJECTED": "বাতিল", "ALL": "সব", "HIDDEN": "লুকানো", "BANNED": "ব্যান",
  "APPROVE": "অনুমোদন", "REJECT": "বাতিল করুন", "HIDE": "লুকান", "RESTORE": "ফিরিয়ে আনুন", "DELETE": "মুছুন", "DELETE FOREVER": "চিরতরে মুছুন", "DELETE ALL HIDDEN": "সব লুকানো মুছুন",
  "SHOW TO PLAYER": "প্লেয়ারকে দেখান", "HIDE FROM PLAYER": "প্লেয়ার থেকে লুকান",
  "Player": "প্লেয়ার", "Current Balance": "বর্তমান ব্যালেন্স", "Amount": "পরিমাণ", "Method": "মেথড", "Transaction ID": "ট্রানজ্যাকশন আইডি", "Mobile Number": "মোবাইল নম্বর",
  "Sent": "পাঠানো", "Decided": "সিদ্ধান্ত", "Decided by": "সিদ্ধান্ত দিয়েছেন", "Referred by": "রেফার করেছেন",
  "+ NEW TOURNAMENT": "+ নতুন টুর্নামেন্ট", "+ NEW": "+ নতুন", "+ ADD": "+ যোগ", "+ ADD MODERATOR": "+ মডারেটর যোগ", "+ NEW MESSAGE": "+ নতুন মেসেজ",
  "Tournaments": "টুর্নামেন্ট", "EDIT": "এডিট", "DUPLICATE": "কপি", "ROOM": "রুম", "SAVE": "সেভ", "CANCEL": "বাতিল", "CONFIRM": "নিশ্চিত", "CLOSE": "বন্ধ", "REFRESH": "রিফ্রেশ", "SEND": "পাঠান",
  "Name": "নাম", "Game Mode": "গেম মোড", "Type": "টাইপ", "Slots": "স্লট", "Entry Points": "এন্ট্রি পয়েন্ট", "Prize": "পুরস্কার", "Date": "তারিখ", "Time": "সময়", "Date & Time": "তারিখ ও সময়",
  "Match Status": "ম্যাচ স্ট্যাটাস", "POSITION REWARDS": "পজিশন রিওয়ার্ড", "+ ADD POSITION": "+ পজিশন যোগ", "EDIT TOURNAMENT": "টুর্নামেন্ট এডিট", "NEW TOURNAMENT": "নতুন টুর্নামেন্ট",
  "UPCOMING": "আসন্ন", "LIVE": "লাইভ", "COMPLETED": "সম্পন্ন", "PUBLISH": "প্রকাশ", "UNPUBLISH (লুকান)": "প্রকাশ বাতিল",
  "Room ID": "রুম আইডি", "Room Password": "রুম পাসওয়ার্ড", "Title": "শিরোনাম", "Message": "মেসেজ", "Recipients": "প্রাপক", "ALL PLAYERS": "সব প্লেয়ার", "SELECT PLAYERS": "প্লেয়ার বাছাই",
  "Reply Allow": "রিপ্লাই অনুমতি", "REPLIES": "রিপ্লাই", "SEND REPLY": "রিপ্লাই পাঠান",
  "REQUEST LOGS": "রিকোয়েস্ট লগ", "PLAYER LOGS": "প্লেয়ার লগ", "TOURNAMENT LOGS": "টুর্নামেন্ট লগ", "SETTINGS LOGS": "সেটিংস লগ", "MODERATOR LOGS": "মডারেটর লগ", "OTHER LOGS": "অন্যান্য লগ",
  "SHOW HIDDEN": "লুকানো দেখুন", "← BACK TO LOGS": "← লগে ফিরুন",
  "TOP PLAYERS": "টপ প্লেয়ার", "WINNERS": "উইনার", "+ ADD NEW FIELD": "+ নতুন ঘর", "Enabled": "চালু", "Fields": "ঘর",
  "BONUS DONE ✓": "বোনাস দেওয়া হয়েছে ✓", "BONUS DONE": "বোনাস দেওয়া হয়েছে", "ADD POINT REQUESTS": "পয়েন্ট যোগের রিকোয়েস্ট",
  "Email": "ইমেইল", "Mobile": "মোবাইল", "Balance": "ব্যালেন্স", "Registered": "রেজিস্টার", "Photo": "ছবি", "CHANGE PHOTO": "ছবি বদলান", "REMOVE PHOTO": "ছবি সরান",
  "BAN": "ব্যান", "UNBAN": "আনব্যান", "REMOVE PLAYER": "প্লেয়ার সরান", "RESTORE PLAYER": "প্লেয়ার ফেরান", "TRANSACTIONS": "ট্রানজ্যাকশন", "ADJUST POINTS": "পয়েন্ট সমন্বয়", "APPLY": "প্রয়োগ",
  "Search username, email or mobile": "ইউজারনেম, ইমেইল বা মোবাইল খুঁজুন",
  "PUBLIC LINKS": "পাবলিক লিংক", "APP NAME": "অ্যাপের নাম", "MAINTENANCE MODE": "মেইনটেন্যান্স মোড", "REFER & EARN": "রেফার ও আর্ন", "APP TEXT": "অ্যাপের লেখা",
  "SAVE PUBLIC LINKS": "পাবলিক লিংক সেভ", "SAVE APP NAME": "নাম সেভ", "SAVE MAINTENANCE": "মেইনটেন্যান্স সেভ", "SAVE REFER & EARN": "রেফার সেভ", "SAVE APP TEXT": "লেখা সেভ", "SAVE": "সেভ",
  "ARRANGE": "সাজান", "⇅ ARRANGE": "⇅ সাজান", "✓ DONE": "✓ শেষ", "MODERATORS ": "মডারেটর",
  "NEW MESSAGE": "নতুন মেসেজ", "ADD MODERATOR": "মডারেটর যোগ", "EDIT MODERATOR": "মডারেটর এডিট", "STATUS": "স্ট্যাটাস",
  "✅ আমি নিশ্চিত": "✅ আমি নিশ্চিত", "OFF": "বন্ধ", "ON": "চালু"
};
const EN_DICT = {
  "✅ আমি নিশ্চিত": "✅ I am sure", "কোনো রিকোয়েস্ট নেই। / No requests.": "No requests.",
  "কোনো প্লেয়ার পাওয়া যায়নি।": "No players found.", "এখনো কিছু নেই।": "Nothing yet.", "কোনো মেসেজ পাঠানো হয়নি।": "No messages sent.",
  "অনুমতি নেই।": "No permission.", "কিছু নেই। + ADD চাপুন।": "Nothing here. Tap + ADD.",
  "কোনো Hidden Log নেই।": "No hidden logs.", "Logs দেখার অনুমতি নেই।": "No permission to view logs.",
  "কেউ এখনো Referral Code দিয়ে Register করেনি।": "Nobody has registered with a referral code yet.",
  "এখনো কেউ Reply দেয়নি।": "No replies yet.", "এখনো Reply নেই।": "No replies yet.",
  "কেউ Join করেনি।": "Nobody has joined.", "ঐচ্ছিক": "Optional",
  "অ্যাপের লেখা এখান থেকে বদলান।": "Change the app's text from here.",
  "লেখা খুঁজুন...": "Search text...", "সব ঘর ফাঁকা করুন (RESET)": "Clear all fields (RESET)"
};
const BN_UP = {}; Object.keys(BN_DICT).forEach(k => { BN_UP[k.toUpperCase()] = BN_DICT[k]; });
const origText = new WeakMap();
let adminTx = new Map();
function trStr(s) {
  const k = s.trim().replace(/\s+/g, " ");
  if (!k) return null;
  const cu = adminTx.get(k.toUpperCase());
  if (cu) return s.match(/^\s*/)[0] + cu + s.match(/\s*$/)[0];
  const v = lang === "bn" ? (BN_DICT[k] ?? BN_UP[k.toUpperCase()]) : EN_DICT[k];
  if (v == null) return null;
  return s.match(/^\s*/)[0] + v + s.match(/\s*$/)[0];
}
function trNode(n) {
  const rec = origText.get(n);
  let base = n.nodeValue;
  if (rec && base === rec.t) base = rec.o;
  const t = trStr(base);
  if (t !== null) { if (n.nodeValue !== t) n.nodeValue = t; origText.set(n, { o: base, t }); }
  else if (rec && n.nodeValue === rec.t) { n.nodeValue = rec.o; origText.delete(n); }
}
function trAttrs(el) {
  ["placeholder", "title", "aria-label"].forEach(a => {
    if (!el.hasAttribute || !el.hasAttribute(a)) return;
    const key = "o" + a.replace("-", "");
    if (!(key in el.dataset)) el.dataset[key] = el.getAttribute(a);
    const t = trStr(el.dataset[key]);
    el.setAttribute(a, t !== null ? t : el.dataset[key]);
  });
}
function trTree(root) {
  if (!root) return;
  if (root.nodeType === 3) { trNode(root); return; }
  if (root.nodeType !== 1) return;
  if (root.tagName === "SCRIPT" || root.tagName === "STYLE") return;
  trAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) {
    if (n.nodeType === 3) { if (n.parentNode && !["SCRIPT", "STYLE", "TEXTAREA"].includes(n.parentNode.tagName)) trNode(n); }
    else trAttrs(n);
  }
}
let trBusy = false;
const trObs = new MutationObserver(recs => {
  if (trBusy) return;
  trBusy = true;
  try {
    recs.forEach(r => {
      if (r.type === "characterData") trNode(r.target);
      else r.addedNodes.forEach(n => trTree(n));
    });
  } finally { trObs.takeRecords(); trBusy = false; }
});
function applyLangAll() {
  document.documentElement.setAttribute("lang", lang === "bn" ? "bn" : "en");
  trBusy = true; trTree(document.body); trObs.takeRecords(); trBusy = false;
  document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-label", lang === "bn" ? "Switch to English" : "বাংলায় দেখুন"));
}
const GLOBE_SVG = '<svg viewBox="0 0 24 24"><circle class="g1" cx="12" cy="12" r="9"/><path class="g2" d="M3 12h18"/><path class="g3" d="M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18"/></svg>';
document.querySelectorAll(".theme-btn").forEach(tb => {
  const lb = document.createElement("button");
  lb.type = "button"; lb.className = "lang-btn"; lb.innerHTML = GLOBE_SVG;
  lb.onclick = () => { lang = lang === "bn" ? "en" : "bn"; try { localStorage.setItem(LANG_KEY, lang); } catch {} applyLangAll(); };
  tb.before(lb);
});
{ let on = true; try { on = localStorage.getItem("thbd-admin-lb") !== "0"; } catch {} syncLangBtn(on); }
trObs.observe(document.body, { childList: true, subtree: true, characterData: true });
applyLangAll();

initInstall("admin", () => ({ on: (() => { try { return localStorage.getItem("thbd-admin-ins-on") === "1"; } catch { return false; } })(), manual: lang === "bn" ? "ব্রাউজারের মেনু (⋮) খুলে Install app বা Add to Home screen চাপুন।" : "Open the browser menu (⋮) and tap Install app or Add to Home screen.", icon: (() => { try { return localStorage.getItem("thbd-admin-insicon") || ""; } catch { return ""; } })(), ...(lang === "bn"
  ? { title: "অ্যাপ ইনস্টল করুন", text: "দ্রুত খুলতে Admin Panel ফোন/কম্পিউটারে ইনস্টল করুন।", btn: "ইনস্টল", later: "পরে", ios: "Share চাপুন, তারপর Add to Home Screen।" }
  : { title: "Install App", text: "Install the Admin Panel on your device for faster access.", btn: "INSTALL", later: "LATER", ios: "Tap Share, then Add to Home Screen." }) }));
