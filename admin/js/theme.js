// App Colors (Admin বদলায় → settings/public.colors)। Player App ও Admin Panel — দুটোতেই এই একই ফাইল।
// কোনো Gradient নেই: প্রতিটা বাটন/ট্যাব/লেখার রং আলাদা করে বদলানো যায়। বাটনের ভেতরের লেখা শুধু কালো বা সাদা।
export const PAY_DEFAULT = { bKash: "#e2136e", Nagad: "#f6921e", Rocket: "#8c3494", Upay: "#fdc82f" };
export const COLOR_DEFAULT = {
  dark: ["#00e5ff", "#7c4dff", "#ff4081"],
  light: ["#0077ff", "#6a2cff", "#e0006b"],
  flat: true,
  pay: { ...PAY_DEFAULT },
  ui: {}
};
// [key, লেবেল, লেখার-রঙের key (থাকলে কালো/সাদা বাছাই), CSS ভেরিয়েবল, লেখার ভেরিয়েবল]
export const UI_ROLES = [
  ["bg", "পুরো অ্যাপের ব্যাকগ্রাউন্ড", null, "--bg", null],
  ["fg", "সাধারণ লেখার রং (Text)", null, "--fg", null],
  ["card", "কার্ড / বক্সের ব্যাকগ্রাউন্ড", null, "--card", null],
  ["soft", "বর্ডার / লাইনের রং", null, "--soft", null],
  ["ok", "সফল / Success রং (সবুজ)", null, "--ok", null],
  ["warn", "সতর্কতা রং (হলুদ)", null, "--warn", null],
  ["bad", "ভুল / Error রং (লাল)", null, "--bad", null],
  ["btn", "সব বাটনের Fill (LOGIN, JOIN, ADD POINT…)", "btnFg", "--btn", "--btn-fg"],
  ["logout", "LOGOUT বাটনের Fill", "logoutFg", "--logout", "--logout-fg"],
  ["name", "Home-এর নাম / হেডিং-এর রং", null, "--name", null],
  ["bar", "উপরের ও নিচের Navigation-এর লাইন", null, "--bar", null],
  ["g1", "Game Card-এর উপরের হালকা রং (১ম)", null, "--g1", null],
  ["g2", "Game Card-এর উপরের হালকা রং (২য়)", null, "--g2", null],
  ["g3", "Game Card-এর উপরের হালকা রং (৩য়)", null, "--g3", null],
  ["g4", "Game Card-এর উপরের হালকা রং (৪র্থ)", null, "--g4", null],
  ["tab", "MY MATCHES — UPCOMING ট্যাব", "tabFg", "--tab", "--tab-fg"],
  ["tabLive", "MY MATCHES — LIVE ট্যাব", "tabLiveFg", "--tab-live", "--tab-live-fg"],
  ["tabDone", "MY MATCHES — COMPLETED ট্যাব", "tabDoneFg", "--tab-done", "--tab-done-fg"],
  ["toast", "ছোট বার্তা (Toast) এর Fill", "toastFg", "--toast", "--toast-fg"]
];
export const PRESETS = {
  "Neon (ডিফল্ট)": { dark: ["#00e5ff", "#7c4dff", "#ff4081"], light: ["#0077ff", "#6a2cff", "#e0006b"] },
  "Ocean": { dark: ["#29b6f6", "#3949ab", "#00bfa5"], light: ["#0277bd", "#283593", "#00796b"] },
  "Fire": { dark: ["#ff9800", "#f4511e", "#ff4081"], light: ["#e65100", "#bf360c", "#c2185b"] },
  "Forest": { dark: ["#69f0ae", "#00bfa5", "#ffd740"], light: ["#2e7d32", "#00695c", "#f9a825"] },
  "Royal": { dark: ["#b388ff", "#7c4dff", "#ffd740"], light: ["#5e35b1", "#4527a0", "#f57f17"] },
  "সাদা-কালো (সাদাসিধে)": { dark: ["#ffffff", "#ffffff", "#ffffff"], light: ["#000000", "#000000", "#000000"] }
};
const HEX = /^#[0-9a-f]{6}$/i;
const okHex = (v, d) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : d);
// রঙের উপর কালো না সাদা লেখা ভালো দেখায়
export function autoFg(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? "#000000" : "#ffffff";
}
export function uiDefaults(a, dark) {
  const bad = dark ? "#ff4d5e" : "#d81b34", ok = dark ? "#2ee66b" : "#0a9f3f", warn = dark ? "#ffb020" : "#c77700";
  return {
    bg: dark ? "#000000" : "#ffffff", fg: dark ? "#ffffff" : "#000000",
    card: dark ? "#0b0b12" : "#f6f7ff", soft: dark ? "#242428" : "#d9d9df",
    ok, warn, bad,
    btn: a[0], btnFg: autoFg(a[0]),
    logout: bad, logoutFg: autoFg(bad),
    name: a[0], bar: a[0],
    g1: a[0], g2: a[1], g3: a[2], g4: warn,
    tab: a[0], tabFg: autoFg(a[0]),
    tabLive: bad, tabLiveFg: autoFg(bad),
    tabDone: ok, tabDoneFg: autoFg(ok),
    toast: a[1], toastFg: autoFg(a[1])
  };
}
export function normalizeColors(c) {
  c = c && typeof c === "object" ? c : {};
  const arr = (a, d) => [0, 1, 2].map(i => okHex(a && a[i], d[i]));
  const pay = {};
  Object.keys(PAY_DEFAULT).forEach(k => { pay[k] = okHex(c.pay && c.pay[k], PAY_DEFAULT[k]); });
  const dark = arr(c.dark, COLOR_DEFAULT.dark), light = arr(c.light, COLOR_DEFAULT.light);
  const ui = {};
  [["dark", dark], ["light", light]].forEach(([th, a]) => {
    const def = uiDefaults(a, th === "dark");
    const src = c.ui && c.ui[th] && typeof c.ui[th] === "object" ? c.ui[th] : {};
    ui[th] = {};
    Object.keys(def).forEach(k => {
      const isFg = /Fg$/.test(k);
      const v = src[k];
      ui[th][k] = isFg ? (v === "#000000" || v === "#ffffff" ? v : def[k]) : okHex(v, def[k]);
    });
  });
  return { dark, light, flat: true, pay, ui };
}
export function applyColors(raw) {
  const c = normalizeColors(raw);
  let el = document.getElementById("thbdColors");
  if (!el) { el = document.createElement("style"); el.id = "thbdColors"; document.head.appendChild(el); }
  const set = (a, u) => {
    let s = `--c1:${a[0]};--c2:${a[1]};--c3:${a[2]};--hl:${a[0]}`;
    UI_ROLES.forEach(([k, , fk, v, fv]) => { s += `;${v}:${u[k]}`; if (fk) s += `;${fv}:${u[fk]}`; });
    return s;
  };
  const p = c.pay;
  const pm = ""; // bKash/Nagad/Rocket/Upay-এর আলাদা রং বাদ: লেখা ও বর্ডার থিম অনুযায়ী (কালো/সাদা)
  el.textContent = `:root,[data-theme="dark"]{${set(c.dark, c.ui.dark)}}[data-theme="light"]{${set(c.light, c.ui.light)}}${pm}`;
}
